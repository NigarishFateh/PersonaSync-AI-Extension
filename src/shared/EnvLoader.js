/**
 * Environment Configuration Loader
 * Loads API keys from environment variables for development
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
        }
    };

    // Global export
    const globalScope = (typeof self !== 'undefined' && 
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncEnvLoader = EnvLoader;
        console.log('PersonaSync AI: Environment Loader initialized');
    }
})();
