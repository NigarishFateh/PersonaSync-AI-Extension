/**
 * Environment Configuration Loader
 * Loads API keys from environment variables for Chrome extension
 * Uses chrome.storage.local instead of localStorage (which doesn't work in service workers)
 */

(function () {
    'use strict';

    const EnvLoader = {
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
                    console.log(`PersonaSync AI: Saved ${provider} API key to storage`);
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

        // Load from .env file content (for development)
        // Load from .env file content (for development)
        async loadFromEnvContent(envContent) {
            if (!envContent) {
                console.warn('PersonaSync AI: No .env content to load');
                return;
            }

            console.log('PersonaSync AI: Raw .env content snippet:', envContent.substring(0, 100).replace(/\n/g, '\\n') + '...');

            const envData = {};
            const lines = envContent.split(/\r?\n/);
            console.log(`PersonaSync AI: Splitting .env into ${lines.length} lines`);

            lines.forEach((line, index) => {
                const trimmedLine = line.trim();
                // Skip comments and empty lines
                if (trimmedLine.startsWith('#') || !trimmedLine) return;

                // Parse KEY=VALUE format
                const match = trimmedLine.match(/^([^=]+)=(.*)$/);
                if (match) {
                    const key = match[1].trim();
                    const value = match[2].trim().replace(/^["']|["']$/g, '');

                    console.log(`PersonaSync AI: Line ${index + 1} - Found candidate key: "${key}"`);

                    // Extract provider name from key (e.g., "GROQ_API_KEY" -> "GROQ")
                    const providerMatch = key.match(/^(\w+)_API_KEY$/);
                    if (providerMatch) {
                        const provider = providerMatch[1].toLowerCase();
                        const storageKey = `PERSONASYNC_${provider.toUpperCase()}_API_KEY`;
                        envData[storageKey] = value;
                        console.log(`PersonaSync AI: Successfully parsed [${provider}] key. Storage key will be: ${storageKey}`);
                    } else {
                        console.log(`PersonaSync AI: Line ${index + 1} - Key "${key}" does not match PROVIDER_API_KEY pattern`);
                    }
                } else {
                    console.log(`PersonaSync AI: Line ${index + 1} - Line "${trimmedLine}" does not match KEY=VALUE format`);
                }
            });

            const keyCount = Object.keys(envData).length;
            if (keyCount > 0) {
                console.log(`PersonaSync AI: Preparing to save ${keyCount} keys to chrome.storage.local:`, Object.keys(envData));
                return new Promise((resolve) => {
                    chrome.storage.local.set(envData, () => {
                        if (chrome.runtime.lastError) {
                            console.error('PersonaSync AI: Error saving keys to storage:', chrome.runtime.lastError.message);
                        } else {
                            console.log('PersonaSync AI: Successfully saved keys to chrome.storage.local');
                        }
                        resolve();
                    });
                });
            } else {
                console.warn('PersonaSync AI: No valid API keys found in the provided .env content');
            }
        },

        // Initialize by loading from .env file
        async initialize() {
            if (this._initializing) {
                console.log('PersonaSync AI: EnvLoader is already initializing, waiting for existing promise...');
                return this._initializing;
            }

            this._initializing = (async () => {
                try {
                    console.log('PersonaSync AI: [Initialize] Starting sequence...');
                    const envUrl = chrome.runtime.getURL('.env');
                    console.log('PersonaSync AI: [Initialize] Fetching from:', envUrl);

                    const response = await fetch(envUrl);
                    console.log('PersonaSync AI: [Initialize] Fetch result status:', response.status, response.statusText);

                    if (response.ok) {
                        const envContent = await response.text();
                        console.log(`PersonaSync AI: [Initialize] Fetched content length: ${envContent.length} bytes`);
                        await this.loadFromEnvContent(envContent);
                    } else {
                        console.warn(`PersonaSync AI: [Initialize] Failed to fetch .env (status: ${response.status})`);
                    }
                } catch (error) {
                    console.error('PersonaSync AI: [Initialize] Fatal error during initialization:', error);
                }

                // Final verification
                const keys = await this.getApiKeys();
                const providersFound = Object.keys(keys).filter(p => !!keys[p]);
                console.log('PersonaSync AI: [Initialize] Final verification - found keys for:', providersFound);

                if (providersFound.length === 0) {
                    console.error('PersonaSync AI: [Initialize] CRITICAL - No API keys were loaded even after initialization sequence!');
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
        console.log('PersonaSync AI: Environment Loader defined');

        // Auto-initialize
        EnvLoader.initialize().catch(err => {
            console.error('PersonaSync AI: Failed to auto-initialize EnvLoader:', err);
        });
    }
})();
