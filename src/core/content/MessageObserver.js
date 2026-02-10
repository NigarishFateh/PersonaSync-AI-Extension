/**
 * Generic Message Observer
 * Provides a unified way to detect incoming messages across platforms.
 */

(function () {
    'use strict';

    class GenericMessageObserver {
        constructor(config) {
            this.config = config;
            this.processedNodes = new WeakSet();
            this.observerId = null;
            this.isRunning = false;
            this.pollIntervalId = null;
            this._pollCount = 0;
        }

        /** Polling fallback - scan for new messages periodically (works when MutationObserver misses) */
        scanForNewMessages() {
            const root = document.body || document.documentElement;
            if (!root) return;
            let nodes = [];
            try {
                if (this.config?.scanFn) {
                    nodes = this.config.scanFn(root);
                } else if (this.config?.selectors?.messageItem && window.PersonaSyncObserver) {
                    const selector = this.config.selectors.messageItem;
                    nodes = window.PersonaSyncObserver.querySelectorAllDeep(selector, root);
                }
                this._pollCount = (this._pollCount || 0) + 1;
                // Log less frequently (every 100 polls = ~100s)
                if (this._pollCount % 100 === 1 && nodes.length > 0) {
                    // console.log(`PersonaSync AI: [Poll] Found ${nodes.length} message elements`);
                }
                nodes.forEach((node) => {
                    // Re-check connectivity
                    if (node && node.isConnected && !this.processedNodes.has(node)) {
                        this.handleNewNode(node);
                    }
                });
            } catch (e) { /* ignore */ }
        }

        startPolling(intervalMs = 2000) {
            if (this.pollIntervalId) return;
            this.pollIntervalId = setInterval(() => this.scanForNewMessages(), intervalMs);
            console.log(`PersonaSync AI: Polling for messages every ${intervalMs}ms (fallback)`);
        }

        async startObserving() {
            if (this.isRunning) return true;
            if (!this.config || !this.config.selectors) {
                console.warn('PersonaSync AI: Message observer started without valid configuration');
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

            console.log(`PersonaSync AI: Starting generic message observer for ${this.config.platform}`);

            try {
                this.observerId = window.PersonaSyncObserver.observeAdditions(
                    this.config.selectors.messageItem,
                    (node) => {
                        if (!node || !node.isConnected) return;
                        this.handleNewNode(node);
                    },
                    target
                );

                this.isRunning = true;
                if (this.config.pollInterval) this.startPolling(this.config.pollInterval);
                return true;
            } catch (error) {
                console.error(`PersonaSync AI: Failed to start message observer for ${this.config.platform}`, error);
                return false;
            }
        }

        handleNewNode(node) {
            if (!this.config || !this.config.parser) return;
            if (this.processedNodes.has(node)) return;

            console.log(`PersonaSync AI: Analyzing potential message node for ${this.config.platform}`);
            const messageData = this.config.parser(node);

            if (!messageData) {
                // Too noisy to log every failed parse, but good to know it's trying
                return;
            }

            this.processedNodes.add(node);
            const { text, sender, timestamp, isOutgoing } = messageData;
            console.log(`PersonaSync AI: New incoming message detected from ${sender}: "${text.substring(0, 30)}..."`);

            if (!text) return;

            if (isOutgoing) {
                console.log(`PersonaSync AI: Outgoing message detected (for training)`);
            } else {
                console.log(`PersonaSync AI: Incoming message from ${sender}: "${text.substring(0, 30)}..."`);
            }

            this.config.onMessage({
                platform: this.config.platform,
                text: text.trim(),
                sender: sender ? sender.trim() : 'Unknown',
                timestamp: timestamp || Date.now(),
                isOutgoing: !!isOutgoing,
                element: node
            });
        }

        stopObserving() {
            if (this.pollIntervalId) {
                clearInterval(this.pollIntervalId);
                this.pollIntervalId = null;
            }
            if (this.observerId) {
                window.PersonaSyncObserver.disconnect(this.observerId);
                this.observerId = null;
            }
            this.isRunning = false;
            return true;
        }
    }

    window.PersonaSyncMessageObserver = GenericMessageObserver;
})();
