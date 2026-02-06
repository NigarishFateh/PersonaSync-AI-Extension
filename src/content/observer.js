// DOM Observer - Monitors DOM changes for dynamic content
// Provides utilities for observing and reacting to platform UI changes

(function () {
    'use strict';

    class DOMObserver {
        constructor() {
            this.observers = new Map();
            this.callbacks = new Map();
        }

        /**
         * Observe a specific element for changes
         * @param {string|string[]|Function} selector - CSS selector(s) or function to find the element
         * @param {Function} callback - Callback function when changes occur
         * @param {Object} options - MutationObserver options + timeout
         * @returns {string} Observer ID
         */
        observe(selector, callback, options = {}) {
            const observerId = `observer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

            // Default settings
            const { timeout = 10000, ...moOptions } = options;
            const moConfig = {
                childList: true,
                subtree: true,
                attributes: false,
                characterData: false,
                ...moOptions
            };

            // Start waiting for the element
            this.waitForElement(selector, timeout)
                .then(element => {
                    // Check if we were disconnected while waiting
                    if (this.observers.has(observerId)) {
                        // This shouldn't happen as we haven't set it yet, but just in case
                        this.disconnect(observerId);
                    }

                    const observer = new MutationObserver((mutations) => {
                        try {
                            callback(mutations, element);
                        } catch (err) {
                            console.error(`PersonaSync AI: Callback error for ${selector}:`, err);
                        }
                    });

                    observer.observe(element, moConfig);
                    this.observers.set(observerId, observer);
                    this.callbacks.set(observerId, { selector, callback, options: moConfig });

                    console.log(`PersonaSync AI: Started observing ${selector}`, observerId);
                })
                .catch(err => {
                    // This is expected if the element isn't found, e.g., on different pages
                    console.debug(`PersonaSync AI: Skipping observer for ${selector} - ${err.message}`);
                });

            // Return a placeholder so it can be disconnected even before it starts
            // We set a "pending" flag or just let disconnect handle it
            this.observers.set(observerId, {
                disconnect: () => {
                    // This will be replaced by the real MutationObserver once it's ready
                    this.observers.delete(observerId);
                }
            });

            return observerId;
        }

        /**
         * Stop observing a specific observer
         * @param {string} observerId - ID of the observer to stop
         */
        disconnect(observerId) {
            const observer = this.observers.get(observerId);
            if (observer) {
                if (typeof observer.disconnect === 'function') {
                    observer.disconnect();
                }
                this.observers.delete(observerId);
                this.callbacks.delete(observerId);
                console.log(`PersonaSync AI: Disconnected observer ${observerId}`);
            }
        }

        /**
         * Disconnect all observers
         */
        disconnectAll() {
            for (const id of this.observers.keys()) {
                this.disconnect(id);
            }
        }

        /**
         * Wait for an element to appear in the DOM
         * @param {string|string[]|Function} selector - CSS selector(s) or function to find the element
         * @param {number} timeout - Maximum wait time in ms
         * @returns {Promise<Element>}
         */
        waitForElement(selector, timeout = 10000) {
            return new Promise((resolve, reject) => {
                let timeoutId = null;

                const find = (root = document) => {
                    if (typeof selector === 'function') {
                        try { return selector(); } catch (e) { return null; }
                    }

                    const selectors = Array.isArray(selector) ? selector : [selector];
                    for (const s of selectors) {
                        const el = this.querySelectorDeep(s, root);
                        if (el) return el;
                    }
                    return null;
                };

                // Check immediately
                const element = find();
                if (element) {
                    resolve(element);
                    return;
                }

                // If not found, observe DOM for it
                const observer = new MutationObserver(() => {
                    const el = find();
                    if (el) {
                        if (timeoutId) clearTimeout(timeoutId);
                        observer.disconnect();
                        resolve(el);
                    }
                });

                // document.body might be null at document_start
                const target = document.body || document.documentElement;
                observer.observe(target, {
                    childList: true,
                    subtree: true
                });

                timeoutId = setTimeout(() => {
                    observer.disconnect();
                    const selectorStr = typeof selector === 'function' ? 'custom function' : (Array.isArray(selector) ? selector.join(', ') : selector);
                    reject(new Error(`Element "${selectorStr}" not found within ${timeout}ms`));
                }, timeout);
            });
        }

        /**
         * Wait for multiple elements
         * @param {string[]} selectors - Array of CSS selectors
         * @param {number} timeout - Maximum wait time in ms
         * @returns {Promise<Element[]>}
         */
        waitForElements(selectors, timeout = 10000) {
            return Promise.all(selectors.map(s => this.waitForElement(s, timeout).catch(() => null)));
        }

        /**
         * Observe element additions matching a selector (including Shadow DOM)
         * @param {string} selector - CSS selector
         * @param {function} callback - Called when matching element is added
         * @param {Element} target - Element to observe (defaults to document.body)
         * @returns {string} Observer ID
         */
        observeAdditions(selector, callback, target = document.body) {
            const observerId = `additions_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const effectiveTarget = target || document.body || document.documentElement;

            // 1. Check existing nodes (Deep search)
            try {
                const selectorStr = Array.isArray(selector) ? selector.join(',') : selector;
                const existing = this.querySelectorAllDeep(selectorStr, effectiveTarget);
                existing.forEach(node => callback(node));
            } catch (err) {
                // Selector might be invalid for this target
            }

            // 2. Setup observer for new nodes
            const observer = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            try {
                                const isMatch = Array.isArray(selector)
                                    ? selector.some(s => node.matches(s))
                                    : node.matches(selector);

                                if (isMatch) {
                                    callback(node);
                                }

                                // Check children (Deep search)
                                const selectorStr = Array.isArray(selector) ? selector.join(',') : selector;
                                const matches = node.querySelectorAll(selectorStr);
                                matches.forEach(match => callback(match));

                                // Monitor Shadow Roots of added nodes
                                if (node.shadowRoot) {
                                    this.observeShadowRoot(node.shadowRoot, selector, callback);
                                }
                            } catch (err) {
                                // node.matches might fail on some elements
                            }
                        }
                    });
                });
            });

            observer.observe(effectiveTarget, {
                childList: true,
                subtree: true
            });

            this.observers.set(observerId, observer);
            return observerId;
        }

        /**
         * Helper to query within Shadow DOM
         */
        querySelectorDeep(selector, root = document) {
            let element = root.querySelector(selector);
            if (element) return element;

            const children = root.querySelectorAll('*');
            for (const child of children) {
                if (child.shadowRoot) {
                    element = this.querySelectorDeep(selector, child.shadowRoot);
                    if (element) return element;
                }
            }
            return null;
        }

        /**
         * Helper to query all within Shadow DOM
         */
        querySelectorAllDeep(selector, root = document) {
            let results = Array.from(root.querySelectorAll(selector));

            const children = root.querySelectorAll('*');
            for (const child of children) {
                if (child.shadowRoot) {
                    results = results.concat(this.querySelectorAllDeep(selector, child.shadowRoot));
                }
            }
            return results;
        }

        /**
         * Helper to observe Shadow Roots
         */
        observeShadowRoot(shadowRoot, selector, callback) {
            const shadowObserver = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            const isMatch = Array.isArray(selector)
                                ? selector.some(s => node.matches(s))
                                : node.matches(selector);
                            if (isMatch) callback(node);

                            const selectorStr = Array.isArray(selector) ? selector.join(',') : selector;
                            node.querySelectorAll(selectorStr).forEach(m => callback(m));

                            if (node.shadowRoot) this.observeShadowRoot(node.shadowRoot, selector, callback);
                        }
                    });
                });
            });

            shadowObserver.observe(shadowRoot, { childList: true, subtree: true });
        }
    }

    // Create global instance
    window.PersonaSyncObserver = new DOMObserver();
})();

