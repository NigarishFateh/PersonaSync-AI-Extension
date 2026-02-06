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
        }

        async startObserving() {
            if (this.isRunning) return true;
            if (!this.config || !this.config.selectors) {
                console.warn('PersonaSync AI: Message observer started without valid configuration');
                return false;
            }

            console.log(`PersonaSync AI: Starting generic message observer for ${this.config.platform}`);

            try {
                const target = document.body || document.documentElement;
                this.observerId = window.PersonaSyncObserver.observeAdditions(
                    this.config.selectors.messageItem,
                    (node) => {
                        if (!node.isConnected) return;
                        this.handleNewNode(node);
                    },
                    target
                );

                this.isRunning = true;
                return true;
            } catch (error) {
                console.error(`PersonaSync AI: Failed to start message observer for ${this.config.platform}`, error);
                return false;
            }
        }

        handleNewNode(node) {
            if (!this.config || !this.config.parser) return;
            if (document.visibilityState !== 'visible') {
                console.log('PersonaSync AI: Skipping node - document not visible');
                return;
            }
            if (this.processedNodes.has(node)) return;

            console.log(`PersonaSync AI: Analyzing potential message node for ${this.config.platform}`);
            const messageData = this.config.parser(node);

            if (!messageData) {
                // Too noisy to log every failed parse, but good to know it's trying
                return;
            }

            this.processedNodes.add(node);
            if (messageData.isOutgoing) {
                console.log('PersonaSync AI: Detected outgoing message, skipping suggestion');
                return;
            }

            const { text, sender, timestamp } = messageData;
            console.log(`PersonaSync AI: New incoming message detected from ${sender}: "${text.substring(0, 30)}..."`);

            if (text) {
                this.config.onMessage({
                    platform: this.config.platform,
                    text: text.trim(),
                    sender: sender ? sender.trim() : 'Unknown',
                    timestamp: timestamp || Date.now(),
                    element: node
                });
            }
        }

        stopObserving() {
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
