/**
 * Reply Generation Service
 * Generates AI replies and handles approval workflow
 */

class ReplyGenerationService {
    constructor() {
        this.approvalMode = 'auto-send';
        this.loadSettings();
    }

    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(['approvalMode'], (data) => {
                this.approvalMode = data.approvalMode || 'auto-send';
                resolve();
            });
        });
    }

    /**
     * Generate a reply for an incoming message
     * @param {Object} data - { platform, conversationId, incomingMessage, sender, selectedModel }
     * @returns {Promise} Resolves with { success, suggestion, requiresApproval }
     */
    async generateReply(data) {
        try {
            const { platform, conversationId, incomingMessage, sender, selectedModel } = data;

            // Ensure approval mode is up to date
            await this.loadSettings();

            // Get conversation context
            const contextData = await this.getContextData(platform, conversationId);

            // Get personality profile
            const profileKey = `profile_${platform}_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            // Build prompt
            const prompt = this.buildPrompt({
                profile: profile,
                context: contextData.contextSummary || `Responding to ${sender}`,
                platformTone: this.getPlatformTone(platform),
                inputMessage: incomingMessage
            });

            // Generate suggestion using Ollama API directly
            const suggestion = await this.generateFromOllama(
                selectedModel,
                prompt,
                "I appreciate your message. Let me think about that."
            );

            // Determine if approval is needed
            const requiresApproval = this.approvalMode === 'manual';

            return {
                success: true,
                suggestion: suggestion.trim(),
                requiresApproval,
                platform,
                conversationId,
                sender
            };
        } catch (error) {
            console.error('Reply generation failed:', error);
            return {
                success: false,
                error: error.message,
                requiresApproval: false
            };
        }
    }

    /**
     * Build prompt with system guidelines
     */
    buildPrompt(params) {
        const {
            profile,
            context = "No previous context",
            platformTone = "casual",
            inputMessage
        } = params;

        let styleInstructions = [];
        if (profile && profile.linguisticFeatures) {
            const { avgLength, avgWords } = profile.usageStats || {};
            const { emojiFrequency, formalityScore, slangRate } = profile.linguisticFeatures;

            if (avgWords < 10) styleInstructions.push("Keep responses very short (under 5 words).");
            else if (avgWords > 20) styleInstructions.push("Responses can be thorough but concise.");

            if (emojiFrequency > 0.5) styleInstructions.push("Use emojis frequently.");
            else if (emojiFrequency < 0.1) styleInstructions.push("Avoid using emojis.");

            if (formalityScore > 0.7) styleInstructions.push("Use formal language and proper punctuation.");
            else if (formalityScore < 0.3) styleInstructions.push("Use casual language, slang, and relaxed punctuation (e.g. lowercase).");

            if (profile.emotionalTone) styleInstructions.push(`Maintain a ${profile.emotionalTone.toLowerCase()} tone.`);
        }

        return `
System Guidelines:
1. ROLE: You are the user. Reply as if you are them.
2. LIMITS: Keep reply under 2 sentences (max 40 words).
3. SAFETY: Avoid sensitive topics (politics, religion, hate terms). Reply neutrally if provoked.
4. NO REPETITION: Do not repeat the user's message.
5. FORMAT: Just the reply text. No meta-talk.
6. STYLE: ${styleInstructions.join(" ")}

Context: ${context}
Platform: ${platformTone}

User Message: "${inputMessage}"
Your Reply:`.trim();
    }

    /**
     * Generate response from Ollama API
     */
    async generateFromOllama(model, prompt, fallback) {
        try {
            const response = await fetch('http://localhost:11434/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: model || 'mistral',
                    prompt: prompt,
                    stream: false,
                    temperature: 0.7
                })
            });

            if (!response.ok) throw new Error(`API error: ${response.status}`);
            const data = await response.json();
            return data.response || fallback || "";
        } catch (error) {
            console.error('Ollama generation error:', error);
            return fallback || "";
        }
    }

    /**
     * Get context data for personality and conversation
     */
    async getContextData(platform, conversationId) {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage(
                {
                    type: 'GET_CONTEXT',
                    platform,
                    conversationId,
                    limit: 50,
                    includeEmotions: true
                },
                (response) => {
                    if (response && response.success) {
                        const { messages, tone } = response.data;
                        const contextSummary = this.summarizeContext(messages, tone);
                        resolve({
                            messages,
                            tone,
                            contextSummary
                        });
                    } else {
                        resolve({
                            messages: [],
                            tone: null,
                            contextSummary: 'No previous context'
                        });
                    }
                }
            );
        });
    }

    /**
     * Summarize conversation context for prompt
     */
    summarizeContext(messages, tone) {
        if (!messages || messages.length === 0) {
            return 'This is the start of the conversation';
        }

        const recentMessages = messages.slice(-3);
        const context = recentMessages
            .map(m => `${m.sender || 'User'}: ${m.message || ''}`)
            .join('\n');

        const toneInfo = tone ? `Conversation tone: ${tone}` : '';
        return `Recent messages:\n${context}\n${toneInfo}`;
    }

    /**
     * Get platform-specific tone for prompt
     */
    getPlatformTone(platform) {
        const tones = {
            whatsapp: 'casual and friendly',
            discord: 'informal and conversational',
            instagram: 'social and engaging',
            google_chat: 'professional but friendly'
        };
        return tones[platform] || 'casual';
    }

    /**
     * Handle approved message (ready to send)
     */
    async handleApprovedMessage(data) {
        const { platform, conversationId, message, sender } = data;

        return new Promise((resolve) => {
            // Send back to content script to insert message
            chrome.tabs.query({ url: this.getPlatformUrl(platform) }, (tabs) => {
                if (tabs.length > 0) {
                    chrome.tabs.sendMessage(
                        tabs[0].id,
                        {
                            type: 'SEND_MESSAGE',
                            data: {
                                platform,
                                conversationId,
                                message
                            }
                        },
                        (response) => {
                            if (response && response.success) {
                                resolve({ success: true });
                            } else {
                                resolve({ success: false, error: 'Failed to send message' });
                            }
                        }
                    );
                } else {
                    resolve({ success: false, error: 'Platform tab not found' });
                }
            });
        });
    }

    /**
     * Get platform URL pattern
     */
    getPlatformUrl(platform) {
        const urls = {
            whatsapp: '*://web.whatsapp.com/*',
            discord: '*://discord.com/*',
            instagram: '*://www.instagram.com/*',
            google_chat: '*://chat.google.com/*'
        };
        return urls[platform] || '*://localhost/*';
    }

    /**
     * Set approval mode
     */
    setApprovalMode(mode) {
        this.approvalMode = mode;
    }
}

// Class is valid in global scope for Service Worker
