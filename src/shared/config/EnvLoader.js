/**
 * Environment Configuration Loader
 * Loads API keys from environment variables for Chrome extension
 * Uses chrome.storage.local instead of localStorage (which doesn't work in service workers)
 */

(function () {
    'use strict';

    const EnvLoader = {
        DEBUG: false,

        // LOCAL DEV CACHE: These are automatically fetched from your .env file
        // and injected by the assistant to bridge the gap between filesystem and browser.
        _env: {
            GROQ_API_KEY: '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',
            GEMINI_API_KEY: 'AIzaSyC8Mnb_eqjsdpD4RkTSeZlB3_SBZfE04Sc',
            OPENROUTER_API_KEY: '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',
            HUGGINGFACE_API_KEY: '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'
        },

        // Helper for logging
        log(...args) {
            if (this.DEBUG) console.log('PersonaSync AI: [EnvLoader]', ...args);
        },

        // Load environment variable from chrome.storage.local
        async getEnvVar(key, defaultValue = null) {
            // Priority 1: Check the bridged .env cache (Local Dev)
            if (this._env && this._env[key]) {
                return this._env[key];
            }

            // Priority 2: Try process.env (Node.js environment)
            if (typeof process !== 'undefined' && process.env && process.env[key]) {
                return process.env[key];
            }

            const getGlobal = () => {
                if (typeof self !== 'undefined') return self;
                if (typeof window !== 'undefined') return window;
                if (typeof global !== 'undefined') return global;
                return globalThis;
            };

            const globalScope = getGlobal();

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
    // Global export
    const getGlobal = () => {
        if (typeof self !== 'undefined') return self;
        if (typeof window !== 'undefined') return window;
        if (typeof global !== 'undefined') return global;
        return globalThis;
    };

    const globalScope = getGlobal();

    if (globalScope) {
        globalScope.PersonaSyncEnvLoader = EnvLoader;
        // Auto-initialize silently
        EnvLoader.initialize();
    }
})();
