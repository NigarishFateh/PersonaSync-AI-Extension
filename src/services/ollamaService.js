const OLLAMA_BASE_URL = 'http://localhost:11434';

export const OllamaService = {
    async checkConnection() {
        try {
            const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
            return response.ok;
        } catch (error) {
            console.error('Ollama connection check failed:', error);
            return false;
        }
    },

    async getModels() {
        try {
            const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
            if (!response.ok) throw new Error('Failed to fetch models');
            const data = await response.json();
            return data.models || [];
        } catch (error) {
            console.error('Failed to get models:', error);
            return [];
        }
    },

    async generateResponse(model, prompt, options = {}, fallback = null) {
        try {
            const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    model: model,
                    prompt: prompt,
                    stream: false,
                    options: {
                        temperature: options.temperature || 0.7,
                        num_predict: 60, // Hard limit on tokens generated
                        ...options
                    }
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`Ollama API Error (${response.status}):`, errorText);
                throw new Error(`Generation failed: ${response.status} ${errorText}`);
            }
            const data = await response.json();
            return data.response;
        } catch (error) {
            console.error('Ollama generation failed:', error);
            if (fallback) {
                console.warn('Returning fallback response due to error.');
                return fallback;
            }
            throw error;
        }
    }
};
