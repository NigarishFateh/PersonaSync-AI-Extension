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
         * @param {string} selector - CSS selector for the element to observe
         * @param {function} callback - Callback function when changes occur
         * @param {object} options - MutationObserver options
         * @returns {string} Observer ID
         */
        observe(selector, callback, options = {}) {
            const observerId = `observer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

            const defaultOptions = {
                childList: true,
                subtree: true,
                attributes: false,
                characterData: false,
                ...options
            };

            // Wait for element to exist
            this.waitForElement(selector).then(element => {
                const observer = new MutationObserver((mutations) => {
                    callback(mutations, element);
                });

                observer.observe(element, defaultOptions);
                this.observers.set(observerId, observer);
                this.callbacks.set(observerId, { selector, callback, options: defaultOptions });

                console.log(`PersonaSync AI Observer: Started observing ${selector}`, observerId);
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
                observer.disconnect();
                this.observers.delete(observerId);
                this.callbacks.delete(observerId);
                console.log(`PersonaSync AI Observer: Stopped observer ${observerId}`);
            }
        }

        /**
         * Disconnect all observers
         */
        disconnectAll() {
            this.observers.forEach((observer, id) => {
                observer.disconnect();
                console.log(`PersonaSync AI Observer: Stopped observer ${id}`);
            });
            this.observers.clear();
            this.callbacks.clear();
        }

        /**
         * Wait for an element to appear in the DOM
         * @param {string} selector - CSS selector
         * @param {number} timeout - Maximum wait time in ms
         * @returns {Promise<Element>}
         */
        waitForElement(selector, timeout = 10000) {
            return new Promise((resolve, reject) => {
                const element = document.querySelector(selector);

                if (element) {
                    resolve(element);
                    return;
                }

                const observer = new MutationObserver(() => {
                    const element = document.querySelector(selector);
                    if (element) {
                        observer.disconnect();
                        clearTimeout(timeoutId);
                        resolve(element);
                    }
                });

                observer.observe(document.body, {
                    childList: true,
                    subtree: true
                });

                const timeoutId = setTimeout(() => {
                    observer.disconnect();
                    reject(new Error(`Element ${selector} not found within ${timeout}ms`));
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
            return Promise.all(selectors.map(selector => this.waitForElement(selector, timeout)));
        }

        /**
         * Observe element additions matching a selector
         * @param {string} selector - CSS selector
         * @param {function} callback - Called when matching element is added
         * @returns {string} Observer ID
         */
        observeAdditions(selector, callback) {
            const observerId = `additions_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

            const observer = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.matches(selector)) {
                                callback(node);
                            }
                            // Check children
                            const matches = node.querySelectorAll(selector);
                            matches.forEach(match => callback(match));
                        }
                    });
                });
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });

            this.observers.set(observerId, observer);
            console.log(`PersonaSync AI Observer: Watching for additions of ${selector}`, observerId);

            return observerId;
        }
    }

    // Create global instance
    window.PersonaSyncObserver = new DOMObserver();

    console.log('PersonaSync AI: DOM Observer initialized');
})();
