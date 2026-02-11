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
        async scanForNewMessages() {
            if (this.isScanning || this.contextLock) return;
            this.isScanning = true;

            const root = document.body || document.documentElement;
            if (!root) {
                this.isScanning = false;
                return;
            }

            let nodes = [];
            try {
                if (this.config?.scanFn) {
                    nodes = this.config.scanFn(root);
                } else if (this.config?.selectors?.messageItem && window.PersonaSyncObserver) {
                    const selector = this.config.selectors.messageItem;
                    nodes = window.PersonaSyncObserver.querySelectorAllDeep(selector, root);
                }

                this._pollCount = (this._pollCount || 0) + 1;

                // Enhanced bulk detection
                this.detectBulkMode(nodes);

                // Track newly found nodes to process
                const newNodes = nodes.filter(node => node && node.isConnected && !this.processedNodes.has(node));

                if (newNodes.length > 0) {
                    console.log(`PersonaSync AI: [Enhanced Poll] Detected ${newNodes.length} new message nodes for ${this.config.platform} (Bulk: ${this.bulkModeActive})`);
                    
                    // Process in order to maintain context
                    for (const node of newNodes) {
                        await this.handleNewNode(node);
                    }
                }

                // Process message queue if in bulk mode
                if (this.bulkModeActive && this.messageQueue.length > 0) {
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
            
            // Consider bulk mode if we have many messages (>10) in a short time window
            const recentMessages = nodes.filter(node => {
                const timestamp = this.extractTimestamp(node);
                return timestamp && (Date.now() - timestamp) < 30000; // Last 30 seconds
            });

            this.bulkModeActive = recentMessages.length > 10;

            if (this.bulkModeActive !== previousBulkMode) {
                console.log(`PersonaSync AI: [Enhanced Poll] Bulk mode ${this.bulkModeActive ? 'ACTIVATED' : 'DEACTIVATED'} for ${this.config.platform}`);
                
                // Adjust polling interval based on mode
                if (this.pollIntervalId) {
                    clearInterval(this.pollIntervalId);
                    this.pollIntervalId = null;
                }

                // Faster polling in bulk mode, slower in normal mode
                const pollInterval = this.bulkModeActive ? 500 : 2000;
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

            for (const messageData of this.messageQueue) {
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
         * Generate enhanced message key with ID and timestamp
         */
        generateMessageKey(data) {
            const { sender, text, timestamp, messageId } = data;

            // Primary key: Use platform-provided message ID if available
            if (messageId) {
                return `${this.config.platform}|ID|${messageId}`;
            }

            // Fallback: Content-based hashing with time bucket and context
            const timeBucket = Math.floor((timestamp || Date.now()) / 10000);
            const normalizedText = (text || '').trim().toLowerCase().substring(0, 500);
            const contextHash = this.lastProcessedMessage ? 
                `prev_${this.lastProcessedMessage.sender?.substring(0, 10)}` : 'new';
            
            return `${this.config.platform}|CONTENT|${sender.toLowerCase()}|${normalizedText}|${timeBucket}|${contextHash}`;
        }

        /**
         * Check if message has been processed recently (duplicate detection)
         */
        isRecentlyProcessed(messageKey, timestamp) {
            // Check if we have a record of this message
            if (this.processedMessageIds.has(messageKey)) {
                return true;
            }

            // Check cache for recent processing
            if (this.messageCache.has(messageKey)) {
                const cachedTime = this.messageCache.get(messageKey);
                const timeSinceCached = Date.now() - cachedTime;
                return timeSinceCached < this.duplicateWindowMs;
            }

            return false;
        }

        /**
         * Mark message as processed
         */
        markMessageAsProcessed(messageKey, messageData) {
            this.processedMessageIds.add(messageKey);
            this.messageCache.set(messageKey, Date.now());
            this.lastProcessedMessage = messageData;
        }

        /**
         * Extract message ID from DOM element
         */
        extractMessageIdFromNode(node) {
            if (!node) return null;

            // Try different selectors for message ID
            const idSelectors = [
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
                    const id = idElement.getAttribute('data-message-id') || 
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
            if (this.processedNodes.has(node)) return;

            // 1. Basic node analysis
            const messageData = this.config.parser(node);
            if (!messageData || !messageData.text) return;

            // 2. Enhanced deduplication with context awareness
            const msgKey = this.generateMessageKey(messageData);
            const now = Date.now();

            if (this.isRecentlyProcessed(msgKey, messageData.timestamp)) {
                this.processedNodes.add(node); // Mark as processed
                console.log(`PersonaSync AI: [Enhanced] Skipping duplicate message: "${messageData.text?.substring(0, 30)}..."`);
                return;
            }

            // 3. Update caches and mark as processed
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
                this.config.onMessage(enhancedData);
            }

            // Clean old cache entries
            if (this.messageCache.size > 100) this.cleanMessageCache();
        }

        stopObserving() {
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
                processedNodes: this.processedNodes.size || 0,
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
                this.messageQueue = [];
                
                // Trigger immediate scan
                await this.scanForNewMessages();
                
                // Wait a bit for context to settle
                await new Promise(resolve => setTimeout(resolve, 1000));
            } finally {
                this.contextLock = false;
            }
        }
    }

    // Export enhanced observer
    window.PersonaSyncEnhancedMessageObserver = EnhancedMessageObserver;
})();
