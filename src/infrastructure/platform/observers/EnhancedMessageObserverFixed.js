/**
 * Enhanced Message Observer - Optimized for Performance
 */

(function () {
    'use strict';

    class EnhancedMessageObserver {
        constructor(config) {
            this.config = config;
            this.processedNodes = new WeakSet();
            this.messageCache = new Map(); // Content hash -> timestamp
            this.processedMessageIds = new Set(); // Track processed message IDs
            this.CACHE_EXPIRY_MS = 60000; // 60 seconds cache
            this.MAX_ID_CACHE = 1000; // Max IDs to keep
            this.observerId = null;
            this.isRunning = false;
            this.pollIntervalId = null;
            this.isScanning = false;
            this._pollCount = 0;
            this.lastProcessedMessage = null;
            this.bulkModeActive = false;
            this.messageQueue = [];
            this.contextLock = false;
            this.nodeRetryCounts = new WeakMap();
            this.duplicateWindowMs = 5000;
            this.chatContainer = null;
        }

        async startObserving() {
            if (this.isRunning) return true;
            if (!this.config || !this.config.selectors) {
                console.warn('PersonaSync AI: Enhanced observer started without valid configuration');
                return false;
            }

            const getTarget = () => {
                const body = document.body;
                if (body && body.isConnected) return body;
                return document.documentElement;
            };

            let target = getTarget();
            if (!target) {
                setTimeout(() => this.startObserving(), 300);
                return false;
            }

            console.log(`PersonaSync AI: [Enhanced] Starting observer for ${this.config.platform}`);

            try {
                if (window.PersonaSyncObserver?.observeAdditions) {
                    this.observerId = window.PersonaSyncObserver.observeAdditions(
                        this.config.selectors.messageItem,
                        async (node) => {
                            if (!node || !node.isConnected || document.hidden) return;
                            // Throttled processing
                            await this.handleNewNode(node);
                        },
                        target
                    );
                }

                this.isRunning = true;
                this.startPolling(this.config.pollInterval || 2000);
                return true;
            } catch (error) {
                console.error(`PersonaSync AI: Failed to start observer`, error);
                return false;
            }
        }

        startPolling(intervalMs = 2000) {
            if (this.pollIntervalId) clearInterval(this.pollIntervalId);
            this.pollIntervalId = setInterval(() => {
                // Skip scan if tab is hidden to save CPU
                if (!document.hidden) {
                    this.scanForNewMessages();
                }
            }, intervalMs);
        }

        async scanForNewMessages() {
            if (this.isScanning || !this.isRunning) return;
            this.isScanning = true;

            try {
                // Optimization: Dynamic narrower root search for Google Chat
                if (!this.chatContainer || !this.chatContainer.isConnected) {
                    if (this.config.platform === 'google_chat') {
                        this.chatContainer = document.querySelector('[data-test-id="chat-messages"]') ||
                            document.querySelector('[data-test-id="conversation-panel"]') ||
                            document.querySelector('div[jsname="a3kYub"]') ||
                            document.querySelector('[role="main"]') ||
                            document.querySelector('[class*="chat-messages"]') ||
                            document.querySelector('[class*="conversation"]') ||
                            document.body;
                    } else {
                        this.chatContainer = document.querySelector('[data-list-id="chat-messages"]') ||
                            document.querySelector('[data-testid="conversation-panel-messages"]') ||
                            document.querySelector('[role="main"]') ||
                            document.querySelector('[class*="chat"]') ||
                            document.body;
                    }
                }

                const root = this.chatContainer;
                const selector = this.config.selectors.messageItem;

                // Optimized Query Strategy: Simple first, Deep only if needed
                let nodes = Array.from(root.querySelectorAll(selector));
                if (nodes.length === 0 && window.PersonaSyncObserver?.querySelectorAllDeep) {
                    nodes = window.PersonaSyncObserver.querySelectorAllDeep(selector, root);
                }

                this._pollCount++;
                this.detectBulkMode(nodes);

                const newNodes = nodes.filter(node => !this.processedNodes.has(node));
                if (newNodes.length > 0) {
                    for (const node of newNodes) {
                        await this.handleNewNode(node);
                    }
                }

                if (this.messageQueue.length > 0) {
                    await this.processMessageQueue();
                }

                // Cleanup periodic
                if (this._pollCount % 10 === 0) {
                    this.cleanMessageCache();
                }

            } catch (e) {
                console.warn('PersonaSync AI: Scan error', e);
            } finally {
                this.isScanning = false;
            }
        }

        async handleNewNode(node) {
            if (this.processedNodes.has(node)) return;

            let messageData = null;
            try {
                messageData = this.config.parser(node);
            } catch (e) {
                this.processedNodes.add(node);
                return;
            }

            if (!messageData || !messageData.text) {
                const attempts = (this.nodeRetryCounts.get(node) || 0) + 1;
                this.nodeRetryCounts.set(node, attempts);
                if (attempts > 3) this.processedNodes.add(node);
                return;
            }

            this.processedNodes.add(node);
            messageData.element = node;

            const msgKey = this.generateMessageKey(messageData);
            if (this.isRecentlyProcessed(msgKey, messageData.timestamp)) return;

            this.markMessageAsProcessed(msgKey, messageData);

            if (this.bulkModeActive) {
                messageData.timestamp = messageData.timestamp || Date.now();
                this.messageQueue.push(messageData);
                return;
            }

            await this.processMessageData(messageData);
        }

        async processMessageData(messageData) {
            if (!this.config.onMessage) return;
            try {
                await this.config.onMessage({
                    ...messageData,
                    processedAt: Date.now(),
                    bulkMode: this.bulkModeActive
                });
            } catch (err) {
                console.error('PersonaSync AI: Processor error', err);
            }
        }

        generateMessageKey(data) {
            const { sender, text, messageId } = data;
            if (messageId && !messageId.startsWith('synthetic')) {
                return `${this.config.platform}|ID|${messageId}`;
            }
            // Lightweight Fingerprint
            const normalized = (text || '').toLowerCase().replace(/\s+/g, ' ').trim().substring(0, 200);
            let h = 0;
            for (let i = 0; i < normalized.length; i++) h = Math.imul(31, h) + normalized.charCodeAt(i) | 0;
            return `${this.config.platform}|FP|${sender}|${h}`;
        }

        isRecentlyProcessed(key, timestamp) {
            if (key.includes('|ID|') && this.processedMessageIds.has(key)) return true;
            if (this.messageCache.has(key)) {
                return (Date.now() - this.messageCache.get(key)) < this.duplicateWindowMs;
            }
            return false;
        }

        markMessageAsProcessed(key, data) {
            if (key.includes('|ID|')) {
                this.processedMessageIds.add(key);
                if (this.processedMessageIds.size > this.MAX_ID_CACHE) {
                    const it = this.processedMessageIds.values();
                    this.processedMessageIds.delete(it.next().value);
                }
            }
            this.messageCache.set(key, Date.now());
            this.lastProcessedMessage = data;
        }

        detectBulkMode(nodes) {
            // Bulk if many new nodes at once
            const newCount = nodes.filter(n => !this.processedNodes.has(n)).length;
            const wasBulk = this.bulkModeActive;
            this.bulkModeActive = newCount > 10;

            if (this.bulkModeActive !== wasBulk) {
                const interval = this.bulkModeActive ? 1000 : 3000;
                this.startPolling(interval);
            }
        }

        async processMessageQueue() {
            if (this.messageQueue.length === 0) return;
            this.messageQueue.sort((a, b) => a.timestamp - b.timestamp);
            const batch = [...this.messageQueue];
            this.messageQueue = [];

            for (const msg of batch) {
                await this.processMessageData(msg);
            }
        }

        cleanMessageCache() {
            const now = Date.now();
            for (const [key, time] of this.messageCache.entries()) {
                if (now - time > this.CACHE_EXPIRY_MS) this.messageCache.delete(key);
            }
        }

        stopObserving() {
            if (this.pollIntervalId) clearInterval(this.pollIntervalId);
            if (this.observerId && window.PersonaSyncObserver) {
                window.PersonaSyncObserver.disconnect(this.observerId);
            }
            this.isRunning = false;
        }

        getStats() {
            return {
                cacheSize: this.messageCache.size,
                idCacheSize: this.processedMessageIds.size,
                bulkMode: this.bulkModeActive
            };
        }
    }

    window.PersonaSyncEnhancedMessageObserver = EnhancedMessageObserver;
    window.PersonaSyncMessageObserver = EnhancedMessageObserver;
})();

