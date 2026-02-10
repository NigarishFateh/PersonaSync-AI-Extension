/**
 * Reply Generation Service
 * Generates AI replies and handles approval workflow
 */

class ReplyService {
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
        const incomingMessage = data.incomingMessage || data.text || '';
        const conversationId = data.conversationId || data.contact || data.sender;
        const { platform, sender, selectedModel } = data;
        console.log(`PersonaSync AI: [ReplyService] Generating reply for ${platform}/${conversationId} (Model: ${selectedModel})`);
        try {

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

            // Fetch overrides for prompt
            const uiPrefsData = await new Promise(resolve => {
                chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {}));
            });

            // Build prompt
            const prompt = this.buildPrompt({
                profile: profile,
                styleSummary,
                context: contextData.contextSummary || `Responding to ${sender}`,
                mood: contextData.tone ? contextData.tone.dominant : 'neutral',
                platformTone: this.getPlatformTone(platform),
                inputMessage: incomingMessage,
                intent,
                overrides: {
                    style: uiPrefsData.styleOverride || 'auto',
                    emoji: uiPrefsData.emojiIntensity || 50
                }
            });

            // 1. Generate suggestion using AI API
            let suggestion = await this.generateFromAI(
                selectedModel,
                prompt,
                "I appreciate your message. Let me think about that."
            );

            // 2. Humanization/Variability Check (Anti-pattern repetition detection)
            const recentMsgs = await personaSyncDB.getMessages(platform, conversationId, 3);
            const outgoing = recentMsgs.filter(m => m.isOutgoing).map(m => m.message.toLowerCase().trim());

            if (outgoing.includes(suggestion.toLowerCase().trim())) {
                console.log('PersonaSync AI: Repetitive reply detected. Re-generating with variability hint...');
                const betterPrompt = prompt + "\n\n# VARIABILITY HINT\nYour previous response was too similar. Change the wording or structure significantly while keeping the style.";
                suggestion = await this.generateFromAI(
                    selectedModel,
                    betterPrompt,
                    suggestion // fallback to original if second try fails
                );
            }

            // 3. Humanization Layer (Post-processing)
            const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
                ? self : (typeof window !== 'undefined' ? window : globalThis);

            if (globalScope.personaSyncHumanizer) {
                console.log('PersonaSync AI: Applying humanization layer...');
                suggestion = globalScope.personaSyncHumanizer.humanize(suggestion, profile, {
                    styleOverride: uiPrefsData.styleOverride,
                    emojiIntensity: uiPrefsData.emojiIntensity
                });
            }

            // Determine if approval is needed
            let requiresApproval = this.approvalMode === 'manual';
            if (this.approvalMode === 'smart') {
                // Smart logic: auto-send if it's a short greeting/ack, manual for questions/long statements
                const isSimple = intent === 'greeting' || intent === 'short-ack' || suggestion.length < 30;
                requiresApproval = !isSimple;
                console.log(`PersonaSync AI: [Smart Mode] ${isSimple ? 'Auto-approving simple reply' : 'Requires manual approval for complex reply'}`);
            }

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
            inputMessage,
            intent = "reply"
        } = params;

        // Load Overrides from Storage (Synced from popup)
        const overrides = params.overrides || { style: 'auto', emoji: 50 };

        let finalStyleSummary = styleSummary;
        if (overrides.style === 'formal') finalStyleSummary = "User style: professional, formal, and precise. No slang.";
        if (overrides.style === 'casual') finalStyleSummary = "User style: very casual, informal, and relaxed. Uses slang.";

        const grammarHint = (overrides.style === 'casual' || (profile && profile.traits.grammarStyle === 'casual/imperfect'))
            ? "Occasionally use minor typos or informal grammar (e.g., 'dont' instead of 'don't')."
            : "Use correct grammar.";

        const emojiIntensity = overrides.emoji || 50;
        let emojiHint = "Use emojis sparingly.";
        if (emojiIntensity > 80) emojiHint = "Use many emojis, including stringing 2-3 together.";
        else if (emojiIntensity > 40) {
            emojiHint = (profile && profile.traits.preferredEmojis && profile.traits.preferredEmojis.length > 0)
                ? `Occasionally use these emojis: ${profile.traits.preferredEmojis.join(' ')}.`
                : "Use emojis occasionally.";
        } else if (emojiIntensity < 10) emojiHint = "Do not use any emojis.";

        return `
# ROLE
You are the user in a chat conversation. Respond naturally, briefly, and strictly following the user's personal writing style.

# USER STYLE PROFILE
${finalStyleSummary}

# STYLE GUIDELINES
1. GRAMMAR: ${grammarHint}
2. EMOJIS: ${emojiHint}
3. LANGUAGE: Detect the language of the message. If it is in Roman Urdu (Urdu written in English script), you MUST reply in Roman Urdu. Do not translate to English.

# CONTEXT & INTENT
Expected Intent: ${intent}
Conversation Context: 
${context}

# DYNAMIC MOOD
Detected Emotional Tone: ${params.mood || 'neutral'}
Instruction: Subtly match or validate the detected mood in your response.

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
     * Generate response from AI providers
     */
    async generateFromAI(model, prompt, fallback) {
        try {
            // Initialize AI client if not already done
            if (!this.aiClient) {
                const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
                    ? self : (typeof window !== 'undefined' ? window : globalThis);
                this.aiClient = new globalScope.PersonaSyncAIClient();
            }

            const response = await this.aiClient.generateResponse(model, prompt, {
                temperature: 0.7,
                max_tokens: 60
            }, fallback);

            return response || fallback || "";
        } catch (error) {
            console.error('AI generation error:', error);
            return fallback || "";
        }
    }

    /**
     * Get context data for personality and conversation
     */
    async getContextData(platform, conversationId) {
        try {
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
        globalScope.ReplyService = ReplyService;
        console.log('PersonaSync AI: Reply Service loaded');
    }
})();
