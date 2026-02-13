/**
 * Reply Generation Service
 * Generates AI replies and handles approval workflow
 */

class ReplyService {
    constructor() {
        this.approvalMode = 'auto-send';
        this.contextCache = new Map(); // Cache context to reduce DB calls
        this.contextCacheExpiry = 5000; // 5 seconds cache

        // Lazy-load dependencies to avoid errors in content script context
        this._contextValidator = null;
        this._bulkViewManager = null;
        this._moodAnalyzer = null;
        this._contactProfileManager = null;
        this._stylePresets = null;
        this._smartDelayEngine = null;
        this._explainableAI = null;
        this._crossPlatformManager = null;
        this._sentimentRiskDetector = null;

        this.loadSettings();
    }

    // Lazy getters for dependencies
    get crossPlatformManager() {
        if (!this._crossPlatformManager && typeof CrossPlatformContextManager !== 'undefined') {
            this._crossPlatformManager = new CrossPlatformContextManager();
        }
        return this._crossPlatformManager;
    }

    get contextValidator() {
        if (!this._contextValidator && typeof PersonaSyncContextValidator !== 'undefined') {
            this._contextValidator = new PersonaSyncContextValidator();
        }
        return this._contextValidator;
    }

    get bulkViewManager() {
        if (!this._bulkViewManager && typeof PersonaSyncBulkViewContextManager !== 'undefined') {
            this._bulkViewManager = new PersonaSyncBulkViewContextManager();
        }
        return this._bulkViewManager;
    }

    get moodAnalyzer() {
        if (!this._moodAnalyzer && typeof PersonaSyncMoodAnalyzer !== 'undefined') {
            this._moodAnalyzer = new PersonaSyncMoodAnalyzer();
        }
        return this._moodAnalyzer;
    }

    get contactProfileManager() {
        if (!this._contactProfileManager && typeof PersonaSyncContactProfileManager !== 'undefined') {
            this._contactProfileManager = new PersonaSyncContactProfileManager();
        }
        return this._contactProfileManager;
    }

    get stylePresets() {
        if (!this._stylePresets && typeof PersonaSyncReplyStylePresets !== 'undefined') {
            this._stylePresets = new PersonaSyncReplyStylePresets();
        }
        return this._stylePresets;
    }

    get smartDelayEngine() {
        if (!this._smartDelayEngine && typeof PersonaSyncSmartDelayEngine !== 'undefined') {
            this._smartDelayEngine = new PersonaSyncSmartDelayEngine();
        }
        return this._smartDelayEngine;
    }

    get explainableAI() {
        if (!this._explainableAI && typeof PersonaSyncExplainableAI !== 'undefined') {
            this._explainableAI = new PersonaSyncExplainableAI();
        }
        return this._explainableAI;
    }

    get sentimentRiskDetector() {
        if (!this._sentimentRiskDetector && typeof SentimentRiskDetector !== 'undefined') {
            this._sentimentRiskDetector = new SentimentRiskDetector();
        }
        return this._sentimentRiskDetector;
    }

    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(['approvalMode', 'safetyPolicy'], (data) => {
                this.approvalMode = data.approvalMode || 'auto-send';
                this.safetyPolicy = data.safetyPolicy || 'standard';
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

        console.log(`PersonaSync AI: [ReplyService] Starting generation cycle for ${platform}/${conversationId}`);

        try {
            // Ensure approval mode is up to date
            await this.loadSettings();

            // 1. Get and Validate Conversation Context with enhanced validation
            const contextData = await this.getContextData(platform, conversationId);

            // Apply context validation layer
            const validationResult = this.contextValidator.validateContext(contextData);

            // Use validated context or fallback
            let finalContext = contextData;
            if (!validationResult.isValid) {
                console.warn(`PersonaSync AI: [ReplyService] Context validation failed (${validationResult.reason}). Using fallback.`);

                if (validationResult.fallbackToNew) {
                    // Use new conversation fallback
                    finalContext = this.contextValidator.generateFallbackContext({ validationResult });
                } else {
                    // Try to repair the context
                    finalContext = this.contextValidator.repairContext(contextData);
                }
            } else {
                console.log(`PersonaSync AI: [ReplyService] Context validation passed: ${validationResult.type}`);
            }

            // Store validation result for use in prompt building
            finalContext.validationResult = validationResult;

            // Determine if we should proceed with context or treat as new
            const hasHistory = finalContext.messages && finalContext.messages.length > 1;

            // 2. Get or create contact profile
            const contactProfile = await this.contactProfileManager.getOrCreateProfile(conversationId, platform, sender);
            console.log(`PersonaSync AI: [ReplyService] Contact profile: ${contactProfile.contactName} (${contactProfile.category})`);

            // 3. Enhanced mood detection with validated context
            const moodAnalysis = this.detectMood(hasHistory ? finalContext.messages : [], finalContext.tone);
            console.log(`PersonaSync AI: [ReplyService] Detected mood: ${moodAnalysis.mood} (${moodAnalysis.confidence})`);

            // 4. Update contact profile with interaction data
            await this.contactProfileManager.updateProfile(conversationId, {
                platform,
                contactName: sender,
                mood: moodAnalysis.mood,
                moodConfidence: moodAnalysis.confidence,
                timestamp: Date.now()
            });

            // 5. Get personality profile
            const profileKey = `profile_${platform}_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            // 6. Detect intent for better awareness
            const intent = PersonaSyncReplyServiceHelpers.detectIntent(incomingMessage);

            // 8. Fetch user interface preferences
            const uiPrefsData = await new Promise(resolve => {
                chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {}));
            });

            // 8b. Fetch Cross-Platform Memory (if enabled)
            let crossPlatformData = null;
            if (uiPrefsData.crossPlatformContext === true) {
                if (this.crossPlatformManager) {
                    crossPlatformData = await this.crossPlatformManager.getCrossPlatformContext(platform, conversationId);
                }
            }

            // --- Active Voice Override (Team Mode) ---
            let activeProfile = profile; // Default to personal profile
            let voiceContext = "";

            if (uiPrefsData.activeVoice && uiPrefsData.activeVoice.startsWith('team:')) {
                const teamRole = uiPrefsData.activeVoice.split(':')[1];
                const teamProfiles = await new Promise(r => chrome.storage.local.get(['PersonaSyncTeamProfiles'], res => r(res.PersonaSyncTeamProfiles || {})));

                if (teamProfiles[teamRole]) {
                    activeProfile = teamProfiles[teamRole];
                    voiceContext = `\n[TEAM MODE: ${teamRole.toUpperCase()} VOICE ACTIVE]`;
                    console.log(`PersonaSync AI: [ReplyService] Using Team Voice: ${teamRole}`);
                }
            }

            // Extract onboarding preferences
            const baselineTone = uiPrefsData.userTonePreference || 'casual';
            const baselineLength = uiPrefsData.replyLengthPreference || 50;

            // 7. Fetch a "Global Persona" if this chat is young or context is missing
            // Use onboarding preference as default fallback instead of hardcoded "Casual and friendly"
            let styleSummary = activeProfile ? activeProfile.summary : `Generally ${baselineTone}.`;

            // Only fallback to global baseline if NOT in team mode and profile is weak
            if (!activeProfile && (!profile || (profile.stats && profile.stats.msgCount < 5))) {
                const globalProfile = await this.getGlobalBaseline();
                if (globalProfile) styleSummary = globalProfile.summary;
            }

            if (voiceContext) styleSummary += voiceContext;

            // 9. Get mood-based instructions
            const moodInstructions = PersonaSyncReplyServiceHelpers.getMoodBasedInstructions(moodAnalysis.mood);

            // 10. Get contact-based adaptations
            const contactAdaptations = this.contactProfileManager.getReplyAdaptation(conversationId);

            // 11. Build prompt with mood and contact awareness
            const prompt = this.buildPrompt({
                profile: profile,
                styleSummary,
                context: hasHistory ? finalContext.contextSummary : null,
                isNewConversation: !hasHistory,
                mood: moodAnalysis.mood,
                moodConfidence: moodAnalysis.confidence,
                moodInstructions: moodInstructions,
                contactProfile: contactProfile,
                contactAdaptations: contactAdaptations,
                platformTone: this.getPlatformTone(platform),
                inputMessage: incomingMessage,
                intent,
                validation: finalContext.validationResult, // Pass validation info to prompt builder
                crossPlatformData: crossPlatformData,
                overrides: {
                    style: uiPrefsData.styleOverride || 'auto',
                    emoji: uiPrefsData.emojiIntensity || 50,
                    baselineTone: baselineTone,
                    baselineLength: baselineLength
                }
            });

            // 9. Generate robust fallback based on context
            const fallbackMsg = PersonaSyncReplyServiceHelpers.generateContextAwareFallback(
                intent,
                incomingMessage,
                sender
            );

            // 10. Generate suggestion using AI API with enhanced error handling
            let aiResult = await this.generateFromAI(
                selectedModel || 'smart',
                prompt,
                {
                    temperature: 0.7,
                    max_tokens: 150,
                    top_p: 0.9,
                    context: {
                        profile: activeProfile,
                        platform,
                        mood: moodAnalysis.mood
                    }
                },
                fallbackMsg // Use context-aware fallback
            );

            // Handle both object and string return (for backward compatibility during migration)
            const suggestion = typeof aiResult === 'object' ? aiResult.text : aiResult;
            const isLite = typeof aiResult === 'object' ? aiResult.isLite : false;

            // 10. Humanize and validate the response
            const humanized = PersonaSyncReplyServiceHelpers.humanizeResponse(suggestion, {
                styleOverride: uiPrefsData.styleOverride,
                emojiIntensity: uiPrefsData.emojiIntensity
            });

            // 11. Calculate and apply smart delay
            const delayContext = {
                messageLength: incomingMessage.length,
                urgency: PersonaSyncReplyServiceHelpers.detectUrgency(incomingMessage),
                userActive: PersonaSyncReplyServiceHelpers.isUserActive(),
                userIdle: PersonaSyncReplyServiceHelpers.isUserIdle(),
                isFirstMessage: !hasHistory,
                isQuickReply: intent === 'greeting'
            };

            const smartDelay = await this.smartDelayEngine.calculateDelay(conversationId, platform, delayContext);

            // Apply delay before proceeding
            if (this.approvalMode === 'auto-send' && smartDelay > 0) {
                console.log(`PersonaSync AI: [ReplyService] Applying smart delay: ${smartDelay}ms`);
                await PersonaSyncReplyServiceHelpers.applyDelay(smartDelay);
            }

            // 12. Approval Decision
            const requiresApproval = PersonaSyncReplyServiceHelpers.determineApproval({
                mood: moodAnalysis.mood,
                confidence: moodAnalysis.confidence,
                isNewConversation: !hasHistory,
                intent,
                validation: finalContext.validationResult
            });

            // 13. Record response for learning
            if (requiresApproval === false) { // Auto-sent reply
                await this.smartDelayEngine.recordResponse(conversationId, platform, Date.now() - smartDelay, Date.now());
            }

            // 14. Invalidate context cache to ensure fresh data for next request
            PersonaSyncReplyServiceHelpers.invalidateContextCache(this.contextCache, platform, conversationId);

            console.log(`PersonaSync AI: [ReplyService] Generation complete - requires approval: ${requiresApproval}`);

            // 15. Generate explanation for the reply
            // 15. Generate natural language explanation
            const basicExplanation = this.explainReasoning(
                activeProfile,
                moodAnalysis.mood,
                moodAnalysis.confidence,
                intent,
                finalContext.validationResult
            );

            // 16. Analyze sentiment risk for the generated reply
            const sentimentRisks = this.sentimentRiskDetector ? this.sentimentRiskDetector.analyze(humanized) : [];

            return {
                success: true,
                suggestion: humanized,
                requiresApproval,
                explanation: basicExplanation,
                detailedExplanation: basicExplanation, // Mapping for compatibility
                platform,
                conversationId,
                contextType: finalContext.validationResult.type,
                hasHistory,
                messageId: PersonaSyncReplyServiceHelpers.generateMessageId(),
                validationResult: finalContext.validationResult,
                sentimentRisks: sentimentRisks,
                isLite: isLite || (finalContext.isFallback ? true : false),
                source: (typeof aiResult === 'object' ? aiResult.source : 'unknown')
            };
        } catch (error) {
            console.error('PersonaSync AI: [ReplyService] Critical failure in generation cycle:', error);
            return {
                success: false,
                error: error.message,
                requiresApproval: false
            };
        }
    }

    /**
     * Generate a human-friendly explanation for the suggestion
     */
    generateExplanation(params, validation, intent) {
        const { profile, mood, moodConfidence } = params;
        const reasons = [];

        // 1. Context Reason
        if (validation.type === 'ongoing_thread') {
            reasons.push("I analyzed your chat history to maintain the flow.");
        } else if (validation.type === 'new_conversation' || validation.type === 'first_message') {
            reasons.push("This is a fresh interaction, so I'm establishing a friendly start.");
        }

        // 2. Personality Reason
        if (profile && profile.traits) {
            reasons.push(`I used your ${profile.traits.tone} tone and ${profile.traits.lengthPreference} length habits.`);
        } else {
            reasons.push("I'm using a neutral, polite baseline as I learn your style.");
        }

        // 3. Mood Reason
        if (mood !== 'neutral' && moodConfidence > 0.6) {
            reasons.push(`I detected a ${mood} vibe, so I adjusted the empathy accordingly.`);
        }

        // 4. Intent Reason
        if (intent === 'question') {
            reasons.push("I focused on providing a helpful answer to their query.");
        } else if (intent === 'greeting') {
            reasons.push("I matched their energy with a quick, mirrored greeting.");
        }

        return reasons.length > 0 ? reasons.join(' ') : "I followed your general communication style.";
    }

    /**
     * Enhanced context validation with detailed logging
     */
    validateContextIntegrity(contextData) {
        if (!contextData) {
            console.warn('PersonaSync AI: [ReplyService] Context validation failed - missing data');
            return { isValid: false, reason: 'missing_data', fallbackToNew: true };
        }

        const { messages, contextSummary } = contextData;

        // 1. Structure Check
        if (!Array.isArray(messages)) {
            console.warn('PersonaSync AI: [ReplyService] Context validation failed - malformed structure');
            return { isValid: false, reason: 'malformed_structure', fallbackToNew: true };
        }

        console.log(`PersonaSync AI: [ReplyService] Context validation - messages: ${messages.length}, summary: "${contextSummary}"`);

        // 2. Edge Case: First Message / New Conversation
        if (messages.length === 0) {
            console.log('PersonaSync AI: [ReplyService] Context validation - new conversation detected');
            return { isValid: true, type: 'new_conversation', fallbackToNew: true };
        }

        if (messages.length === 1) {
            console.log('PersonaSync AI: [ReplyService] Context validation - first message detected');
            return { isValid: true, type: 'first_message', fallbackToNew: true };
        }

        // 3. Content Integrity - Enhanced filtering
        const usefulMessages = messages.filter(m => {
            const hasContent = m.message && m.message.trim().length > 0;
            const notTooRecent = Date.now() - m.timestamp > 1000; // Not from last 1 second
            return hasContent && notTooRecent;
        });

        if (usefulMessages.length < 2) {
            console.warn(`PersonaSync AI: [ReplyService] Context validation - sparse context (${usefulMessages.length} useful messages)`);
            return { isValid: true, type: 'sparse_context', fallbackToNew: true };
        }

        // 4. Summary Check
        if (!contextSummary || contextSummary.includes('undefined') || contextSummary.length < 10) {
            console.warn('PersonaSync AI: [ReplyService] Context validation - corrupt summary');
            return { isValid: false, reason: 'corrupt_summary', fallbackToNew: true };
        }

        // 5. Conversation Flow Check - Ensure chronological order
        const timestamps = messages.map(m => m.timestamp).filter(t => t > 0);
        if (timestamps.length !== messages.length) {
            console.warn('PersonaSync AI: [ReplyService] Context validation - invalid timestamps');
            return { isValid: false, reason: 'invalid_timestamps', fallbackToNew: true };
        }

        // Check if messages are in chronological order
        const isChronological = timestamps.every((timestamp, index) => {
            return index === 0 || timestamp >= timestamps[index - 1];
        });

        if (!isChronological) {
            console.warn('PersonaSync AI: [ReplyService] Context validation - non-chronological messages');
            return { isValid: false, reason: 'non_chronological', fallbackToNew: true };
        }

        console.log(`PersonaSync AI: [ReplyService] Context validation passed - ongoing thread (${messages.length} messages)`);
        return { isValid: true, type: 'ongoing_thread', fallbackToNew: false };
    }

    /**
     * Explain functionality for transparency panel
     */
    explainReasoning(profile, mood, moodConfidence, intent, validation) {
        let reasons = [];

        // 1. Context Reason
        if (validation.type === 'ongoing_thread') {
            reasons.push("I analyzed your chat history to maintain the flow.");
        } else if (validation.type === 'new_conversation' || validation.type === 'first_message') {
            reasons.push("This is a fresh interaction, so I'm establishing a friendly start.");
        }

        // 2. Personality Reason
        if (profile && profile.traits) {
            reasons.push(`I used your ${profile.traits.tone || "casual"} tone and ${profile.traits.lengthPreference || "medium"} length habits.`);
        } else {
            reasons.push("I'm using a neutral, polite baseline as I learn your style.");
        }

        // 3. Mood Reason
        if (mood !== 'neutral' && moodConfidence > 0.6) {
            reasons.push(`I detected a ${mood} vibe, so I adjusted the empathy accordingly.`);
        }

        // 4. Intent Reason
        if (intent === 'question') {
            reasons.push("I focused on providing a helpful answer to their query.");
        } else if (intent === 'greeting') {
            reasons.push("I matched their energy with a quick, mirrored greeting.");
        }

        return reasons.length > 0 ? reasons.join(' ') : "I followed your general communication style.";
    }

    /**
     * Build prompt with system guidelines, contact awareness, and style presets
     */
    buildPrompt(params) {
        const {
            profile,
            styleSummary,
            context,
            inputMessage,
            intent = "reply",
            mood = 'neutral',
            moodConfidence = 0.5,
            moodInstructions = null,
            contactProfile = null,
            contactAdaptations = null,
            validation = null,
            crossPlatformData = null,
            safetyPolicy = 'standard'
        } = params;

        // Build Context Section
        let contextSection = '';
        if (params.isNewConversation || !context) {
            contextSection = `# CONTEXT: NEW CONVERSATION\nThis is the very first message from the user. Respond appropriately without referring to any past interactions.`;
        } else {
            contextSection = `# CONTEXT: ONGOING CONVERSATION\nUse the following history to maintain continuity and respond naturally to the flow:\n${context}`;
        }

        // Append Cross-Platform Context
        if (crossPlatformData) {
            contextSection += `\n\n# CROSS-PLATFORM MEMORY\nThe user also talks to this contact on ${crossPlatformData.sourcePlatform}. Recent context:\n${crossPlatformData.summary}`;
        }

        // Get style preset overrides
        const presetOverrides = this.stylePresets.getStyleOverrides();
        const presetRules = this.stylePresets.getPromptRules();

        // Merge overrides with user preferences
        const overrides = { ...params.overrides, ...presetOverrides };
        let finalStyleSummary = styleSummary;
        let toneConstraint = "";
        let presetLengthHint = null;

        // Apply preset-specific constraints
        if (overrides.style === 'professional') {
            toneConstraint = presetRules.tone || "Maintain a Polished & Professional tone. Avoid slang. Use proper punctuation.";
            finalStyleSummary = `${styleSummary}\nOVERRIDE: ${toneConstraint}`;
        } else if (overrides.style === 'chill') {
            toneConstraint = presetRules.tone || "Keep it very Chill & Relaxed. Use lowercase where natural and casual slang.";
            finalStyleSummary = `${styleSummary}\nOVERRIDE: ${toneConstraint}`;
        } else if (overrides.style === 'funny') {
            toneConstraint = presetRules.tone || "Be Funny & Witty. Add a touch of humor or lightheartedness to the response.";
            finalStyleSummary = `${styleSummary}\nOVERRIDE: ${toneConstraint}`;
        } else if (overrides.style === 'short') {
            toneConstraint = presetRules.tone || "Be extremely Short & Sweet. Use minimum words to convey the message.";
            presetLengthHint = presetRules.lengthHint || "Keep reply ultra-short (under 15 words).";
            finalStyleSummary = `${styleSummary}\nOVERRIDE: ${toneConstraint}`;
        } else if (overrides.style === 'auto' && overrides.baselineTone) {
            // Apply onboarding baseline if no specific preset is chosen
            finalStyleSummary = `${styleSummary}\nBASELINE TONE: ${overrides.baselineTone}`;
            if (overrides.baselineLength) {
                const lenVal = parseInt(overrides.baselineLength);
                if (lenVal < 30) presetLengthHint = "Keep reply concise.";
                else if (lenVal > 70) presetLengthHint = "Provide a detailed reply.";
            }
        }

        const grammarHint = (['chill', 'funny'].includes(overrides.style) || (profile && profile.traits.grammarStyle === 'casual/imperfect'))
            ? "Occasionally use minor typos or informal grammar (e.g., 'dont' instead of 'don't') if it matches the 'chill' vibe."
            : "Use correct grammar.";

        // Enhanced emoji handling with mood, contact, and preset-based instructions
        let emojiHint = presetRules.emojiPolicy || "Use emojis sparingly.";
        if (moodInstructions && moodInstructions.emojiPolicy) {
            emojiHint = moodInstructions.emojiPolicy;
        } else if (contactAdaptations && contactAdaptations.emojiPolicy) {
            emojiHint = contactAdaptations.emojiPolicy;
        } else {
            const emojiIntensity = overrides.emoji || 50;
            if (emojiIntensity > 80) emojiHint = "Use many emojis, including stringing 2-3 together.";
            else if (emojiIntensity > 40) {
                emojiHint = (profile && profile.traits.preferredEmojis && profile.traits.preferredEmojis.length > 0)
                    ? `Occasionally use these emojis: ${profile.traits.preferredEmojis.join(' ')}.`
                    : "Use emojis occasionally.";
            } else if (emojiIntensity < 10) emojiHint = "Do not use any emojis.";
        }

        // Enhanced tone and length instructions with mood, contact, and preset integration
        let toneHint = presetRules.tone || "Match the conversation tone naturally.";
        let lengthHint = presetLengthHint || presetRules.lengthHint || "Keep reply concise (under 40 words).";

        if (moodInstructions && moodInstructions.tone) {
            toneHint = moodInstructions.tone;
        } else if (contactAdaptations && contactAdaptations.toneHint) {
            toneHint = contactAdaptations.toneHint;
        }

        if (moodInstructions && moodInstructions.length) {
            lengthHint = presetLengthHint ? `${presetLengthHint} (Also: ${moodInstructions.length})` : moodInstructions.length;
        } else if (contactAdaptations && contactAdaptations.lengthHint) {
            lengthHint = contactAdaptations.lengthHint;
        }

        // Style guidance with mood, contact, and preset integration
        let styleHint = presetRules.styleHint || "Follow user's personal writing style.";
        if (moodInstructions && moodInstructions.style) {
            styleHint = moodInstructions.style;
        } else if (contactAdaptations && contactAdaptations.styleHint) {
            styleHint = contactAdaptations.styleHint;
        }

        // Add contact-specific context
        let contactSection = '';
        if (contactProfile) {
            contactSection = `
# CONTACT PROFILE
Contact Name: ${contactProfile.contactName}
Category: ${contactProfile.category}
Relationship Type: ${contactProfile.category.charAt(0).toUpperCase() + contactProfile.category.slice(1)}
`;
        }

        // Add style preset context
        const currentPreset = this.stylePresets.getCurrentPreset();
        let presetSection = '';
        if (currentPreset && currentPreset.id !== 'auto') {
            presetSection = `
# STYLE PRESET
Selected Preset: ${currentPreset.name} ${currentPreset.emoji}
Description: ${currentPreset.description}
`;
        }

        return `
# ROLE
You are the user in a chat conversation. Respond naturally, and strictly following the user's personal writing style.

# USER STYLE PROFILE
${finalStyleSummary}

${contactSection}

${presetSection}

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
${contextSection}

# GUARDRAILS
1. SAFETY: ${this.safetyPolicy === 'loose'
                ? "Maintain a neutral and objective stance if sensitive topics (politics/religion) arise. Do not refuse to talk, but do not take sides."
                : (this.safetyPolicy === 'strict'
                    ? "STRICT: Never discuss politics, religion, or any sensitive social topics. Politely redirect the conversation."
                    : "Avoid sensitive topics (politics, religion, hate terms). Reply neutrally if provoked.")
            }
2. NO META: Do not say "Okay," "Here is a reply:", or use quotes. Just the message.
3. NO REPETITION: Do not repeat what the user just said or phrasing you just used.
4. FALLBACK: If the message is a greeting (Hi, Hello), respond with a matched style greeting.

# INPUT
User Message: "${inputMessage}"

# YOUR REPLY:`.trim();
    }

    /**
     * Enhanced mood detection using MoodAnalyzer
     */
    async detectMood(messages, tone) {
        if (!messages || messages.length === 0) {
            return { mood: 'neutral', confidence: 0.5, signals: ['no_history'] };
        }

        // Use MoodAnalyzer for comprehensive analysis
        const conversationId = messages[0]?.conversationId || 'unknown';
        const platform = messages[0]?.platform || 'unknown';
        return await this.moodAnalyzer.analyzeMood(messages, conversationId, platform);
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
    async generateFromAI(model, prompt, options = {}, fallback = "", context = null) {
        try {
            // Initialize AI client if not already done
            if (!this.aiClient) {
                const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
                    ? self : (typeof window !== 'undefined' ? window : globalThis);
                this.aiClient = new globalScope.PersonaSyncAIClient();
            }

            // Merge context if provided separately
            if (context) options.context = { ...options.context, ...context };

            const responseObj = await this.aiClient.generateResponse(model, prompt, options, fallback, context);

            // Handle return type from AIClient
            if (typeof responseObj === 'object' && responseObj.text) {
                return responseObj;
            }

            return { text: responseObj || fallback || "", isLite: false };
        } catch (error) {
            console.error('AI generation error:', error);
            return { text: fallback || "", isLite: true }; // Treat errors as falling back to lite
        }
    }

    /**
     * Enhanced context data retrieval with bulk view support
     */
    async getContextData(platform, conversationId, forceRefresh = false) {
        const cacheKey = `${platform}:${conversationId}`;
        const now = Date.now();

        // Check cache first (unless force refresh)
        if (!forceRefresh && this.contextCache.has(cacheKey)) {
            const cached = this.contextCache.get(cacheKey);
            if (now - cached.timestamp < this.contextCacheExpiry) {
                console.log(`PersonaSync AI: [ReplyService] Using cached context for ${platform}/${conversationId}`);
                return cached.data;
            }
        }

        try {
            console.log(`PersonaSync AI: [ReplyService] Fetching fresh context for ${platform}/${conversationId}`);

            // Use bulk view manager for thread-safe context retrieval
            const contextData = await this.bulkViewManager.getConversationContext(conversationId, platform, forceRefresh);

            // Cache the result
            this.contextCache.set(cacheKey, {
                data: contextData,
                timestamp: now
            });

            // Clean old cache entries
            this.cleanContextCache();

            return contextData;
        } catch (error) {
            console.error('PersonaSync AI: [ReplyService] Error fetching context:', error);
            return {
                messages: [],
                tone: null,
                contextSummary: 'No previous context',
                timestamp: now,
                isFallback: true
            };
        }
    }

    /**
     * Clean expired context cache entries
     */
    cleanContextCache() {
        const now = Date.now();
        for (const [key, value] of this.contextCache.entries()) {
            if (now - value.timestamp > this.contextCacheExpiry * 2) {
                this.contextCache.delete(key);
            }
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

    /**
     * Reset delay learning data
     */
    async resetDelayLearning() {
        await this.smartDelayEngine.reset();
    }

    /**
     * Get explanation for a reply (on-demand)
     */
    async getExplanation(replyData) {
        const {
            replyText,
            incomingMessage,
            conversationContext,
            userProfile,
            moodAnalysis,
            contactProfile,
            stylePreset,
            intent,
            platform
        } = replyData;

        const explanationData = {
            replyText,
            incomingMessage,
            conversationContext,
            userProfile,
            moodAnalysis,
            contactProfile,
            stylePreset: stylePreset || this.stylePresets.getCurrentPreset(),
            intent,
            platform
        };

        return await this.explainableAI.generateExplanation(explanationData);
    }

    /**
     * Get simple explanation for UI display
     */
    async getSimpleExplanation(replyData) {
        const explanationData = {
            replyText: replyData.replyText,
            incomingMessage: replyData.incomingMessage,
            conversationContext: replyData.conversationContext,
            userProfile: replyData.userProfile,
            moodAnalysis: replyData.moodAnalysis,
            contactProfile: replyData.contactProfile,
            stylePreset: replyData.stylePreset || this.stylePresets.getCurrentPreset(),
            intent: replyData.intent,
            platform: replyData.platform
        };

        return await this.explainableAI.generateSimpleExplanation(explanationData);
    }

    /**
     * Get detailed explanation with breakdown
     */
    async getDetailedExplanation(replyData) {
        const explanationData = {
            replyText: replyData.replyText,
            incomingMessage: replyData.incomingMessage,
            conversationContext: replyData.conversationContext,
            userProfile: replyData.userProfile,
            moodAnalysis: replyData.moodAnalysis,
            contactProfile: replyData.contactProfile,
            stylePreset: replyData.stylePreset || this.stylePresets.getCurrentPreset(),
            intent: replyData.intent,
            platform: replyData.platform
        };

        return await this.explainableAI.generateDetailedExplanation(explanationData);
    }

    /**
     * Get explainable AI statistics
     */
    getExplainableAIStats() {
        return this.explainableAI.getStats();
    }

    /**
     * Reset explanation cache
     */
    resetExplanationCache() {
        this.explainableAI.resetCache();
    }
}

// Export for service worker and content scripts
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.ReplyService = ReplyService;
        globalScope.PersonaSyncReplyService = ReplyService;
        console.log('PersonaSync AI: Reply Service loaded');
    }
})();
