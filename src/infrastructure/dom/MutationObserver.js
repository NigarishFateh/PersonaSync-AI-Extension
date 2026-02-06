/**
 * DOM Mutation Observer Wrapper
 * Monitors DOM changes for dynamic content
 */

(function () {
    'use strict';

    class DOMMutationObserver {
        constructor() {
            this.observers = new Map();
            this.callbacks = new Map();
        }

        observe(selector, callback, options = {}) {
            const observerId = `observer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const { timeout = 10000, ...moOptions } = options;
            const moConfig = { childList: true, subtree: true, attributes: false, characterData: false, ...moOptions };

            this.waitForElement(selector, timeout)
                .then(element => {
                    if (this.observers.has(observerId)) this.disconnect(observerId);

                    const observer = new MutationObserver((mutations) => {
                        try { callback(mutations, element); } catch (err) { console.error(`PersonaSync AI: Callback error for ${selector}:`, err); }
                    });

                    observer.observe(element, moConfig);
                    this.observers.set(observerId, observer);
                    this.callbacks.set(observerId, { selector, callback, options: moConfig });
                })
                .catch(err => console.debug(`PersonaSync AI: Skipping observer for ${selector} - ${err.message}`));

            this.observers.set(observerId, { disconnect: () => this.observers.delete(observerId) });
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

        disconnectAll() {
            for (const id of this.observers.keys()) this.disconnect(id);
        }

        waitForElement(selector, timeout = 10000) {
            return new Promise((resolve, reject) => {
                let timeoutId = null;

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
                    if (el) { if (timeoutId) clearTimeout(timeoutId); observer.disconnect(); resolve(el); }
                });

                const target = document.body || document.documentElement;
                observer.observe(target, { childList: true, subtree: true });

                timeoutId = setTimeout(() => {
                    observer.disconnect();
                    const selectorStr = typeof selector === 'function' ? 'custom' : (Array.isArray(selector) ? selector.join(', ') : selector);
                    reject(new Error(`Element "${selectorStr}" not found within ${timeout}ms`));
                }, timeout);
            });
        }

        observeAdditions(selector, callback, target = document.body) {
            const observerId = `additions_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const effectiveTarget = target || document.body || document.documentElement;
            const selectorStr = Array.isArray(selector) ? selector.join(',') : selector;

            console.log(`PersonaSync AI: [MutationObserver] Monitoring additions for [${selectorStr}] on`, effectiveTarget);

            try {
                const currentNodes = this.querySelectorAllDeep(selectorStr, effectiveTarget);
                if (currentNodes.length > 0) {
                    console.log(`PersonaSync AI: [MutationObserver] Found ${currentNodes.length} existing nodes for [${selectorStr}]`);
                    currentNodes.forEach(node => callback(node));
                }
            } catch (err) {
                console.warn('PersonaSync AI: [MutationObserver] Error during initial node search:', err);
            }

            const observer = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            try {
                                const isMatch = Array.isArray(selector) ? selector.some(s => node.matches(s)) : node.matches(selector);
                                if (isMatch) {
                                    console.log('PersonaSync AI: [MutationObserver] Direct match found for added node');
                                    callback(node);
                                }

                                const matchesInside = node.querySelectorAll(selectorStr);
                                if (matchesInside.length > 0) {
                                    console.log(`PersonaSync AI: [MutationObserver] Found ${matchesInside.length} matches inside added subtree`);
                                    matchesInside.forEach(match => callback(match));
                                }

                                if (node.shadowRoot) this.observeShadowRoot(node.shadowRoot, selector, callback);
                            } catch (err) { }
                        }
                    });
                });
            });

            observer.observe(effectiveTarget, { childList: true, subtree: true });
            this.observers.set(observerId, observer);
            return observerId;
        }

        querySelectorDeep(selector, root = document) {
            let element = root.querySelector(selector);
            if (element) return element;
            for (const child of root.querySelectorAll('*')) {
                if (child.shadowRoot) {
                    element = this.querySelectorDeep(selector, child.shadowRoot);
                    if (element) return element;
                }
            }
            return null;
        }

        querySelectorAllDeep(selector, root = document) {
            let results = Array.from(root.querySelectorAll(selector));
            for (const child of root.querySelectorAll('*')) {
                if (child.shadowRoot) results = results.concat(this.querySelectorAllDeep(selector, child.shadowRoot));
            }
            return results;
        }

        observeShadowRoot(shadowRoot, selector, callback) {
            const shadowObserver = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            const isMatch = Array.isArray(selector) ? selector.some(s => node.matches(s)) : node.matches(selector);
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

    window.PersonaSyncObserver = new DOMMutationObserver();
})();
