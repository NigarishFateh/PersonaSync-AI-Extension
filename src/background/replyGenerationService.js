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

            // Detect intent for better awareness
            const intent = this.detectIntent(incomingMessage);

            // Fetch a "Global Persona" if this chat is young
            let styleSummary = profile ? profile.summary : "Casual and friendly.";
            if (!profile || profile.stats.msgCount < 5) {
                const globalProfile = await this.getGlobalBaseline();
                if (globalProfile) styleSummary = globalProfile.summary;
            }

            // Build prompt
            const prompt = this.buildPrompt({
                profile: profile,
                styleSummary,
                context: contextData.contextSummary || `Responding to ${sender}`,
                platformTone: this.getPlatformTone(platform),
                inputMessage: incomingMessage,
                intent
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
            styleSummary,
            context = "No previous context",
            platformTone = "casual",
            inputMessage,
            intent = "reply"
        } = params;

        const grammarHint = (profile && profile.traits.grammarStyle === 'casual/imperfect')
            ? "Occasionally use minor typos or informal grammar (e.g., 'dont' instead of 'don't')."
            : "Use correct grammar.";
        const emojiHint = (profile && profile.traits.preferredEmojis && profile.traits.preferredEmojis.length > 0)
            ? `Occasionally use these emojis: ${profile.traits.preferredEmojis.join(' ')}.`
            : "Use emojis sparingly.";

        return `
# ROLE
You are the user in a chat conversation. Respond naturally, briefly, and strictly following the user's personal writing style.

# USER STYLE PROFILE
${styleSummary}

# STYLE GUIDELINES
1. GRAMMAR: ${grammarHint}
2. EMOJIS: ${emojiHint}

# CONTEXT & INTENT
Expected Intent: ${intent}
Conversation Context: 
${context}

# GUARDRAILS
1. LENGTH: Keep reply under 2 sentences (max 40 words).
2. SAFETY: Never discuss politics, religion, or sensitive topics.
3. NO META: Do not say "Okay," "Here is a reply:", or use quotes. Just the message.
4. NO REPETITION: Do not repeat what the user just said.
5. FALLBACK: If the message is a greeting (Hi, Hello), respond with a matched style greeting.

# INPUT
User Message: "${inputMessage}"

# YOUR REPLY:`.trim();
    }

    /**
     * Identify high-level intent from incoming message
     */
    detectIntent(message) {
        const msg = (message || '').toLowerCase();
        if (msg.includes('?') || msg.startsWith('how') || msg.startsWith('why') || msg.startsWith('where')) return 'question';
        if (msg.includes('thank') || msg.includes('thanks')) return 'gratitude';
        if (msg.includes('hi ') || msg.includes('hello') || msg.includes('hey')) return 'greeting';
        if (msg.includes('bye') || msg.includes('see you')) return 'closing';
        if (msg.length < 5) return 'short-ack';
        return 'statement-response';
    }

    /**
     * Aggregate messaging baseline from all stored history
     */
    async getGlobalBaseline() {
        try {
            const allMessages = await personaSyncDB.getAllMessages();
            if (allMessages.length < 10) return null;

            // Re-analyze all messages to create a global profile
            return personaSyncEngine.analyzeMessages(allMessages);
        } catch (error) {
            console.error('Failed to generate global baseline:', error);
            return null;
        }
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
                    model: model || 'phi3',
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
        try {
            // Fetch directly from DB instead of using sendMessage (recursive calls fail in MV3 background)
            const raw = await personaSyncDB.getMessages(platform, conversationId, 50);

            // Deduplicate repeated phrases
            let messages = ConversationHelpers.dedupeMessages(raw);

            // Attach emotional context per message
            messages = messages.map(m => ({
                ...m,
                __emotion: ConversationHelpers.analyzeEmotion(m.message || '')
            }));

            // Aggregate emotional tone
            const tone = ConversationHelpers.aggregateEmotion(messages);
            const contextSummary = this.summarizeContext(messages, tone);

            return {
                messages,
                tone,
                contextSummary
            };
        } catch (error) {
            console.error('Error fetching context:', error);
            return {
                messages: [],
                tone: null,
                contextSummary: 'No previous context'
            };
        }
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
    async handleApprovedMessage(data, tabId) {
        const { platform, conversationId, message } = data;
        console.log(`PersonaSync AI: Handling approved message for ${platform}/${conversationId}. Target Tab: ${tabId}`);

        return new Promise((resolve) => {
            // Send back to the specific tab that requested it
            if (tabId) {
                chrome.tabs.sendMessage(
                    tabId,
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
                            console.log('PersonaSync AI: SEND_MESSAGE acknowledged by content script');
                            resolve({ success: true });
                        } else {
                            console.error('PersonaSync AI: SEND_MESSAGE failed in content script:', response?.error || 'Unknown error');
                            resolve({ success: false, error: 'Failed to send message' });
                        }
                    }
                );
            } else {
                console.error('PersonaSync AI: No tab ID provided for approved message');
                resolve({ success: false, error: 'No tab ID provided' });
            }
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

// Export for service worker
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.ReplyGenerationService = ReplyGenerationService;
        console.log('PersonaSync AI: Reply Generation Service loaded');
    }
})();
