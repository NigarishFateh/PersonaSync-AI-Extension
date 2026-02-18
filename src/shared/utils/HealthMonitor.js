/**
 * Health Monitor Utility
 * Validates platform selectors and logs warnings if they fail.
 */
(function () {
    'use strict';

    class HealthMonitor {
        constructor() {
            this.checks = new Map();
            this.INTERVAL_MS = 15000; // Check every 15 seconds
            this.MAX_FAILURES = 2; // Warning after 2 consecutive failures
        }

        /**
         * Start monitoring selectors for a given adapter
         * @param {Object} adapter The platform adapter instance
         */
        monitorAdapter(adapter) {
            if (!adapter || typeof adapter.getSelectors !== 'function') return;

            const platformId = adapter.platformId;
            console.log(`[HealthMonitor] Initializing for ${platformId}`);

            const runCheck = () => {
                // Only monitor if we're on what looks like an application page
                if (typeof adapter.isAppPage === 'function' && !adapter.isAppPage()) {
                    return;
                }

                const selectors = adapter.getSelectors();
                const results = {};
                let failures = 0;

                for (const [key, selector] of Object.entries(selectors)) {
                    // Ignore non-critical or functional keys
                    if (typeof selector !== 'string') continue;

                    const elements = this.querySelectorAllDeep(selector);
                    const found = elements.length > 0;
                    results[key] = found;

                    if (!found && this.isCriticalSelector(key)) {
                        failures++;
                    }
                }

                if (failures > 0) {
                    this.handleFailures(platformId, results, adapter);
                } else {
                    this.resetFailures(platformId);
                }
            };

            // Run immediately and then on interval
            setTimeout(runCheck, 5000); // Wait 5s for initial DOM hydration
            const intervalId = setInterval(runCheck, this.INTERVAL_MS);
            this.checks.set(platformId, { intervalId, failureCount: 0 });
        }

        isCriticalSelector(key) {
            // sendBtn is often optional/dynamic (especially on Discord)
            return ['input', 'messageItem'].includes(key);
        }

        handleFailures(platformId, results, adapter) {
            const state = this.checks.get(platformId);
            if (!state) return;

            state.failureCount++;

            if (state.failureCount >= this.MAX_FAILURES) {
                const failing = Object.entries(results)
                    .filter(([key, found]) => !found && this.isCriticalSelector(key))
                    .map(([key]) => key);

                if (failing.length > 0) {
                    console.warn(
                        `%c[PersonaSync AI] CRITICAL SELECTOR FAILURE on ${platformId.toUpperCase()}`,
                        'color: #ff6b6b; font-weight: bold; font-size: 11px;',
                        `\nFailing selectors: ${failing.join(', ')}`,
                        `\nFull Results:`, results,
                        `\nReason: The DOM structure of ${platformId} may have changed.`
                    );

                    // Send to background for potential reporting or telemetry
                    try {
                        chrome.runtime.sendMessage({
                            type: 'SELECTOR_FAILURE_DETECTED',
                            data: {
                                platform: platformId,
                                failingSelectors: failing,
                                results: results,
                                url: window.location.href,
                                timestamp: Date.now()
                            }
                        });
                    } catch (e) {
                        // ignore extension context invalidated errors
                    }
                }

                // Reset after logging to avoid spam
                state.failureCount = 0;
            }
        }

        resetFailures(platformId) {
            const state = this.checks.get(platformId);
            if (state) state.failureCount = 0;
        }

        querySelectorAllDeep(selector, root = document) {
            if (window.PersonaSyncObserver?.querySelectorAllDeep) {
                return window.PersonaSyncObserver.querySelectorAllDeep(selector, root);
            }

            let results = Array.from(root.querySelectorAll(selector));
            for (const child of root.querySelectorAll('*')) {
                if (child.shadowRoot) {
                    results = results.concat(this.querySelectorAllDeep(selector, child.shadowRoot));
                }
            }
            return results;
        }

        stop(platformId) {
            const state = this.checks.get(platformId);
            if (state) {
                clearInterval(state.intervalId);
                this.checks.delete(platformId);
            }
        }
    }

    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncHealthMonitor = new HealthMonitor();
        const context = typeof document !== 'undefined' ? 'DOM' : 'non-DOM';
        console.log(`PersonaSync AI: Health Monitor Loaded in ${context} context`);
    }
})();
