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

            // Enhanced mood detection from conversation history
            const moodAnalysis = this.detectMood(contextData.messages, contextData.tone);
            console.log(`PersonaSync AI: [ReplyService] Detected mood: ${moodAnalysis.mood} (confidence: ${moodAnalysis.confidence})`, moodAnalysis.signals);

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

            // Get mood-based instructions
            const moodInstructions = this.getMoodBasedInstructions(moodAnalysis.mood);

            // Build prompt with mood integration
            const prompt = this.buildPrompt({
                profile: profile,
                styleSummary,
                context: contextData.contextSummary || `Responding to ${sender}`,
                mood: moodAnalysis.mood,
                moodConfidence: moodAnalysis.confidence,
                moodInstructions: moodInstructions,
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
            intent = "reply",
            mood = 'neutral',
            moodConfidence = 0.5,
            moodInstructions = null
        } = params;

        // Load Overrides from Storage (Synced from popup)
        const overrides = params.overrides || { style: 'auto', emoji: 50 };
        let finalStyleSummary = styleSummary;
        if (overrides.style === 'formal') finalStyleSummary = "User style: professional, formal, and precise. No slang.";
        if (overrides.style === 'casual') finalStyleSummary = "User style: very casual, informal, and relaxed. Uses slang.";

        const grammarHint = (overrides.style === 'casual' || (profile && profile.traits.grammarStyle === 'casual/imperfect'))
            ? "Occasionally use minor typos or informal grammar (e.g., 'dont' instead of 'don't')."
            : "Use correct grammar.";

        // Enhanced emoji handling with mood-based instructions
        let emojiHint = "Use emojis sparingly.";
        if (moodInstructions && moodInstructions.emojiPolicy) {
            emojiHint = moodInstructions.emojiPolicy;
        } else {
            const emojiIntensity = overrides.emoji || 50;
            if (emojiIntensity > 80) emojiHint = "Use many emojis, including stringing 2-3 together.";
            else if (emojiIntensity > 40) {
                emojiHint = (profile && profile.traits.preferredEmojis && profile.traits.preferredEmojis.length > 0)
                    ? `Occasionally use these emojis: ${profile.traits.preferredEmojis.join(' ')}.`
                    : "Use emojis occasionally.";
            } else if (emojiIntensity < 10) emojiHint = "Do not use any emojis.";
        }

        // Enhanced tone and length instructions with mood integration
        let toneHint = "Match the conversation tone naturally.";
        let lengthHint = "Keep reply concise (under 40 words).";
        
        if (moodInstructions && moodInstructions.tone) {
            toneHint = moodInstructions.tone;
        }
        
        if (moodInstructions && moodInstructions.length) {
            lengthHint = moodInstructions.length;
        }

        // Style guidance with mood integration
        let styleHint = "Follow user's personal writing style.";
        if (moodInstructions && moodInstructions.style) {
            styleHint = moodInstructions.style;
        }

        return `
# ROLE
You are the user in a chat conversation. Respond naturally, and strictly following the user's personal writing style.

# USER STYLE PROFILE
${finalStyleSummary}

# STYLE GUIDELINES
1. GRAMMAR: ${grammarHint}
2. EMOJIS: ${emojiHint}
3. LANGUAGE: Detect the language of the message. If it is in Roman Urdu (Urdu written in English script), you MUST reply in Roman Urdu. Do not translate to English.

# MOOD-AWARE RESPONSE
Detected Mood: ${mood} (Confidence: ${Math.round(moodConfidence * 100)}%)
Mood-Based Instructions: ${toneHint}
${styleHint ? `Style Guidance: ${styleHint}` : ''}
Length Guidance: ${lengthHint}

# CONTEXT & INTENT
Expected Intent: ${intent}
Conversation Context: 
${context}

# GUARDRAILS
1. SAFETY: Never discuss politics, religion, or sensitive topics.
2. NO META: Do not say "Okay," "Here is a reply:", or use quotes. Just the message.
3. NO REPETITION: Do not repeat what the user just said.
4. FALLBACK: If the message is a greeting (Hi, Hello), respond with a matched style greeting.

# INPUT
User Message: "${inputMessage}"

# YOUR REPLY:`.trim();
    }

    /**
     * Enhanced mood detection from conversation history
     */
    detectMood(messages, tone) {
        if (!messages || messages.length === 0) {
            return { mood: 'neutral', confidence: 0.5, signals: [] };
        }

        // Get recent messages (last 10) for mood analysis
        const recentMessages = messages.slice(-10);
        const signals = [];
        
        // 1. Analyze emotional patterns
        let emotionScores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        let totalMessages = 0;

        for (const msg of recentMessages) {
            if (!msg.message) continue;
            
            const text = msg.message.toLowerCase();
            totalMessages++;

            // Happy signals
            if (text.includes('😊') || text.includes('😂') || text.includes('❤️') || 
                text.includes('great') || text.includes('awesome') || text.includes('love') ||
                text.includes('excited') || text.includes('wonderful') || text.includes('fantastic')) {
                emotionScores.happy++;
                signals.push('positive_emoji_or_word');
            }

            // Busy signals
            if (text.includes('busy') || text.includes('work') || text.includes('meeting') ||
                text.includes('later') || text.includes('not now') || text.includes('call back') ||
                text.includes('occupied') || text.includes('in a meeting') || text.includes('can\'t talk')) {
                emotionScores.busy++;
                signals.push('busy_indicator');
            }

            // Serious signals
            if (text.includes('serious') || text.includes('important') || text.includes('urgent') ||
                text.includes('need to discuss') || text.includes('formal') || text.includes('professional') ||
                text.includes('meeting') || text.includes('project') || text.includes('deadline')) {
                emotionScores.serious++;
                signals.push('serious_tone');
            }

            // Neutral signals (default)
            if (text.length < 10 && !text.includes('?') && !text.includes('!')) {
                emotionScores.neutral++;
                signals.push('short_neutral');
            }
        }

        // 2. Analyze message timing and length patterns
        const avgMessageLength = recentMessages.reduce((sum, m) => sum + (m.message || '').length, 0) / totalMessages;
        
        // Short, quick messages often indicate busy mood
        if (avgMessageLength < 15) {
            emotionScores.busy += 0.5;
            signals.push('short_messages');
        }

        // Long, detailed messages often indicate serious mood
        if (avgMessageLength > 50) {
            emotionScores.serious += 0.5;
            signals.push('long_messages');
        }

        // 3. Analyze response timing (if available)
        const timeGaps = [];
        for (let i = 1; i < recentMessages.length; i++) {
            const timeDiff = recentMessages[i].timestamp - recentMessages[i-1].timestamp;
            if (timeDiff > 0 && timeDiff < 300000) { // Within 5 minutes
                timeGaps.push(timeDiff);
            }
        }

        const avgTimeGap = timeGaps.length > 0 ? timeGaps.reduce((a, b) => a + b, 0) / timeGaps.length : 60000;
        
        // Quick responses often indicate happy/engaged mood
        if (avgTimeGap < 30000) { // Less than 30 seconds
            emotionScores.happy += 0.3;
            signals.push('quick_responses');
        }

        // Slow responses often indicate busy mood
        if (avgTimeGap > 180000) { // More than 3 minutes
            emotionScores.busy += 0.3;
            signals.push('slow_responses');
        }

        // 4. Incorporate existing tone analysis
        if (tone && tone.dominant) {
            if (tone.dominant === 'joy') emotionScores.happy += 0.4;
            if (tone.dominant === 'anger') emotionScores.serious += 0.4;
            if (tone.dominant === 'sadness') emotionScores.serious += 0.2;
        }

        // 5. Determine dominant mood with confidence
        const maxScore = Math.max(...Object.values(emotionScores));
        const dominantMood = Object.keys(emotionScores).find(key => emotionScores[key] === maxScore);
        const confidence = maxScore / totalMessages;

        return {
            mood: dominantMood || 'neutral',
            confidence: Math.min(confidence, 1.0),
            signals: [...new Set(signals)], // Remove duplicates
            scores: emotionScores,
            analysis: {
                avgMessageLength: Math.round(avgMessageLength),
                avgTimeGap: Math.round(avgTimeGap / 1000), // in seconds
                messageCount: totalMessages
            }
        };
    }

    /**
     * Map mood to reply behavior
     */
    getMoodBasedInstructions(mood) {
        const moodInstructions = {
            happy: {
                emojiPolicy: "Use more emojis and positive expressions. Include 2-3 emojis naturally.",
                tone: "Be enthusiastic, warm, and engaging. Use exclamation points occasionally.",
                length: "Can be slightly longer (up to 50 words).",
                style: "Use positive language and friendly expressions."
            },
            busy: {
                emojiPolicy: "Use minimal or no emojis. Keep it simple.",
                tone: "Be direct and concise. Get straight to the point.",
                length: "Keep replies short (under 20 words).",
                style: "Use efficient, no-fluff communication."
            },
            serious: {
                emojiPolicy: "Use formal or no emojis. Keep it professional.",
                tone: "Be formal, respectful, and thoughtful. Use proper grammar.",
                length: "Be concise but thorough (30-40 words).",
                style: "Use professional language and complete sentences."
            },
            neutral: {
                emojiPolicy: "Use emojis sparingly and appropriately.",
                tone: "Be balanced and natural. Match the conversation flow.",
                length: "Keep replies moderate (25-35 words).",
                style: "Use standard conversational language."
            }
        };

        return moodInstructions[mood] || moodInstructions.neutral;
    }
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
