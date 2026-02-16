/**
 * DOM Mutation Observer Wrapper - Performance Optimized
 * Efficiently handles deep DOM traversal and Shadow Root monitoring
 */

(function () {
    'use strict';

    class DOMMutationObserver {
        constructor() {
            this.observers = new Map();
            this.callbacks = new Map();
            this.shadowRootsObserved = new WeakSet();
        }

        observe(selector, callback, options = {}) {
            const observerId = `observer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const { timeout = 10000, ...moOptions } = options;
            const moConfig = { childList: true, subtree: true, attributes: false, characterData: false, ...moOptions };

            this.waitForElement(selector, timeout)
                .then(element => {
                    if (this.observers.has(observerId)) {
                        const existing = this.observers.get(observerId);
                        if (existing && existing.disconnect) existing.disconnect();
                    }

                    const observer = new MutationObserver((mutations) => {
                        try { callback(mutations, element); } catch (err) { console.error(`PersonaSync AI: Callback error:`, err); }
                    });

                    observer.observe(element, moConfig);
                    this.observers.set(observerId, observer);
                    this.callbacks.set(observerId, { selector, callback, options: moConfig });
                })
                .catch(err => console.debug(`PersonaSync AI: ${selector} not found - ${err.message}`));

            return observerId;
        }

        disconnect(observerId) {
            const observer = this.observers.get(observerId);
            if (observer) {
                if (typeof observer.disconnect === 'function') observer.disconnect();
                this.observers.delete(observerId);
                this.callbacks.delete(observerId);
            }
        }

        waitForElement(selector, timeout = 10000) {
            return new Promise((resolve, reject) => {
                const find = (root = document) => {
                    if (typeof selector === 'function') { try { return selector(); } catch (e) { return null; } }
                    const selectors = Array.isArray(selector) ? selector : [selector];
                    for (const s of selectors) {
                        const el = this.querySelectorDeep(s, root);
                        if (el) return el;
                    }
                    return null;
                };

                const element = find();
                if (element) { resolve(element); return; }

                const observer = new MutationObserver(() => {
                    const el = find();
                    if (el) { observer.disconnect(); resolve(el); }
                });

                observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
                setTimeout(() => {
                    observer.disconnect();
                    reject(new Error(`Timeout`));
                }, timeout);
            });
        }

        observeAdditions(selector, callback, target = document.body) {
            const observerId = `additions_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const selectorStr = Array.isArray(selector) ? selector.join(',') : selector;

            // Initial scan using requestIdleCallback to prevent UI block
            const scan = () => {
                const currentNodes = this.querySelectorAllDeep(selectorStr, target);
                currentNodes.forEach(node => callback(node));
            };

            if (window.requestIdleCallback) {
                requestIdleCallback(scan);
            } else {
                setTimeout(scan, 100);
            }

            const observer = new MutationObserver((mutations) => {
                for (const mutation of mutations) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.matches(selectorStr)) callback(node);
                            const matches = node.querySelectorAll(selectorStr);
                            if (matches.length > 0) matches.forEach(m => callback(m));

                            // Check for shadow roots in added subtree
                            if (node.shadowRoot) this.observeShadowRoot(node.shadowRoot, selectorStr, callback);

                            // Only search for potential shadow hosts in added nodes to avoid full DOM iteration
                            const shadows = node.querySelectorAll && node.querySelectorAll('*');
                            if (shadows) {
                                for (const s of shadows) {
                                    if (s.shadowRoot) this.observeShadowRoot(s.shadowRoot, selectorStr, callback);
                                }
                            }
                        }
                    }
                }
            });

            const safeTarget = (target instanceof Node) ? target : document.body;
            observer.observe(safeTarget, { childList: true, subtree: true });
            this.observers.set(observerId, observer);
            return observerId;
        }

        querySelectorDeep(selector, root = document) {
            let element = root.querySelector(selector);
            if (element) return element;

            // TreeWalker is faster than querySelectorAll('*')
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
                acceptNode: (node) => node.shadowRoot ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
            });

            while (walker.nextNode()) {
                element = this.querySelectorDeep(selector, walker.currentNode.shadowRoot);
                if (element) return element;
            }
            return null;
        }

        querySelectorAllDeep(selector, root = document) {
            let results = Array.from(root.querySelectorAll(selector));

            const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
                acceptNode: (node) => node.shadowRoot ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
            });

            while (walker.nextNode()) {
                results = results.concat(this.querySelectorAllDeep(selector, walker.currentNode.shadowRoot));
            }
            return results;
        }

        observeShadowRoot(shadowRoot, selector, callback) {
            if (this.shadowRootsObserved.has(shadowRoot)) return;
            this.shadowRootsObserved.add(shadowRoot);

            const observer = new MutationObserver((mutations) => {
                for (const mutation of mutations) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.matches(selector)) callback(node);
                            node.querySelectorAll(selector).forEach(m => callback(m));
                            if (node.shadowRoot) this.observeShadowRoot(node.shadowRoot, selector, callback);
                        }
                    }
                }
            });

            observer.observe(shadowRoot, { childList: true, subtree: true });
        }
    }

    window.PersonaSyncObserver = new DOMMutationObserver();
})();
