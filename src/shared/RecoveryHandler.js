/**
 * Recovery Handler
 * Prevents extension crashes and auto-disables on errors
 */

class RecoveryHandler {
    constructor() {
        this.errorLog = [];
        this.disabledFeatures = new Set();
        this.featureErrorCount = {};
        this.maxErrorsBeforeDisable = 5;
        this.logStorageKey = 'PersonaSyncErrorLog';
        this.configStorageKey = 'PersonaSyncRecoveryConfig';

        this.initializeErrorHandlers();
        this.loadRecoveryConfig();
    }

    initializeErrorHandlers() {
        if (typeof window !== 'undefined') {
            window.addEventListener('unhandledrejection', (event) => {
                this.logError('unhandledRejection', event.reason, true);
                event.preventDefault();
            });

            window.addEventListener('error', (event) => {
                this.logError('globalError', event.error, true);
                return true;
            });
        }

        if (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope') {
            self.addEventListener('unhandledrejection', (event) => {
                this.logError('swUnhandledRejection', event.reason, true);
                event.preventDefault();
            });
        }
    }

    wrap(fn, featureName = 'unknown', rethrow = false) {
        return async (...args) => {
            try {
                if (this.isFeatureDisabled(featureName)) return null;
                return await fn(...args);
            } catch (error) {
                this.handleFeatureError(featureName, error, rethrow);
                return null;
            }
        };
    }

    wrapSync(fn, featureName = 'unknown', rethrow = false) {
        return (...args) => {
            try {
                if (this.isFeatureDisabled(featureName)) return null;
                return fn(...args);
            } catch (error) {
                this.handleFeatureError(featureName, error, rethrow);
                return null;
            }
        };
    }

    handleFeatureError(featureName, error, rethrow = false) {
        if (!this.featureErrorCount[featureName]) this.featureErrorCount[featureName] = 0;
        this.featureErrorCount[featureName]++;
        this.logError(featureName, error, false);

        if (this.featureErrorCount[featureName] >= this.maxErrorsBeforeDisable) {
            this.disableFeature(featureName);
        }

        if (rethrow) throw error;
    }

    disableFeature(featureName) {
        this.disabledFeatures.add(featureName);
        this.saveRecoveryConfig();
    }

    enableFeature(featureName) {
        this.disabledFeatures.delete(featureName);
        this.featureErrorCount[featureName] = 0;
        this.saveRecoveryConfig();
    }

    isFeatureDisabled(featureName) {
        return this.disabledFeatures.has(featureName);
    }

    logError(component, error, isCritical = false) {
        const timestamp = new Date().toISOString();
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : 'No stack trace';

        if (component === 'globalError' || component === 'unhandledRejection') {
            if (errorMessage.includes('Extension context invalidated')) return;
            const isOurError = errorStack.includes('chrome-extension://') || errorMessage.includes('PersonaSync');
            if (!isOurError) return;
        }

        this.errorLog.push({ timestamp, component, message: errorMessage, stack: errorStack, critical: isCritical });
        if (this.errorLog.length > 100) this.errorLog.shift();
        this.saveErrorLog();
    }

    async saveErrorLog() {
        try {
            if (typeof chrome !== 'undefined' && chrome.storage) {
                await chrome.storage.local.set({ [this.logStorageKey]: this.errorLog });
            } else {
                const globalScope = typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis;
                if (globalScope && globalScope.localStorage) {
                    globalScope.localStorage.setItem(this.logStorageKey, JSON.stringify(this.errorLog));
                }
            }
        } catch (e) { }
    }

    async saveRecoveryConfig() {
        try {
            const config = {
                disabledFeatures: Array.from(this.disabledFeatures),
                errorCounts: this.featureErrorCount,
                timestamp: new Date().toISOString()
            };
            if (typeof chrome !== 'undefined' && chrome.storage) {
                await chrome.storage.local.set({ [this.configStorageKey]: config });
            } else {
                const globalScope = typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis;
                if (globalScope && globalScope.localStorage) {
                    globalScope.localStorage.setItem(this.configStorageKey, JSON.stringify(config));
                }
            }
        } catch (e) { }
    }

    async loadRecoveryConfig() {
        try {
            if (typeof chrome !== 'undefined' && chrome.storage) {
                const res = await chrome.storage.local.get([this.configStorageKey]);
                const config = res[this.configStorageKey];
                if (config) {
                    this.disabledFeatures = new Set(config.disabledFeatures || []);
                    this.featureErrorCount = config.errorCounts || {};
                }
            } else {
                const globalScope = typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis;
                if (globalScope && globalScope.localStorage) {
                    const stored = globalScope.localStorage.getItem(this.configStorageKey);
                    if (stored) {
                        const config = JSON.parse(stored);
                        this.disabledFeatures = new Set(config.disabledFeatures || []);
                        this.featureErrorCount = config.errorCounts || {};
                    }
                }
            }
        } catch (e) { }
    }
}

const globalScope = typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope'
    ? self
    : (typeof window !== 'undefined' ? window : globalThis);

if (globalScope && !globalScope.PersonaSyncRecoveryHandler) {
    globalScope.PersonaSyncRecoveryHandler = new RecoveryHandler();
}
