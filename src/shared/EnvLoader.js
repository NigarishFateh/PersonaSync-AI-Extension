/**
 * Environment Configuration Loader
 * Loads API keys from environment variables for Chrome extension
 */

(function () {
    'use strict';

    const EnvLoader = {
        // Load environment variables from multiple sources
        getEnvVar(key, defaultValue = null) {
            // Try process.env (Node.js environment)
            if (typeof process !== 'undefined' && process.env[key]) {
                return process.env[key];
            }

            // Try global window.env (for browser simulation)
            if (typeof window !== 'undefined' && window.env && window.env[key]) {
                return window.env[key];
            }

            // Try localStorage (for browser extension)
            if (typeof localStorage !== 'undefined') {
                const value = localStorage.getItem(`PERSONASYNC_${key}`);
                if (value) return value;
            }

            return defaultValue;
        },

        // Get all API keys
        getApiKeys() {
            return {
                groq: this.getEnvVar('GROQ_API_KEY'),
                gemini: this.getEnvVar('GEMINI_API_KEY'),
                openrouter: this.getEnvVar('OPENROUTER_API_KEY'),
                huggingface: this.getEnvVar('HUGGINGFACE_API_KEY')
            };
        },

        // Set API key to localStorage (for runtime configuration)
        setApiKey(provider, key) {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(`PERSONASYNC_${provider.toUpperCase()}_API_KEY`, key);
            }
        },

        // Remove API key from localStorage
        removeApiKey(provider) {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem(`PERSONASYNC_${provider.toUpperCase()}_API_KEY`);
            }
        },

        // Load from .env file content (for development)
        loadFromEnvContent(envContent) {
            if (!envContent) return;

            const lines = envContent.split('\n');
            lines.forEach(line => {
                // Skip comments and empty lines
                if (line.startsWith('#') || !line.trim()) return;

                // Parse KEY=VALUE format
                const match = line.match(/^([^=]+)=(.*)$/);
                if (match) {
                    const [, key, value] = match;
                    // Remove quotes if present
                    const cleanValue = value.replace(/^["']|["']$/g, '').trim();

                    // Skip empty values
                    if (!cleanValue) return;

                    // Extract provider name from key (e.g., "GROQ_API_KEY" -> "GROQ")
                    const providerMatch = key.trim().match(/^(\w+)_API_KEY$/);
                    if (providerMatch) {
                        const provider = providerMatch[1].toLowerCase();
                        this.setApiKey(provider, cleanValue);
                        console.log(`PersonaSync AI: Loaded ${provider} API key from .env`);
                    }
                }
            });
        },

        // Initialize by loading from .env file
        async initialize() {
            try {
                console.log('PersonaSync AI: Attempting to load .env file...');
                // Try to fetch .env file from extension directory
                const response = await fetch(chrome.runtime.getURL('.env'));
                console.log('PersonaSync AI: .env fetch response:', response.status);
                if (response.ok) {
                    const envContent = await response.text();
                    console.log('PersonaSync AI: .env content loaded, length:', envContent.length);
                    this.loadFromEnvContent(envContent);
                } else {
                    console.warn('PersonaSync AI: .env file not found, using localStorage only');
                }
            } catch (error) {
                console.warn('PersonaSync AI: Could not load .env file:', error);
            }

            // Log final API keys
            const keys = this.getApiKeys();
            console.log('PersonaSync AI: Final API keys:', Object.keys(keys).filter(k => keys[k]));
        }
    };

    // Global export
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncEnvLoader = EnvLoader;
        console.log('PersonaSync AI: Environment Loader initialized');

        // Auto-initialize
        EnvLoader.initialize();
    }
})();
