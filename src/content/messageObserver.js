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
                // 1. Observe the body for maximum resilience in SPAs (where containers are replaced)
                const target = document.body || document.documentElement;

                // 2. Initialize MutationObserver (via global PersonaSyncObserver)
                // We observe the body but use selectors to identify message items
                this.observerId = window.PersonaSyncObserver.observeAdditions(
                    this.config.selectors.messageItem,
                    (node) => {
                        // Extra safety check: ensure node is still in document
                        if (!node.isConnected) return;
                        this.handleNewNode(node);
                    },
                    target
                );

                this.isRunning = true;
                console.log(`PersonaSync AI: Message observer for ${this.config.platform} is active (Global Body Observer)`);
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

            // ETHICAL SCRAPING: Only scrape when the user is actively viewing the tab
            if (document.visibilityState !== 'visible') {
                return;
            }

            // No duplicate detections
            if (this.processedNodes.has(node)) return;

            // Extract data
            const messageData = this.config.parser(node);

            if (!messageData) {
                // Not a valid message according to parser
                return;
            }

            // Successfully parsed a node
            this.processedNodes.add(node);
            console.log(`PersonaSync AI: [${this.config.platform}] Potential message detected from ${messageData.sender || 'Unknown'}`);

            // 3. Filter messages not sent by the user (Self messages ignored)
            if (messageData.isOutgoing) {
                console.log('PersonaSync AI: Ignoring outgoing message');
                return;
            }

            // 4. Extract: Message text, Sender name, Timestamp
            const { text, sender, timestamp } = messageData;

            if (text) {
                console.log(`PersonaSync AI: [${this.config.platform}] Dispatching incoming message: "${text.substring(0, 30)}..."`);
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
