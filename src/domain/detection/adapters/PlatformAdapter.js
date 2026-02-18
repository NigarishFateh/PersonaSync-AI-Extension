/**
 * Base Platform Adapter
 * Defines the contract for all platform-specific adapters
 */
(function () {
    'use strict';

    class PlatformAdapterRegistry {
        constructor() {
            this._factories = [];
        }

        /**
         * Register an adapter factory.
         * @param {(ctx: {location: Location, document: Document, window: Window}) => (object|null)} factory
         */
        register(factory) {
            if (typeof factory !== 'function') return;
            this._factories.push(factory);
        }

        /**
         * Try to create an adapter instance that matches the current page.
         */
        detect(ctx = { location: window.location, document, window }) {
            for (const factory of this._factories) {
                try {
                    const instance = factory(ctx);
                    if (instance) return instance;
                } catch (e) {
                    // ignore individual factory failure
                }
            }
            return null;
        }

        list() {
            return this._factories.slice();
        }
    }

    class PlatformAdapter {
        constructor(platformId, platformName, color, icon) {
            if (new.target === PlatformAdapter) {
                throw new Error("Cannot instantiate abstract class PlatformAdapter");
            }
            this.platformId = platformId;
            this.metadata = {
                platform: platformId,
                name: platformName || platformId,
                color: color || '#666666',
                icon: icon || '❓'
            };
        }

        /**
         * Get platform metadata
         */
        getMetadata() {
            return this.metadata;
        }

        /**
         * Get platform-specific DOM selectors
         * @returns {object} { messageItem, input, sendBtn, ... }
         */
        getSelectors() {
            throw new Error("Method 'getSelectors' must be implemented.");
        }

        /**
         * Parse a DOM node into a message object
         * @param {HTMLElement} node 
         * @returns {object|null} { text, sender, isOutgoing, messageId, timestamp }
         */
        parseMessage(node) {
            throw new Error("Method 'parseMessage' must be implemented.");
        }

        /**
         * Send a message to the active conversation
         * @param {string} message 
         * @returns {Promise<boolean>}
         */
        async sendMessage(message) {
            throw new Error("Method 'sendMessage' must be implemented.");
        }

        /**
         * Insert a message into the input field (draft)
         * @param {string} message 
         * @returns {Promise<boolean>}
         */
        async insertMessage(message) {
            throw new Error("Method 'insertMessage' must be implemented.");
        }

        /**
         * Get the name of the currently active contact/channel
         * @returns {string|null}
         */
        getActiveContact() {
            throw new Error("Method 'getActiveContact' must be implemented.");
        }

        /**
         * Get the identity of the current user (Self)
         * @returns {string|null}
         */
        getSelfIdentity() {
            return null; // Optional implementation
        }

        /**
         * Get the input element for attachment UI
         * @param {HTMLElement} root Optional root to search within
         * @returns {HTMLElement|null}
         */
        getComposeBox(root = document) {
            // Default implementation using selectors
            const selectors = this.getSelectors();
            if (!selectors.input) return null;

            const inputSelectors = Array.isArray(selectors.input)
                ? selectors.input
                : selectors.input.split(',').map(s => s.trim());

            for (const sel of inputSelectors) {
                // Use observer's querySelectorAllDeep if available, else standard
                const queryFn = window.PersonaSyncObserver?.querySelectorAllDeep
                    ? (s, r) => window.PersonaSyncObserver.querySelectorAllDeep(s, r)
                    : (s, r) => Array.from(r.querySelectorAll(s));

                const els = queryFn(sel, root);
                // Filter visible/editable
                const valid = els.filter(el => {
                    const isVisible = el.offsetParent !== null;
                    const isEditable = el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';

                    const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();
                    const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase();
                    const isSearch = placeholder.includes('search') || ariaLabel.includes('search') || el.closest('[role="search"]');

                    return isVisible && isEditable && !isSearch;
                });

                if (valid.length > 0) return valid[0];
            }
            return null;
        }

        /**
         * Get polling interval in milliseconds
         */
        getPollInterval() {
            return 1000;
        }

        /**
         * Check if current page is the actual messaging interface
         * @returns {boolean}
         */
        isAppPage() {
            return true; // Default to true, child classes should override
        }

        /**
         * Helper to wait
         */
        async _wait(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        }
    }

    // Expose to window
    window.PersonaSyncPlatformAdapter = PlatformAdapter;
    window.PersonaSyncPlatformAdapterRegistry = window.PersonaSyncPlatformAdapterRegistry || new PlatformAdapterRegistry();
})();
