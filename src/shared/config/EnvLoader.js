/**
 * Environment Configuration Loader
 * Loads API keys from environment variables for Chrome extension
 * Uses chrome.storage.local instead of localStorage (which doesn't work in service workers)
 */

(function () {
    'use strict';

    const EnvLoader = {
        DEBUG: false,

        // Helper for logging
        log(...args) {
            if (this.DEBUG) console.log('PersonaSync AI: [EnvLoader]', ...args);
        },

        // Load environment variable from chrome.storage.local
        async getEnvVar(key, defaultValue = null) {
            // Try process.env (Node.js environment)
            if (typeof process !== 'undefined' && process.env[key]) {
                return process.env[key];
            }

            // Get the correct global scope
            const globalScope = (typeof self !== 'undefined' &&
                (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
                ? self : (typeof window !== 'undefined' ? window : globalThis);

            // Try global env (for browser simulation)
            if (globalScope.env && globalScope.env[key]) {
                return globalScope.env[key];
            }

            // Try chrome.storage.local (works in both popup and service worker)
            if (typeof chrome !== 'undefined' && chrome.storage) {
                return new Promise((resolve) => {
                    const storageKey = `PERSONASYNC_${key}`;
                    chrome.storage.local.get([storageKey], (result) => {
                        resolve(result[storageKey] || defaultValue);
                    });
                });
            }

            return defaultValue;
        },

        // Get all API keys (async)
        async getApiKeys() {
            const [groq, gemini, openrouter, huggingface] = await Promise.all([
                this.getEnvVar('GROQ_API_KEY'),
                this.getEnvVar('GEMINI_API_KEY'),
                this.getEnvVar('OPENROUTER_API_KEY'),
                this.getEnvVar('HUGGINGFACE_API_KEY')
            ]);

            return { groq, gemini, openrouter, huggingface };
        },

        // Set API key to chrome.storage.local
        setApiKey(provider, key) {
            if (typeof chrome !== 'undefined' && chrome.storage) {
                const storageKey = `PERSONASYNC_${provider.toUpperCase()}_API_KEY`;
                chrome.storage.local.set({ [storageKey]: key }, () => {
                    this.log(`Saved ${provider} API key to storage`);
                });
            }
        },

        // Remove API key from chrome.storage.local
        removeApiKey(provider) {
            if (typeof chrome !== 'undefined' && chrome.storage) {
                const storageKey = `PERSONASYNC_${provider.toUpperCase()}_API_KEY`;
                chrome.storage.local.remove(storageKey);
            }
        },

        // Initialize - verify existing keys
        async initialize() {
            if (this._initializing) return this._initializing;

            this._initializing = (async () => {
                try {
                    const keys = await this.getApiKeys();
                    const providersFound = Object.keys(keys).filter(p => !!keys[p]);
                    if (providersFound.length > 0) {
                        this.log('Active providers found:', providersFound);
                    } else {
                        this.log('No API keys found in storage.');
                    }
                } catch (error) {
                    if (this.DEBUG) console.error('PersonaSync AI: [EnvLoader] Init failed', error);
                }
            })();
            return this._initializing;
        }
    };

    // Global export
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncEnvLoader = EnvLoader;
        // Auto-initialize silently
        EnvLoader.initialize();
    }
})();
