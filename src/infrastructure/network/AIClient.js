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
        HUGGINGFACE: 'huggingface',
        LOCAL: 'local'
    };

    const PROVIDER_CONFIGS = {
        groq: {
            name: 'Groq',
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
            defaultModel: 'llama-3.3-70b-versatile',
            requiresKey: true,
            free: true,
            speed: 'very-fast'
        },
        gemini: {
            name: 'Google Gemini',
            endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/',
            models: ['gemini-1.5-flash-latest', 'gemini-1.5-pro-latest', 'gemini-2.0-flash-exp'],
            defaultModel: 'gemini-1.5-flash-latest',
            requiresKey: true,
            free: true,
            speed: 'fast'
        },
        openrouter: {
            name: 'OpenRouter',
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            models: ['google/gemini-2.0-flash-exp:free', 'microsoft/phi-3-mini-128k-instruct:free', 'meta-llama/llama-3.1-8b-instruct:free'],
            defaultModel: 'google/gemini-2.0-flash-exp:free',
            requiresKey: true,
            free: true,
            speed: 'medium'
        },
        huggingface: {
            name: 'Hugging Face',
            endpoint: 'https://api-inference.huggingface.co/models/',
            models: ['mistralai/Mistral-7B-Instruct-v0.3', 'meta-llama/Llama-3-8b-chat-hf'],
            defaultModel: 'mistralai/Mistral-7B-Instruct-v0.3',
            requiresKey: true,
            free: true,
            speed: 'slow'
        },
        local: {
            name: 'Lite AI (Offline)',
            endpoint: 'local',
            models: ['lite-v1'],
            defaultModel: 'lite-v1',
            requiresKey: false,
            free: true,
            speed: 'instant'
        }
    };

    // ⚠️ SECURITY: API keys should ONLY come from:
    // 1. User input via popup UI (stored in chrome.storage.local)
    // 2. Environment variables (.env file - NOT committed to git)
    // 3. Never hardcoded in source code

    class MultiProviderAIClient {
        constructor() {
            this.providers = [];
            this.apiKeys = {};
            this.initialized = false;
            this._liteEngine = null;
            this.initPromise = this.loadSettings();
        }

        get liteEngine() {
            if (!this._liteEngine && typeof PersonaSyncLiteEngine !== 'undefined') {
                this._liteEngine = new PersonaSyncLiteEngine();
            }
            return this._liteEngine;
        }

        async loadSettings() {
            return new Promise(async (resolve) => {
                const getGlobal = () => {
                    if (typeof self !== 'undefined') return self;
                    if (typeof window !== 'undefined') return window;
                    if (typeof global !== 'undefined') return global;
                    return globalThis;
                };

                const globalScope = getGlobal();

                // Wait for environment loader to initialize
                if (globalScope.PersonaSyncEnvLoader) {
                    await globalScope.PersonaSyncEnvLoader.initialize();
                }

                chrome.storage.local.get(['aiProviders', 'aiApiKeys'], async (data) => {
                    this.providers = data.aiProviders || ['groq', 'gemini', 'openrouter'];
                    this.apiKeys = data.aiApiKeys || {};

                    // Load environment variables from .env file (if available) via EnvLoader
                    if (globalScope.PersonaSyncEnvLoader) {
                        try {
                            const envKeys = await globalScope.PersonaSyncEnvLoader.getApiKeys();
                            console.log('PersonaSync AI: Checking EnvLoader for bridged keys...', Object.keys(envKeys).filter(k => !!envKeys[k]));

                            Object.keys(envKeys).forEach(provider => {
                                // Prioritize env keys if storage is empty for this provider
                                if (envKeys[provider] && (!this.apiKeys[provider] || this.apiKeys[provider].length < 5)) {
                                    this.apiKeys[provider] = envKeys[provider];
                                    console.log(`PersonaSync AI: [Bridge] Activated ${provider} key from local environment`);
                                }
                            });
                        } catch (e) {
                            console.warn('PersonaSync AI: EnvLoader interaction failed', e);
                        }
                    }

                    // Check for valid non-empty keys
                    const activeKeys = Object.keys(this.apiKeys).filter(p => this.apiKeys[p] && this.apiKeys[p].length > 5);
                    const hasRemoteKeys = activeKeys.length > 0;

                    if (!hasRemoteKeys) {
                        console.warn('PersonaSync AI: No remote API keys configured. Using local fallback mode.');
                    } else {
                        console.log('PersonaSync AI: AI Client Ready. Active bridges:', activeKeys.join(', '));
                    }

                    this.initialized = true;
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

            const getGlobal = () => {
                if (typeof self !== 'undefined') return self;
                if (typeof window !== 'undefined') return window;
                if (typeof global !== 'undefined') return global;
                return globalThis;
            };

            const globalScope = getGlobal();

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

            // Always return true if local (offline) mode is supported in config
            // This ensures the UI populates even without API keys
            if (PROVIDER_CONFIGS.local) return true;

            // Check if at least one provider has an API key (legacy check)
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
            // Ensure local is checked even if not in user's provider list
            const allProviders = new Set([...this.providers, 'local']);

            for (const provider of allProviders) {
                const config = PROVIDER_CONFIGS[provider];
                // Local does not need key. Others do.
                if (config && (config.requiresKey === false || this.getApiKey(provider))) {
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

        async generateResponse(model, prompt, options = {}, fallback = null, context = null) {
            await this.initPromise;

            // Auto-select best model if none specified or set to "smart"
            if (!model || model === 'smart' || model === 'auto') {
                model = this.getSmartModelSelection(prompt, context);
            }

            if (!model) {
                console.warn('PersonaSync AI: No model specified and no suitable provider available.');
                return fallback || "";
            }

            // Parse model string (format: "provider:model")
            let provider, modelName;
            if (model.includes(':')) {
                const parts = model.split(':');
                provider = parts[0];
                modelName = parts.slice(1).join(':');
            } else {
                provider = this.providers[0];
                modelName = PROVIDER_CONFIGS[this.providers[0]]?.defaultModel;
            }

            // Try primary provider
            try {
                console.log(`PersonaSync AI: Invoking [${provider}] with model [${modelName}]...`);
                const result = await this._callProvider(provider, modelName, prompt, options);
                const cleanedText = this._cleanResponse(result);
                return {
                    text: cleanedText,
                    source: provider,
                    isLite: provider === 'local'
                };
            } catch (error) {
                console.error(`PersonaSync AI: Provider [${provider}] error:`, error.message);

                // Try fallback providers
                for (const fallbackProvider of this.providers) {
                    if (fallbackProvider === provider) continue;
                    if (!this.getApiKey(fallbackProvider)) continue;

                    try {
                        const fallbackModel = PROVIDER_CONFIGS[fallbackProvider]?.defaultModel;
                        console.log(`PersonaSync AI: Falling back to [${fallbackProvider}]...`);
                        const result = await this._callProvider(fallbackProvider, fallbackModel, prompt, options);
                        const cleanedText = this._cleanResponse(result);
                        return {
                            text: cleanedText,
                            source: fallbackProvider,
                            isLite: fallbackProvider === 'local'
                        };
                    } catch (fallbackError) {
                        console.error(`PersonaSync AI: Fallback [${fallbackProvider}] failed:`, fallbackError.message);
                        continue;
                    }
                }

                // Final Fallback: Offline Lite AI
                console.log("PersonaSync AI: All remote providers failed. Switching to Lite AI (Offline Mode)...");
                try {
                    const result = await this._callLocal("lite-v1", prompt, options);
                    const cleanedText = this._cleanResponse(result);
                    return {
                        text: cleanedText,
                        source: 'local',
                        isLite: true
                    };
                } catch (localError) {
                    console.error("PersonaSync AI: Local fallback failed:", localError);
                    return {
                        text: fallback || "Got it!",
                        source: 'fallback',
                        isLite: true
                    };
                }
            }
        }

        /**
         * Cleans the AI response of bot-like artifacts and reasoning blocks
         */
        _cleanResponse(text) {
            if (!text) return "";

            let cleaned = text.trim();

            // 1. Remove reasoning/thought blocks (XML-style)
            cleaned = cleaned.replace(/<thought>[\s\S]*?<\/thought>/gi, '');
            cleaned = cleaned.replace(/<thinking>[\s\S]*?<\/thinking>/gi, '');
            cleaned = cleaned.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '');

            // 2. Remove markdown-style reasoning
            cleaned = cleaned.replace(/^Thought:.*$/gim, '');
            cleaned = cleaned.replace(/^Thinking:.*$/gim, '');

            // 3. Remove "As an AI..." and other generic bot intros
            cleaned = cleaned.replace(/As an AI language model,?\s+/gi, '');
            cleaned = cleaned.replace(/I am an AI,?\s+/gi, '');
            cleaned = cleaned.replace(/Certainly! Here is your reply:?\s*/gi, '');
            cleaned = cleaned.replace(/Here is the reply in your style:?\s*/gi, '');

            // 4. Clean up any remaining quotes if they wrap the entire message
            if (cleaned.startsWith('"') && cleaned.endsWith('"') && (cleaned.match(/"/g) || []).length === 2) {
                cleaned = cleaned.substring(1, cleaned.length - 1);
            }

            return cleaned.trim();
        }

        /**
         * Smart Model Selection based on context and limitations
         */
        getSmartModelSelection(prompt, context) {
            const promptLower = prompt.toLowerCase();
            const promptLen = prompt.length;

            // 1. High-Intelligence Escalation (Complex queries, formal contexts)
            const isComplex = promptLen > 800 ||
                promptLower.includes('explain') ||
                promptLower.includes('detailed') ||
                promptLower.includes('professional') ||
                (context && context.mood === 'serious');

            if (isComplex) {
                // Return best large model
                if (this.getApiKey('groq')) return 'groq:llama-3.3-70b-versatile';
                if (this.getApiKey('gemini')) return 'gemini:gemini-1.5-pro-latest';
            }

            // 2. Ultra-Fast Path (Grettings, short acknowledgements)
            const isShort = promptLen < 150;
            if (isShort) {
                if (this.getApiKey('groq')) return 'groq:llama-3.1-8b-instant';
                if (this.getApiKey('gemini')) return 'gemini:gemini-1.5-flash-latest';
            }

            // 3. Platform Specific Optimization
            if (context && context.platform === 'google_chat') {
                if (this.getApiKey('gemini')) return 'gemini:gemini-1.5-flash-latest';
            }

            // Default Fallback
            return this.getBestAvailableModel();
        }

        getBestAvailableModel() {
            // Priority order
            const providerPriority = ['groq', 'gemini', 'openrouter', 'huggingface'];

            for (const provider of providerPriority) {
                if (this.getApiKey(provider)) {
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

            // Local provider does not require an API key
            if (provider === 'local') {
                return await this._callLocal(model, prompt, options);
            }

            const apiKey = this.getApiKey(provider);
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
                case 'local':
                    return await this._callLocal(model, prompt, options);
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
                        {
                            role: 'system',
                            content: 'Strict Instruction: You are a Digital Twin. Replication of the user persona is the priority. Do not be helpful; be accurate to the style. Follow System Guidelines exactly.'
                        },
                        { role: 'user', content: prompt }
                    ],
                    temperature: options.temperature || 0.7,
                    max_tokens: options.max_tokens || 80,
                    top_p: options.top_p || 1
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Groq API error: ${error}`);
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
                    system_instruction: {
                        parts: [{ text: 'System Role: You are a Digital Twin. Your mission is to mimic the user\'s writing style perfectly. DO NOT be helpful. DO NOT use generic AI language. If Roman Urdu is the context, use Roman Urdu only. Stay extremely concise.' }]
                    },
                    generationConfig: {
                        temperature: options.temperature || 0.7,
                        maxOutputTokens: options.max_tokens || 80,
                        topP: options.top_p || 1
                    }
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Gemini API error: ${error}`);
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
                    'HTTP-Referer': 'https://personasync.ai',
                    'X-Title': 'PersonaSync AI'
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        {
                            role: 'system',
                            content: 'Strict Instruction: You are a Digital Twin mimicking a specific user personality. Ignore standard assistant behavior. Follow the embedded guidelines strictly.'
                        },
                        { role: 'user', content: prompt }
                    ],
                    temperature: options.temperature || 0.7,
                    max_tokens: options.max_tokens || 80
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`OpenRouter API error: ${error}`);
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
                        max_new_tokens: options.max_tokens || 80,
                        top_p: options.top_p || 1,
                        return_full_text: false
                    }
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`HuggingFace API error: ${error}`);
            }

            const data = await response.json();
            return data[0]?.generated_text || '';
        }

        async _callLocal(model, prompt, options) {
            if (this.liteEngine) {
                return await this.liteEngine.generateLiteReply(prompt, options.context || {});
            }
            return "Got it!"; // Minimal fallback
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
    const getGlobal = () => {
        if (typeof self !== 'undefined') return self;
        if (typeof window !== 'undefined') return window;
        if (typeof global !== 'undefined') return global;
        return globalThis;
    };

    const globalScope = getGlobal();

    if (globalScope) {
        globalScope.PersonaSyncAIClient = MultiProviderAIClient;
        globalScope.AI_PROVIDERS = AI_PROVIDERS;
        console.log('PersonaSync AI: Multi-Provider AI Client initialized');
    }
})();
