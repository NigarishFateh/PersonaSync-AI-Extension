/**
 * Enhanced Message Observer - Improved Duplicate Prevention & Context Handling
 * Fixes duplicate message processing with proper ID tracking and idempotent handling
 */

(function () {
    'use strict';

    class EnhancedMessageObserver {
        constructor(config) {
            this.config = config;
            this.processedNodes = new WeakSet();
            this.messageCache = new Map(); // Content hash -> timestamp
            this.processedMessageIds = new Set(); // Track processed message IDs
            this.CACHE_EXPIRY_MS = 30000; // 30 seconds cache for duplicate detection
            this.observerId = null;
            this.isRunning = false;
            this.pollIntervalId = null;
            this.isScanning = false;
            this._pollCount = 0;
            this.lastProcessedMessage = null; // Track last processed message for context
            this.bulkModeActive = false;
            this.messageQueue = []; // Queue for bulk processing
            this.contextLock = false; // Prevent context race conditions
            this.duplicateWindowMs = 5000; // 5 second window for duplicate detection
        }

        /**
         * Enhanced polling with bulk view support and context awareness
         */
        /**
         * Enhanced polling with bulk view support and context awareness
         */
        async scanForNewMessages() {
            if (this.isScanning || this.contextLock) return;

            // Adaptive throttling: if no new messages for many polls, slow down
            if (this._pollCount > 10 && !this._lastMessagesFound && !this.bulkModeActive) {
                this._pollThrottle = (this._pollThrottle || 0) + 1;
                if (this._pollThrottle % 3 !== 0) return; // Skip 2/3 of polls
            }

            this.isScanning = true;

            try {
                // Determine a narrower root if possible to avoid full body scan
                this.chatContainer = this.chatContainer ||
                    document.querySelector('[role="main"]') ||
                    document.querySelector('[class*="chat"]') ||
                    document.querySelector('[class*="message"]') ||
                    document.body;

                const root = (this.chatContainer && this.chatContainer.isConnected) ? this.chatContainer : document.body;

                let nodes = [];
                if (this.config?.scanFn) {
                    nodes = this.config.scanFn(root);
                } else if (this.config?.selectors?.messageItem && window.PersonaSyncObserver) {
                    const selector = this.config.selectors.messageItem;
                    // Optimization: avoid deep scan if we have a stable chat container
                    nodes = Array.from(root.querySelectorAll(selector));

                    // Only fallback to deep scan if few nodes found or specialized platform
                    if (nodes.length < 5 && window.PersonaSyncObserver.querySelectorAllDeep) {
                        nodes = window.PersonaSyncObserver.querySelectorAllDeep(selector, root);
                    }
                }

                this._pollCount = (this._pollCount || 0) + 1;
                this._lastMessagesFound = nodes.length > 0;

                // Enhanced bulk detection
                this.detectBulkMode(nodes);

                // Track newly found nodes to process
                const newNodes = nodes.filter(node => node && node.isConnected && !this.processedNodes.has(node));

                if (newNodes.length > 0) {
                    this._pollThrottle = 0; // Reset throttle on discovery
                    console.log(`PersonaSync AI: [Enhanced Poll] Detected ${newNodes.length} new message nodes for ${this.config.platform} (Bulk: ${this.bulkModeActive})`);

                    // Use microtask for processing to keep UI responsive
                    queueMicrotask(async () => {
                        for (const node of newNodes) {
                            if (this.processedNodes.has(node)) continue;
                            await this.handleNewNode(node);
                        }
                    });
                }

                // Process message queue if in bulk mode
                if (this.messageQueue.length > 0) {
                    // Start processing if not empty, regardless of bulk mode flag preventing stalls
                    await this.processMessageQueue();
                }

            } catch (e) {
                console.error(`PersonaSync AI: [Enhanced Poll] Error during scan for ${this.config.platform}`, e);
            } finally {
                this.isScanning = false;
            }
        }

        /**
         * Detect if we're in bulk view mode
         */
        detectBulkMode(nodes) {
            const previousBulkMode = this.bulkModeActive;

            // Consider bulk mode if we have many messages (>15) in a short time window
            const now = Date.now();
            const recentMessages = nodes.slice(-30).filter(node => {
                const timestamp = this.extractTimestamp(node);
                return timestamp && (now - timestamp) < 60000; // Last 1 minute
            });

            this.bulkModeActive = recentMessages.length > 15;

            if (this.bulkModeActive !== previousBulkMode) {
                console.log(`PersonaSync AI: [Enhanced Poll] Bulk mode ${this.bulkModeActive ? 'ACTIVATED' : 'DEACTIVATED'} for ${this.config.platform}`);

                // Adjust polling interval based on mode
                if (this.pollIntervalId) {
                    clearInterval(this.pollIntervalId);
                    this.pollIntervalId = null;
                }

                // Faster polling in bulk mode, much slower in normal mode (normal polling is secondary to MutationObserver)
                const pollInterval = this.bulkModeActive ? 800 : 5000;
                this.startPolling(pollInterval);
            }
        }

        /**
         * Extract timestamp from message node
         */
        extractTimestamp(node) {
            try {
                // Try different timestamp selectors based on platform
                const timestampSelectors = [
                    '[data-timestamp]',
                    '[data-time]',
                    '.timestamp',
                    '[title*=":"]',
                    'time'
                ];

                for (const selector of timestampSelectors) {
                    const timeElement = node.querySelector(selector);
                    if (timeElement) {
                        const timeText = timeElement.getAttribute('data-timestamp') ||
                            timeElement.getAttribute('data-time') ||
                            timeElement.textContent;
                        if (timeText) {
                            const timestamp = new Date(timeText).getTime();
                            if (!isNaN(timestamp)) return timestamp;
                        }
                    }
                }

                // Fallback to current time
                return Date.now();
            } catch (e) {
                return Date.now();
            }
        }

        /**
         * Process message queue in order
         */
        async processMessageQueue() {
            if (this.messageQueue.length === 0) return;

            // Sort messages by timestamp to maintain context
            this.messageQueue.sort((a, b) => a.timestamp - b.timestamp);

            console.log(`PersonaSync AI: [Enhanced Poll] Processing message queue (${this.messageQueue.length} messages)`);

            for (let i = 0; i < this.messageQueue.length; i++) {
                const messageData = this.messageQueue[i];
                messageData.isLastInBatch = (i === this.messageQueue.length - 1); // Mark last item
                try {
                    await this.processMessageData(messageData);
                } catch (error) {
                    console.error('PersonaSync AI: [Enhanced Poll] Error processing queued message:', error);
                }
            }

            // Clear queue after processing
            this.messageQueue = [];
        }

        /**
         * Generate enhanced message key with ID, content fingerprint and timing
         */
        generateMessageKey(data) {
            const { sender, text, timestamp, messageId } = data;

            // Primary key: Use platform-provided message ID if available
            if (messageId && !messageId.startsWith('synthetic')) {
                const key = `${this.config.platform}|ID|${messageId}`;
                // Debug log (disabled by default)
                // console.log(`[KeyGen] Uses ID: ${messageId} Key: ${key} Bulk: ${this.bulkModeActive}`);
                return key;
            }

            // Fallback: Lexical Fingerprint
            // 1. Normalize text (remove noise, whitespace, lower case)
            const normalizedText = (text || '')
                .toLowerCase()
                .replace(/<.*omitted.*>/gi, '') // Remove media placeholders
                .replace(/\s+/g, ' ')
                .trim()
                .substring(0, 1000);

            // 2. Simple hash of normalized text
            let hash = 0;
            for (let i = 0; i < normalizedText.length; i++) {
                hash = ((hash << 5) - hash) + normalizedText.charCodeAt(i);
                hash |= 0;
            }

            // 3. Use Sender + Hash. Omit timestamp bucket to prevent drift loops if extraction fails.
            // This trades duplicate detection accuracy for stability (identical messages sent >30s apart will still be blocked by cache)
            const key = `${this.config.platform}|FINGERPRINT|${sender.toLowerCase()}|${hash}`;

            // Debug log (disabled by default)
            // console.log(`[KeyGen] Uses FP: Text: "${normalizedText.substring(0, 20)}..." Sender: "${sender}" Hash: ${hash} Key: ${key} Bulk: ${this.bulkModeActive}`);

            return key;
        }

        /**
         * Check if message has been processed recently (duplicate detection)
         */
        isRecentlyProcessed(messageKey, timestamp) {
            // Priority 1: Check Explicit ID Cache (Infinite Retention)
            // If the key is an ID-based key (contains |ID|), we check the permanent set FIRST
            if (messageKey.includes('|ID|')) {
                const alreadyProcessed = this.processedMessageIds.has(messageKey);
                if (alreadyProcessed) {
                    // console.log(`[Dedupe] ID already processed: ${messageKey}`);
                    return true;
                }
                // If not in set yet, this is a new message with stable ID
                // We'll add it to the set in markMessageAsProcessed
                return false;
            }

            // Priority 2: Check Fingerprint Cache (Time-Limited)
            // If it's a fingerprint, we allow re-processing after validity window (e.g. user sends same text again later)
            if (this.messageCache.has(messageKey)) {
                const cachedTime = this.messageCache.get(messageKey);
                const timeSinceCached = Date.now() - cachedTime;

                // For fingerprints, if it's within the window, it's a dupe.
                // If it's outside the window, it's likely a NEW identical message.
                if (timeSinceCached < this.duplicateWindowMs) {
                    return true;
                }
            }

            return false;
        }

        /**
         * Mark message as processed
         */
        markMessageAsProcessed(messageKey, messageData) {
            // For Stable IDs: Add to infinite set
            if (messageKey.includes('|ID|')) {
                this.processedMessageIds.add(messageKey);
            }

            // For All: Add to time-based cache for short-term protection
            this.messageCache.set(messageKey, Date.now());
            this.lastProcessedMessage = messageData;
        }

        /**
         * Extract message ID from DOM element
         */
        extractMessageIdFromNode(node) {
            if (!node) return null;

            let id = null;

            // Try different selectors for message ID
            const idSelectors = [
                '[data-list-item-id]',
                '[data-message-id]',
                '[data-id]',
                '[data-msg-id]',
                '[id*="message"]',
                '[data-testid*="message"]',
                '.message-id',
                '.msg-id'
            ];

            for (const selector of idSelectors) {
                const idElement = node.querySelector(selector);
                if (idElement) {
                    id = idElement.getAttribute('data-message-id') ||
                        idElement.getAttribute('data-id') ||
                        idElement.getAttribute('data-msg-id') ||
                        idElement.getAttribute('id') ||
                        idElement.getAttribute('data-testid');
                    return id;
                }
            }

            // Try to extract from timestamp or other attributes
            const timestamp = node.getAttribute('data-timestamp') ||
                node.getAttribute('data-time') ||
                node.getAttribute('title');

            // Generate synthetic ID from content and timestamp if no ID found
            if (!id && timestamp) {
                const content = (node.textContent || '').substring(0, 50);
                return `synthetic_${timestamp}_${content.replace(/[^a-zA-Z0-9]/g, '')}`;
            }

            return id;
        }

        /**
         * Get duplicate count for a message key
         */
        getDuplicateCount(messageKey) {
            let count = 0;
            for (const [key, value] of this.messageCache.entries()) {
                if (key.startsWith(messageKey.split('|')[0] + '|CONTENT|')) {
                    count++;
                }
            }
            return count;
        }

        /**
         * Get message index for context ordering
         */
        getMessageIndex(messageData) {
            if (!messageData.timestamp) return -1;

            // Count messages with earlier timestamps
            let index = 0;
            for (const [key, timestamp] of this.messageCache.entries()) {
                if (timestamp < messageData.timestamp) {
                    index++;
                }
            }

            return index;
        }

        startPolling(intervalMs = 2000) {
            if (this.pollIntervalId) {
                clearInterval(this.pollIntervalId);
            }
            this.pollIntervalId = setInterval(() => this.scanForNewMessages(), intervalMs);
            console.log(`PersonaSync AI: [Enhanced Poll] Polling every ${intervalMs}ms (Bulk: ${this.bulkModeActive})`);
        }

        async startObserving() {
            if (this.isRunning) return true;
            if (!this.config || !this.config.selectors) {
                console.warn('PersonaSync AI: Enhanced observer started without valid configuration');
                return false;
            }

            const getTarget = () => {
                const body = document.body;
                const html = document.documentElement;
                if (body && body instanceof Node && body.isConnected) return body;
                if (html && html instanceof Node && html.isConnected) return html;
                return null;
            };

            let target = getTarget();
            if (!target) {
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', () => this.startObserving());
                } else {
                    setTimeout(() => this.startObserving(), 300);
                }
                return false;
            }

            console.log(`PersonaSync AI: [Enhanced] Starting enhanced message observer for ${this.config.platform}`);

            try {
                this.observerId = window.PersonaSyncObserver.observeAdditions(
                    this.config.selectors.messageItem,
                    async (node) => {
                        if (!node || !node.isConnected) return;

                        // Add small delay to ensure DOM is ready
                        setTimeout(() => this.handleNewNode(node), 50);
                    },
                    target
                );

                this.isRunning = true;

                // Start polling with initial interval
                this.startPolling(this.config.pollInterval || 2000);

                // Initial bulk mode detection
                setTimeout(() => this.detectBulkMode(
                    window.PersonaSyncObserver.querySelectorAllDeep(this.config.selectors.messageItem)
                ), 1000);

                return true;
            } catch (error) {
                console.error(`PersonaSync AI: Failed to start enhanced observer for ${this.config.platform}`, error);
                return false;
            }
        }

        cleanMessageCache() {
            const now = Date.now();
            for (const [key, timestamp] of this.messageCache.entries()) {
                if (now - timestamp > this.CACHE_EXPIRY_MS) {
                    this.messageCache.delete(key);
                }
            }
        }

        async handleNewNode(node) {
            if (!this.config || !this.config.parser) return;

            // 1. Check if already processed (synchronous)
            if (this.processedNodes.has(node)) {
                return;
            }

            // 2. Parse FIRST. If invalid/empty, return WITHOUT marking processed.
            // This allows the node to be retried when content arrives (e.g. Discord skeleton loading)
            const messageData = this.config.parser(node);
            if (!messageData || !messageData.text) {
                return;
            }

            // 3. Mark processed NOW, immediately after success confirmation
            this.processedNodes.add(node);

            // Attach element reference
            messageData.element = node;

            // 2. Enhanced deduplication with context awareness
            const msgKey = this.generateMessageKey(messageData);
            const now = Date.now();

            const isDup = this.isRecentlyProcessed(msgKey, messageData.timestamp);
            // console.log(`PersonaSync AI: [Enhanced] Dedupe check. Key: ${msgKey.substring(0, 50)}... IsDup: ${isDup}`);

            if (isDup) {
                // Already processed this message content
                // console.log(`PersonaSync AI: [Enhanced] Skipping duplicate: "${messageData.text?.substring(0, 15)}..."`);
                return;
            }

            // 3. Update caches and mark message as processed
            this.markMessageAsProcessed(msgKey, messageData);

            // 4. In bulk mode, queue for ordered processing
            if (this.bulkModeActive) {
                messageData.timestamp = messageData.timestamp || this.extractTimestamp(node);
                this.messageQueue.push(messageData);
                console.log(`PersonaSync AI: [Enhanced] Queued message for bulk processing: "${messageData.text?.substring(0, 30)}..."`);
                return;
            }

            // 5. Process immediately in normal mode
            await this.processMessageData(messageData);
        }

        async processMessageData(messageData) {
            // Add context metadata
            const enhancedData = {
                ...messageData,
                processedAt: Date.now(),
                bulkMode: this.bulkModeActive,
                messageIndex: this.getMessageIndex(messageData),
                duplicateCount: this.getDuplicateCount(this.generateMessageKey(messageData)),
                isDuplicate: false
            };

            // Dispatch with enhanced context
            if (this.config.onMessage) {
                try {
                    await this.config.onMessage(enhancedData);
                } catch (err) {
                    if (err.message && (err.message.includes('Extension context invalidated') || err.message.includes('context invalidated'))) {
                        console.warn('PersonaSync AI: Extension context invalidated. Stopping observer. Please refresh the page.');
                        this.stopObserving();
                        return;
                    }
                    console.error('PersonaSync AI: [Enhanced] Error in onMessage handler:', err);
                    // Critical: We MUST still mark as processed to prevent infinite loops
                    // (Note: markMessageAsProcessed is called in handleNewNode before this function)
                }

                // Clean old cache entries
                if (this.messageCache.size > 100) this.cleanMessageCache();
            }
            console.log(`PersonaSync AI: [Enhanced] Stopping enhanced observer for ${this.config.platform}`);

            if (this.pollIntervalId) {
                clearInterval(this.pollIntervalId);
                this.pollIntervalId = null;
            }

            if (this.observerId) {
                window.PersonaSyncObserver.disconnect(this.observerId);
                this.observerId = null;
            }

            this.isRunning = false;
            this.bulkModeActive = false;
            this.messageQueue = [];
            return true;
        }

        /**
         * Get observer statistics for debugging
         */
        getStats() {
            return {
                processedNodes: 0,
                cachedMessages: this.messageCache.size,
                processedIds: this.processedMessageIds.size,
                pollCount: this._pollCount,
                bulkModeActive: this.bulkModeActive,
                queuedMessages: this.messageQueue.length,
                lastProcessedMessage: this.lastProcessedMessage
            };
        }

        /**
         * Force context refresh
         */
        async refreshContext() {
            console.log('PersonaSync AI: [Enhanced] Forcing context refresh');
            this.contextLock = true;

            try {
                // Clear caches to force fresh context
                this.messageCache.clear();
                this.processedNodes = new WeakSet();
                this.processedMessageIds.clear(); // Also clear IDs
                this.messageQueue = [];
                this.bulkModeActive = false; // Reset bulk mode

                // Trigger immediate scan
                await this.scanForNewMessages();

                // Wait a bit for context to settle
                await new Promise(resolve => setTimeout(resolve, 1000));
            } finally {
                this.contextLock = false;
            }
        }
    }

    // Export enhanced observer with both names for compatibility
    window.PersonaSyncEnhancedMessageObserver = EnhancedMessageObserver;
    window.PersonaSyncMessageObserver = EnhancedMessageObserver; // Alias for backward compatibility
})();
