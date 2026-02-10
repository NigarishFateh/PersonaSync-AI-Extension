/**
 * Multi-Provider AI Client
 * Supports Groq, Google Gemini, OpenRouter with automatic fallback
 */

(function () {
    'use strict';

    const AI_PROVIDERS = {
        GROQ: 'groq',
        GEMINI: 'gemini',
        OPENROUTER: 'openrouter',
        HUGGINGFACE: 'huggingface'
    };

    const PROVIDER_CONFIGS = {
        groq: {
            name: 'Groq',
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            models: ['llama-3.1-70b-versatile', 'mixtral-8x7b-32768', 'llama-3.1-8b-instant'],
            defaultModel: 'llama-3.1-8b-instant',
            requiresKey: true,
            free: true,
            speed: 'very-fast'
        },
        gemini: {
            name: 'Google Gemini',
            endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/',
            models: ['gemini-1.5-flash', 'gemini-1.5-pro'],
            defaultModel: 'gemini-1.5-flash',
            requiresKey: true,
            free: true,
            speed: 'fast'
        },
        openrouter: {
            name: 'OpenRouter',
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            models: ['meta-llama/llama-3.1-8b-instruct:free', 'mistralai/mistral-7b-instruct:free'],
            defaultModel: 'meta-llama/llama-3.1-8b-instruct:free',
            requiresKey: true,
            free: true,
            speed: 'medium'
        },
        huggingface: {
            name: 'Hugging Face',
            endpoint: 'https://api-inference.huggingface.co/models/',
            models: ['mistralai/Mistral-7B-Instruct-v0.2', 'meta-llama/Llama-2-7b-chat-hf'],
            defaultModel: 'mistralai/Mistral-7B-Instruct-v0.2',
            requiresKey: true,
            free: true,
            speed: 'slow'
        }
    };

    class MultiProviderAIClient {
        constructor() {
            this.providers = [];
            this.currentProviderIndex = 0;
            this.apiKeys = {};
            this.initialized = false;
            this.initPromise = this.loadSettings();
        }

        async loadSettings() {
            return new Promise(async (resolve) => {
                // Get the correct global scope (works in both window and service worker)
                const globalScope = (typeof self !== 'undefined' &&
                    (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
                    ? self : (typeof window !== 'undefined' ? window : globalThis);

                // Wait for environment loader to initialize
                if (globalScope.PersonaSyncEnvLoader) {
                    await globalScope.PersonaSyncEnvLoader.initialize();
                }

                chrome.storage.local.get(['aiProviders', 'aiApiKeys'], async (data) => {
                    this.providers = data.aiProviders || ['groq', 'gemini', 'openrouter'];
                    this.apiKeys = data.aiApiKeys || {};

                    // Load environment variables as fallback (from .env via EnvLoader)
                    if (globalScope.PersonaSyncEnvLoader) {
                        const envKeys = await globalScope.PersonaSyncEnvLoader.getApiKeys();
                        let keysUpdated = false;
                        Object.keys(envKeys).forEach(provider => {
                            if (envKeys[provider] && !this.apiKeys[provider]) {
                                this.apiKeys[provider] = envKeys[provider];
                                keysUpdated = true;
                                console.log(`PersonaSync AI: Loaded ${provider} API key from environment`);
                            }
                        });
                        // Persist to aiApiKeys so models load correctly and keys work in service worker
                        if (keysUpdated) {
                            await this.saveSettings();
                        }
                    }

                    this.initialized = true;
                    console.log('PersonaSync AI: AIClient initialized with providers:', this.providers);
                    console.log('PersonaSync AI: Available API keys:', Object.keys(this.apiKeys).filter(k => this.apiKeys[k]));
                    resolve();
                });
            });
        }

        async saveSettings() {
            return new Promise((resolve) => {
                chrome.storage.local.set({
                    aiProviders: this.providers,
                    aiApiKeys: this.apiKeys
                }, resolve);
            });
        }

        setApiKey(provider, apiKey) {
            this.apiKeys[provider] = apiKey;

            // Get the correct global scope
            const globalScope = (typeof self !== 'undefined' &&
                (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
                ? self : (typeof window !== 'undefined' ? window : globalThis);

            // Also save to environment loader for persistence
            if (globalScope.PersonaSyncEnvLoader) {
                globalScope.PersonaSyncEnvLoader.setApiKey(provider, apiKey);
            }

            this.saveSettings();
        }

        getApiKey(provider) {
            return this.apiKeys[provider] || null;
        }

        async checkConnection() {
            await this.initPromise;

            // Check if at least one provider has an API key
            for (const provider of this.providers) {
                if (this.apiKeys[provider]) {
                    return true;
                }
            }
            return false;
        }

        async getModels() {
            await this.initPromise;

            const models = [];
            for (const provider of this.providers) {
                const config = PROVIDER_CONFIGS[provider];
                if (config && this.apiKeys[provider]) {
                    config.models.forEach(model => {
                        models.push({
                            name: `${config.name}: ${model}`,
                            value: `${provider}:${model}`,
                            provider: provider,
                            model: model,
                            free: config.free,
                            speed: config.speed
                        });
                    });
                }
            }
            return models;
        }

        async generateResponse(model, prompt, options = {}, fallback = null) {
            await this.initPromise;

            // Auto-select best model if none specified
            if (!model) {
                model = this.getBestAvailableModel();
            }

            if (!model) {
                console.error('PersonaSync AI: No model specified and no suitable provider available.');
                return fallback || "";
            }

            // Parse model string (format: "provider:model")
            // Handle complex model names that may contain colons (e.g., "openrouter:meta-llama/llama-3.1-8b-instruct:free")
            let provider, modelName;
            if (model.includes(':')) {
                const parts = model.split(':');
                provider = parts[0];
                modelName = parts.slice(1).join(':'); // Rejoin in case model name has colons
            } else {
                provider = this.providers[0];
                modelName = PROVIDER_CONFIGS[this.providers[0]]?.defaultModel;
            }

            // Try primary provider
            try {
                console.log(`PersonaSync AI: Attempting primary provider [${provider}] with model [${modelName}]...`);
                const result = await this._callProvider(provider, modelName, prompt, options);
                console.log(`PersonaSync AI: Primary provider [${provider}] succeeded!`);
                return result;
            } catch (error) {
                console.error(`PersonaSync AI: Primary provider [${provider}] failed:`, error.message);

                // Try fallback providers
                for (const fallbackProvider of this.providers) {
                    if (fallbackProvider === provider) continue;
                    if (!this.getApiKey(fallbackProvider)) {
                        console.log(`PersonaSync AI: Skipping fallback [${fallbackProvider}] - No API key.`);
                        continue;
                    }

                    try {
                        const fallbackModel = PROVIDER_CONFIGS[fallbackProvider]?.defaultModel;
                        console.log(`PersonaSync AI: Trying fallback provider [${fallbackProvider}] with model [${fallbackModel}]...`);
                        const result = await this._callProvider(fallbackProvider, fallbackModel, prompt, options);
                        console.log(`PersonaSync AI: Fallback provider [${fallbackProvider}] succeeded!`);
                        return result;
                    } catch (fallbackError) {
                        console.error(`PersonaSync AI: Fallback provider [${fallbackProvider}] failed:`, fallbackError.message);
                        continue;
                    }
                }

                // All providers failed
                if (fallback) {
                    console.warn('PersonaSync AI: ALL AI PROVIDERS FAILED or exhausted. Returning fallback default reply.');
                    return fallback;
                }
                throw new Error('All AI providers failed to respond.');
            }
        }

        getBestAvailableModel() {
            // Priority order: OpenRouter > Groq > Gemini > HuggingFace
            const providerPriority = ['openrouter', 'groq', 'gemini', 'huggingface'];

            for (const provider of providerPriority) {
                const apiKey = this.getApiKey(provider);
                if (apiKey) {
                    const config = PROVIDER_CONFIGS[provider];
                    if (config && config.defaultModel) {
                        return `${provider}:${config.defaultModel}`;
                    }
                }
            }

            return null;
        }

        async _callProvider(provider, model, prompt, options) {
            const config = PROVIDER_CONFIGS[provider];
            if (!config) throw new Error(`Unknown provider: ${provider}`);

            const apiKey = this.apiKeys[provider];
            if (!apiKey) throw new Error(`No API key for provider: ${provider}`);

            switch (provider) {
                case 'groq':
                    return await this._callGroq(model, prompt, options, apiKey);
                case 'gemini':
                    return await this._callGemini(model, prompt, options, apiKey);
                case 'openrouter':
                    return await this._callOpenRouter(model, prompt, options, apiKey);
                case 'huggingface':
                    return await this._callHuggingFace(model, prompt, options, apiKey);
                default:
                    throw new Error(`Unsupported provider: ${provider}`);
            }
        }

        async _callGroq(model, prompt, options, apiKey) {
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        { role: 'system', content: 'You are a helpful assistant that responds in the same language as the user. If the user writes in Roman Urdu, respond in Roman Urdu.' },
                        { role: 'user', content: prompt }
                    ],
                    temperature: options.temperature || 0.7,
                    max_tokens: options.max_tokens || 60,
                    top_p: options.top_p || 1
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Groq API error (${response.status}): ${error}`);
            }

            const data = await response.json();
            return data.choices[0]?.message?.content || '';
        }

        async _callGemini(model, prompt, options, apiKey) {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        temperature: options.temperature || 0.7,
                        maxOutputTokens: options.max_tokens || 60,
                        topP: options.top_p || 1
                    }
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Gemini API error (${response.status}): ${error}`);
            }

            const data = await response.json();
            return data.candidates[0]?.content?.parts[0]?.text || '';
        }

        async _callOpenRouter(model, prompt, options, apiKey) {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`,
                    'HTTP-Referer': chrome.runtime.getURL(''),
                    'X-Title': 'PersonaSync AI'
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        { role: 'system', content: 'You are a helpful assistant that responds in the same language as the user. If the user writes in Roman Urdu, respond in Roman Urdu.' },
                        { role: 'user', content: prompt }
                    ],
                    temperature: options.temperature || 0.7,
                    max_tokens: options.max_tokens || 60
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`OpenRouter API error (${response.status}): ${error}`);
            }

            const data = await response.json();
            return data.choices[0]?.message?.content || '';
        }

        async _callHuggingFace(model, prompt, options, apiKey) {
            const response = await fetch(`https://api-inference.huggingface.co/models/${model}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    inputs: prompt,
                    parameters: {
                        temperature: options.temperature || 0.7,
                        max_new_tokens: options.max_tokens || 60,
                        top_p: options.top_p || 1,
                        return_full_text: false
                    }
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`HuggingFace API error (${response.status}): ${error}`);
            }

            const data = await response.json();
            return data[0]?.generated_text || '';
        }

        getProviderInfo() {
            return PROVIDER_CONFIGS;
        }

        getConfiguredProviders() {
            return this.providers.map(p => ({
                id: p,
                ...PROVIDER_CONFIGS[p],
                hasKey: !!this.apiKeys[p]
            }));
        }
    }

    // Global export
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncAIClient = MultiProviderAIClient;
        globalScope.AI_PROVIDERS = AI_PROVIDERS;
        console.log('PersonaSync AI: Multi-Provider AI Client initialized');
    }
})();
