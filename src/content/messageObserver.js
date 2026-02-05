/**
 * Generic Message Observer
 * Provides a unified way to detect incoming messages across platforms.
 */

(function () {
    'use strict';

    class GenericMessageObserver {
        /**
         * @param {Object} config - Platform specific configuration
         * @param {string} config.platform - Platform name
         * @param {Object} config.selectors - CSS selectors
         * @param {Function} config.parser - Function to extract message data from a node
         * @param {Function} config.onMessage - Callback function when a new incoming message is detected
         */
        constructor(config) {
            this.config = config;
            this.processedNodes = new WeakSet();
            this.observerId = null;
            this.isRunning = false;
        }

        /**
         * Starts observing for messages
         */
        async startObserving() {
            if (this.isRunning) return true;
            if (!this.config || !this.config.selectors) {
                console.warn('PersonaSync AI: Message observer started without valid configuration');
                return false;
            }

            console.log(`PersonaSync AI: Starting generic message observer for ${this.config.platform}`);

            try {
                // 1. Watch message container nodes (Wait for the list to appear)
                let target = document.body || document.documentElement;
                if (this.config.selectors.messageList) {
                    try {
                        target = await window.PersonaSyncObserver.waitForElement(this.config.selectors.messageList);
                    } catch (e) {
                        console.warn(`PersonaSync AI: Could not find specific message list for ${this.config.platform}, falling back to body`);
                    }
                }

                // 2. Initialize MutationObserver (via global PersonaSyncObserver)
                this.observerId = window.PersonaSyncObserver.observeAdditions(
                    this.config.selectors.messageItem,
                    (node) => this.handleNewNode(node),
                    target
                );

                this.isRunning = true;
                console.log(`PersonaSync AI: Message observer for ${this.config.platform} is active`);
                return true;
            } catch (error) {
                console.error(`PersonaSync AI: Failed to start message observer for ${this.config.platform}`, error);
                return false;
            }
        }

        /**
         * Handles a new node added to the DOM
         * @param {Element} node 
         */
        handleNewNode(node) {
            if (!this.config || !this.config.parser) return;

            // No duplicate detections
            if (this.processedNodes.has(node)) return;
            this.processedNodes.add(node);

            // Extract data
            const messageData = this.config.parser(node);

            if (!messageData) return;

            // 3. Filter messages not sent by the user (Self messages ignored)
            if (messageData.isOutgoing) {
                // console.log('PersonaSync AI: Ignoring outgoing message');
                return;
            }

            // 4. Extract: Message text, Sender name, Timestamp
            const { text, sender, timestamp } = messageData;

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

        /**
         * Stops the observer
         */
        stopObserving() {
            if (this.observerId) {
                window.PersonaSyncObserver.disconnect(this.observerId);
                this.observerId = null;
            }
            this.isRunning = false;
            return true;
        }
    }

    // Export to window
    window.PersonaSyncMessageObserver = GenericMessageObserver;
    console.log('PersonaSync AI: Generic Message Observer loaded');
})();
