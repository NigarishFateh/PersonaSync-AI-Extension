/**
 * Bulk View Context Manager
 * Stabilizes context handling in bulk view with proper conversation mapping
 */

class BulkViewContextManager {
    constructor() {
        this.conversationMap = new Map(); // conversationId -> context
        this.threadLocks = new Map(); // conversationId -> lock info
        this.contextCache = new Map(); // conversationId -> cached context
        this.processingQueue = new Map(); // conversationId -> message queue
        this.CACHE_EXPIRY_MS = 10000; // 10 seconds cache
        this.LOCK_TIMEOUT_MS = 5000; // 5 seconds lock timeout
        this.MAX_QUEUE_SIZE = 50; // Max messages per conversation queue
    }

    /**
     * Get or create conversation context with thread safety
     */
    async getConversationContext(conversationId, platform, forceRefresh = false) {
        const cacheKey = `${platform}:${conversationId}`;
        const now = Date.now();

        // Check cache first
        if (!forceRefresh && this.contextCache.has(cacheKey)) {
            const cached = this.contextCache.get(cacheKey);
            if (now - cached.timestamp < this.CACHE_EXPIRY_MS) {
                console.log(`BulkView: Using cached context for ${conversationId}`);
                return cached.context;
            }
        }

        // Acquire lock for thread safety
        const lockId = await this.acquireConversationLock(conversationId);
        if (!lockId) {
            console.warn(`BulkView: Failed to acquire lock for ${conversationId}, using fallback`);
            return this.getFallbackContext(conversationId);
        }

        try {
            // Fetch fresh context
            const context = await this.fetchConversationContext(conversationId, platform);
            
            // Validate and repair context
            const validatedContext = await this.validateAndRepairContext(context, conversationId);
            
            // Update cache
            this.contextCache.set(cacheKey, {
                context: validatedContext,
                timestamp: now
            });

            // Update conversation map
            this.conversationMap.set(conversationId, validatedContext);

            console.log(`BulkView: Fresh context loaded for ${conversationId} (${validatedContext.messages?.length || 0} messages)`);
            return validatedContext;

        } catch (error) {
            console.error(`BulkView: Error loading context for ${conversationId}:`, error);
            return this.getFallbackContext(conversationId);
        } finally {
            // Release lock
            this.releaseConversationLock(conversationId, lockId);
        }
    }

    /**
     * Acquire conversation lock for thread safety
     */
    async acquireConversationLock(conversationId) {
        const lockKey = conversationId;
        const now = Date.now();
        const lockId = `lock_${now}_${Math.random().toString(36).substr(2, 9)}`;

        // Check if lock exists and is not expired
        if (this.threadLocks.has(lockKey)) {
            const existingLock = this.threadLocks.get(lockKey);
            if (now - existingLock.timestamp < this.LOCK_TIMEOUT_MS) {
                return null; // Lock is still active
            }
            // Lock expired, remove it
            this.threadLocks.delete(lockKey);
        }

        // Create new lock
        this.threadLocks.set(lockKey, {
            id: lockId,
            timestamp: now,
            conversationId: conversationId
        });

        console.log(`BulkView: Lock acquired for ${conversationId} (${lockId})`);
        return lockId;
    }

    /**
     * Release conversation lock
     */
    releaseConversationLock(conversationId, lockId) {
        const lockKey = conversationId;
        const existingLock = this.threadLocks.get(lockKey);

        if (existingLock && existingLock.id === lockId) {
            this.threadLocks.delete(lockKey);
            console.log(`BulkView: Lock released for ${conversationId} (${lockId})`);
        } else {
            console.warn(`BulkView: Attempted to release invalid lock for ${conversationId}`);
        }
    }

    /**
     * Fetch conversation context from database
     */
    async fetchConversationContext(conversationId, platform) {
        try {
            // Use the existing database methods
            const messages = await personaSyncDB.getMessages(platform, conversationId, 100);
            
            // Deduplicate and sort messages
            const dedupedMessages = ConversationHelpers.dedupeMessages(messages);
            const sortedMessages = dedupedMessages.sort((a, b) => a.timestamp - b.timestamp);

            // Attach emotional context
            const messagesWithEmotion = sortedMessages.map(m => ({
                ...m,
                __emotion: ConversationHelpers.analyzeEmotion(m.message || '')
            }));

            // Aggregate emotional tone
            const tone = ConversationHelpers.aggregateEmotion(messagesWithEmotion);

            // Generate context summary
            const contextSummary = this.generateContextSummary(messagesWithEmotion, tone);

            return {
                conversationId,
                platform,
                messages: messagesWithEmotion,
                tone,
                contextSummary,
                timestamp: Date.now(),
                isValid: true
            };

        } catch (error) {
            console.error(`BulkView: Database error for ${conversationId}:`, error);
            throw error;
        }
    }

    /**
     * Validate and repair context
     */
    async validateAndRepairContext(context, conversationId) {
        if (!context || !Array.isArray(context.messages)) {
            console.warn(`BulkView: Invalid context for ${conversationId}, using fallback`);
            return this.getFallbackContext(conversationId);
        }

        // Check for empty context
        if (context.messages.length === 0) {
            return {
                ...context,
                contextSummary: 'This is the start of the conversation',
                isValid: true,
                isEmpty: true
            };
        }

        // Check for corrupted messages
        const validMessages = context.messages.filter(msg => 
            msg && 
            msg.message && 
            msg.message.trim().length > 0 && 
            msg.timestamp && 
            msg.timestamp > 0
        );

        if (validMessages.length === 0) {
            console.warn(`BulkView: No valid messages for ${conversationId}, using fallback`);
            return this.getFallbackContext(conversationId);
        }

        // Check for non-chronological order
        const timestamps = validMessages.map(m => m.timestamp);
        const isChronological = timestamps.every((timestamp, index) => 
            index === 0 || timestamp >= timestamps[index - 1]
        );

        if (!isChronological) {
            console.warn(`BulkView: Non-chronological messages for ${conversationId}, sorting`);
            validMessages.sort((a, b) => a.timestamp - b.timestamp);
        }

        // Check for thread mixing (different conversation IDs in messages)
        const uniqueSenders = [...new Set(validMessages.map(m => m.sender))];
        if (uniqueSenders.length > 10) {
            console.warn(`BulkView: Too many senders for ${conversationId}, possible thread mixing`);
        }

        // Repair context
        return {
            ...context,
            messages: validMessages,
            contextSummary: this.generateContextSummary(validMessages, context.tone),
            isValid: true,
            repaired: validMessages.length !== context.messages.length
        };
    }

    /**
     * Get fallback context
     */
    getFallbackContext(conversationId) {
        return {
            conversationId,
            messages: [],
            tone: null,
            contextSummary: 'This is the start of the conversation',
            timestamp: Date.now(),
            isValid: true,
            isFallback: true
        };
    }

    /**
     * Generate context summary
     */
    generateContextSummary(messages, tone) {
        if (!messages || messages.length === 0) {
            return 'This is the start of the conversation';
        }

        const recentMessages = messages.slice(-3);
        const context = recentMessages
            .map(m => `${m.sender || 'User'}: ${m.message || ''}`)
            .join('\n');

        const toneInfo = tone ? `Conversation tone: ${tone.dominant}` : '';
        return context.length > 200 ? context.substring(0, 197) + '...' : context;
    }

    /**
     * Queue message for bulk processing
     */
    queueMessageForProcessing(conversationId, messageData) {
        if (!this.processingQueue.has(conversationId)) {
            this.processingQueue.set(conversationId, []);
        }

        const queue = this.processingQueue.get(conversationId);
        
        // Add message to queue
        queue.push({
            ...messageData,
            queuedAt: Date.now(),
            conversationId: conversationId
        });

        // Limit queue size
        if (queue.length > this.MAX_QUEUE_SIZE) {
            queue.shift(); // Remove oldest message
        }

        console.log(`BulkView: Queued message for ${conversationId} (queue size: ${queue.length})`);
    }

    /**
     * Process queued messages for a conversation
     */
    async processQueuedMessages(conversationId, platform) {
        const queue = this.processingQueue.get(conversationId);
        if (!queue || queue.length === 0) {
            return [];
        }

        console.log(`BulkView: Processing ${queue.length} queued messages for ${conversationId}`);

        // Get context once for all messages
        const context = await this.getConversationContext(conversationId, platform);
        const results = [];

        // Process messages in order
        for (const messageData of queue) {
            try {
                // Add context to message data
                const enrichedMessage = {
                    ...messageData,
                    context: context,
                    contextType: context.isFallback ? 'fallback' : 'valid',
                    threadId: conversationId
                };

                results.push(enrichedMessage);
            } catch (error) {
                console.error(`BulkView: Error processing queued message for ${conversationId}:`, error);
                results.push({
                    ...messageData,
                    error: error.message,
                    context: this.getFallbackContext(conversationId)
                });
            }
        }

        // Clear queue
        this.processingQueue.set(conversationId, []);

        return results;
    }

    /**
     * Verify conversation mapping
     */
    verifyConversationMapping(conversationId, platform) {
        const cacheKey = `${platform}:${conversationId}`;
        const hasCachedContext = this.contextCache.has(cacheKey);
        const hasMappedContext = this.conversationMap.has(conversationId);
        const hasLock = this.threadLocks.has(conversationId);

        return {
            conversationId,
            platform,
            hasCachedContext,
            hasMappedContext,
            hasLock,
            queueSize: this.processingQueue.get(conversationId)?.length || 0,
            status: hasMappedContext ? 'mapped' : 'unmapped'
        };
    }

    /**
     * Clean up expired locks and cache entries
     */
    cleanup() {
        const now = Date.now();
        let cleanedLocks = 0;
        let cleanedCache = 0;

        // Clean expired locks
        for (const [conversationId, lock] of this.threadLocks.entries()) {
            if (now - lock.timestamp > this.LOCK_TIMEOUT_MS) {
                this.threadLocks.delete(conversationId);
                cleanedLocks++;
            }
        }

        // Clean expired cache
        for (const [cacheKey, cached] of this.contextCache.entries()) {
            if (now - cached.timestamp > this.CACHE_EXPIRY_MS) {
                this.contextCache.delete(cacheKey);
                cleanedCache++;
            }
        }

        if (cleanedLocks > 0 || cleanedCache > 0) {
            console.log(`BulkView: Cleanup completed - ${cleanedLocks} locks, ${cleanedCache} cache entries`);
        }

        return { cleanedLocks, cleanedCache };
    }

    /**
     * Get statistics for debugging
     */
    getStats() {
        return {
            mappedConversations: this.conversationMap.size,
            activeLocks: this.threadLocks.size,
            cachedContexts: this.contextCache.size,
            queuedConversations: this.processingQueue.size,
            totalQueuedMessages: Array.from(this.processingQueue.values())
                .reduce((total, queue) => total + queue.length, 0)
        };
    }

    /**
     * Reset all context (for testing or recovery)
     */
    reset() {
        console.log('BulkView: Resetting all context');
        this.conversationMap.clear();
        this.threadLocks.clear();
        this.contextCache.clear();
        this.processingQueue.clear();
    }
}

// Export for use in ReplyService and other components
(function () {
    const globalScope = (typeof self !== 'undefined' && 
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncBulkViewContextManager = BulkViewContextManager;
        console.log('PersonaSync AI: Bulk View Context Manager loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = BulkViewContextManager;
    }
})();
