/**
 * Bulk View Handler
 * Handles bulk view message processing with proper conversation isolation
 */

class BulkViewHandler {
    constructor() {
        this.activeConversations = new Map(); // conversationId -> conversation info
        this.messageQueue = new Map(); // conversationId -> message queue
        this.processingLocks = new Map(); // conversationId -> lock info
        this.BULK_MODE_THRESHOLD = 10; // Messages per minute to trigger bulk mode
        this.QUEUE_PROCESSING_INTERVAL = 1000; // 1 second
        this.MAX_QUEUE_SIZE = 20;
        this.isProcessing = false;
    }

    /**
     * Detect if we're in bulk view mode
     */
    detectBulkMode(conversationId, platform) {
        const key = `${platform}:${conversationId}`;
        const now = Date.now();
        
        if (!this.activeConversations.has(key)) {
            this.activeConversations.set(key, {
                messageCount: 0,
                lastMessageTime: now,
                bulkModeActive: false,
                messages: []
            });
        }

        const conversation = this.activeConversations.get(key);
        conversation.messageCount++;
        
        // Check if we should activate bulk mode
        const timeSinceLastMessage = now - conversation.lastMessageTime;
        const messagesPerMinute = conversation.messageCount / (timeSinceLastMessage / 60000 || 1);
        
        if (messagesPerMinute > this.BULK_MODE_THRESHOLD && !conversation.bulkModeActive) {
            conversation.bulkModeActive = true;
            console.log(`BulkViewHandler: Bulk mode activated for ${conversationId} (${messagesPerMinute.toFixed(1)} msg/min)`);
            
            // Start queue processing
            this.startQueueProcessing(conversationId, platform);
        }

        conversation.lastMessageTime = now;
        return conversation.bulkModeActive;
    }

    /**
     * Queue message for bulk processing
     */
    queueMessage(conversationId, platform, messageData) {
        const key = `${platform}:${conversationId}`;
        
        if (!this.messageQueue.has(key)) {
            this.messageQueue.set(key, []);
        }

        const queue = this.messageQueue.get(key);
        
        // Add metadata to message
        const enrichedMessage = {
            ...messageData,
            queuedAt: Date.now(),
            conversationId: conversationId,
            platform: platform,
            queuePosition: queue.length
        };

        queue.push(enrichedMessage);

        // Limit queue size
        if (queue.length > this.MAX_QUEUE_SIZE) {
            const removed = queue.shift();
            console.warn(`BulkViewHandler: Queue overflow for ${conversationId}, removed oldest message`);
        }

        console.log(`BulkViewHandler: Queued message for ${conversationId} (queue size: ${queue.length})`);
        return enrichedMessage;
    }

    /**
     * Start processing queued messages
     */
    startQueueProcessing(conversationId, platform) {
        const key = `${platform}:${conversationId}`;
        
        if (this.processingLocks.has(key)) {
            console.log(`BulkViewHandler: Already processing queue for ${conversationId}`);
            return;
        }

        // Create processing lock
        this.processingLocks.set(key, {
            startTime: Date.now(),
            intervalId: setInterval(() => {
                this.processQueue(conversationId, platform);
            }, this.QUEUE_PROCESSING_INTERVAL)
        });

        console.log(`BulkViewHandler: Started queue processing for ${conversationId}`);
    }

    /**
     * Process queued messages
     */
    async processQueue(conversationId, platform) {
        const key = `${platform}:${conversationId}`;
        const queue = this.messageQueue.get(key);
        const lock = this.processingLocks.get(key);

        if (!queue || queue.length === 0) {
            // Stop processing if queue is empty
            this.stopQueueProcessing(conversationId, platform);
            return;
        }

        // Check lock timeout
        if (lock && Date.now() - lock.startTime > 30000) { // 30 seconds timeout
            console.warn(`BulkViewHandler: Processing timeout for ${conversationId}, stopping`);
            this.stopQueueProcessing(conversationId, platform);
            return;
        }

        console.log(`BulkViewHandler: Processing ${queue.length} queued messages for ${conversationId}`);

        // Process messages in order
        const processedMessages = [];
        for (const messageData of queue) {
            try {
                // Get conversation context
                const context = await this.getConversationContext(conversationId, platform);
                
                // Verify thread integrity
                const threadIntegrity = this.verifyThreadIntegrity(messageData, context, conversationId);
                
                if (!threadIntegrity.isValid) {
                    console.warn(`BulkViewHandler: Thread integrity issue for ${conversationId}: ${threadIntegrity.reason}`);
                    // Use fallback context
                    messageData.context = this.getFallbackContext(conversationId);
                } else {
                    messageData.context = context;
                }

                processedMessages.push(messageData);
                
            } catch (error) {
                console.error(`BulkViewHandler: Error processing message for ${conversationId}:`, error);
                messageData.error = error.message;
                messageData.context = this.getFallbackContext(conversationId);
                processedMessages.push(messageData);
            }
        }

        // Clear queue
        this.messageQueue.set(key, []);

        // Send processed messages to reply service
        await this.sendToReplyService(processedMessages);
    }

    /**
     * Get conversation context with thread safety
     */
    async getConversationContext(conversationId, platform) {
        try {
            // Use bulk view manager if available
            if (window.PersonaSyncBulkViewContextManager) {
                const manager = new PersonaSyncBulkViewContextManager();
                return await manager.getConversationContext(conversationId, platform);
            }

            // Fallback to direct database access
            const messages = await personaSyncDB.getMessages(platform, conversationId, 50);
            const dedupedMessages = ConversationHelpers.dedupeMessages(messages);
            const sortedMessages = dedupedMessages.sort((a, b) => a.timestamp - b.timestamp);

            return {
                conversationId,
                platform,
                messages: sortedMessages,
                contextSummary: this.generateContextSummary(sortedMessages),
                timestamp: Date.now()
            };

        } catch (error) {
            console.error(`BulkViewHandler: Error getting context for ${conversationId}:`, error);
            return this.getFallbackContext(conversationId);
        }
    }

    /**
     * Verify thread integrity
     */
    verifyThreadIntegrity(messageData, context, conversationId) {
        const result = {
            isValid: true,
            reason: '',
            warnings: []
        };

        // Check if conversation ID matches
        if (context.conversationId !== conversationId) {
            result.isValid = false;
            result.reason = 'conversation_id_mismatch';
            return result;
        }

        // Check if message belongs to this thread
        if (context.messages && context.messages.length > 0) {
            const lastMessage = context.messages[context.messages.length - 1];
            const timeDiff = messageData.timestamp - lastMessage.timestamp;

            // Check for reasonable time gap
            if (timeDiff < 0) {
                result.warnings.push('message_timestamp_earlier_than_last');
            } else if (timeDiff > 3600000) { // 1 hour
                result.warnings.push('large_time_gap_in_thread');
            }

            // Check sender alternation
            if (messageData.sender === lastMessage.sender && context.messages.length > 2) {
                result.warnings.push('same_sender_consecutive');
            }
        }

        // Check for cross-thread contamination
        if (context.messages && context.messages.length > 0) {
            const uniqueSenders = [...new Set(context.messages.map(m => m.sender))];
            if (uniqueSenders.length > 10) {
                result.warnings.push('too_many_unique_senders_possible_mixing');
            }
        }

        return result;
    }

    /**
     * Get fallback context
     */
    getFallbackContext(conversationId) {
        return {
            conversationId,
            messages: [],
            contextSummary: 'This is the start of the conversation',
            timestamp: Date.now(),
            isFallback: true
        };
    }

    /**
     * Generate context summary
     */
    generateContextSummary(messages) {
        if (!messages || messages.length === 0) {
            return 'This is the start of the conversation';
        }

        const recentMessages = messages.slice(-3);
        const context = recentMessages
            .map(m => `${m.sender || 'User'}: ${m.message || ''}`)
            .join('\n');

        return context.length > 200 ? context.substring(0, 197) + '...' : context;
    }

    /**
     * Send processed messages to reply service
     */
    async sendToReplyService(processedMessages) {
        try {
            // Group by conversation for batch processing
            const groupedMessages = processedMessages.reduce((groups, message) => {
                const key = `${message.platform}:${message.conversationId}`;
                if (!groups[key]) groups[key] = [];
                groups[key].push(message);
                return groups;
            }, {});

            // Process each conversation group
            for (const [key, messages] of Object.entries(groupedMessages)) {
                const [platform, conversationId] = key.split(':');
                
                console.log(`BulkViewHandler: Sending ${messages.length} messages to ReplyService for ${conversationId}`);
                
                // Send to ReplyService for processing
                for (const messageData of messages) {
                    // This would integrate with the existing ReplyService.generateReply method
                    if (window.PersonaSyncReplyService) {
                        const replyService = new PersonaSyncReplyService();
                        const result = await replyService.generateReply(messageData);
                        console.log(`BulkViewHandler: Reply generated for ${conversationId}:`, result);
                    }
                }
            }

        } catch (error) {
            console.error('BulkViewHandler: Error sending to ReplyService:', error);
        }
    }

    /**
     * Stop queue processing
     */
    stopQueueProcessing(conversationId, platform) {
        const key = `${platform}:${conversationId}`;
        const lock = this.processingLocks.get(key);

        if (lock) {
            clearInterval(lock.intervalId);
            this.processingLocks.delete(key);
            console.log(`BulkViewHandler: Stopped queue processing for ${conversationId}`);
        }

        // Update bulk mode status
        const conversation = this.activeConversations.get(key);
        if (conversation) {
            conversation.bulkModeActive = false;
            conversation.messageCount = 0;
        }
    }

    /**
     * Get conversation statistics
     */
    getConversationStats(conversationId, platform) {
        const key = `${platform}:${conversationId}`;
        const conversation = this.activeConversations.get(key);
        const queue = this.messageQueue.get(key);
        const lock = this.processingLocks.get(key);

        return {
            conversationId,
            platform,
            bulkModeActive: conversation?.bulkModeActive || false,
            messageCount: conversation?.messageCount || 0,
            queueSize: queue?.length || 0,
            isProcessing: !!lock,
            lastMessageTime: conversation?.lastMessageTime
        };
    }

    /**
     * Get all active conversations
     */
    getActiveConversations() {
        const stats = [];
        
        for (const [key, conversation] of this.activeConversations.entries()) {
            const [platform, conversationId] = key.split(':');
            stats.push(this.getConversationStats(conversationId, platform));
        }

        return stats;
    }

    /**
     * Clean up inactive conversations
     */
    cleanup() {
        const now = Date.now();
        const inactiveThreshold = 300000; // 5 minutes
        let cleaned = 0;

        for (const [key, conversation] of this.activeConversations.entries()) {
            if (now - conversation.lastMessageTime > inactiveThreshold) {
                const [platform, conversationId] = key.split(':');
                this.stopQueueProcessing(conversationId, platform);
                this.activeConversations.delete(key);
                this.messageQueue.delete(key);
                cleaned++;
            }
        }

        if (cleaned > 0) {
            console.log(`BulkViewHandler: Cleaned up ${cleaned} inactive conversations`);
        }

        return cleaned;
    }

    /**
     * Reset all state (for testing)
     */
    reset() {
        console.log('BulkViewHandler: Resetting all state');
        
        // Stop all processing
        for (const [key, lock] of this.processingLocks.entries()) {
            clearInterval(lock.intervalId);
        }

        // Clear all maps
        this.activeConversations.clear();
        this.messageQueue.clear();
        this.processingLocks.clear();
        this.isProcessing = false;
    }
}

// Export for use in service worker and other components
(function () {
    const globalScope = (typeof self !== 'undefined' && 
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncBulkViewHandler = BulkViewHandler;
        console.log('PersonaSync AI: Bulk View Handler loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = BulkViewHandler;
    }
})();
