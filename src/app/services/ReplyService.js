/**
 * Reply Generation Service
 * Generates AI replies and handles approval workflow
 */

class ReplyService {
    constructor() {
        this.approvalMode = 'manual';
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

        this.settingsCache = null;
        this.settingsCacheExpiry = 0;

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

    get promptManager() {
        if (!this._promptManager && typeof PersonaSyncPromptManager !== 'undefined') {
            this._promptManager = PersonaSyncPromptManager;
        }
        return this._promptManager;
    }

    async loadSettings() {
        // Check memory cache first
        if (this.settingsCache && Date.now() < this.settingsCacheExpiry) {
            this.approvalMode = this.settingsCache.approvalMode;
            this.safetyPolicy = this.settingsCache.safetyPolicy;
            this.uiPrefs = this.settingsCache.uiPrefs;
            return this.settingsCache;
        }

        // Use StorageSchema for unified defaults
        const schema = typeof PersonaSyncStorage !== 'undefined' ? PersonaSyncStorage : { SYNC_DEFAULTS: {} };
        return new Promise((resolve) => {
            chrome.storage.sync.get(['approvalMode', 'safetyPolicy', 'uiPrefs'], (data) => {
                this.approvalMode = data.approvalMode || schema.SYNC_DEFAULTS.approvalMode || 'manual';
                this.safetyPolicy = data.safetyPolicy || schema.SYNC_DEFAULTS.safetyPolicy || 'standard';
                this.uiPrefs = data.uiPrefs || schema.SYNC_DEFAULTS.uiPrefs || {};

                // Update Cache (30 seconds TTL)
                this.settingsCache = data;
                this.settingsCacheExpiry = Date.now() + 30000;

                resolve(data);
            });
        });
    }

    /**
     * Generate a reply for an incoming message
     */
    async generateReply(data) {
        const incomingMessage = data.incomingMessage || data.text || '';
        const conversationId = data.conversationId || data.contact || data.sender;
        const { platform, sender, selectedModel } = data;

        console.log(`PersonaSync AI: [ReplyService] Starting generation cycle for ${platform}/${conversationId}`);

        try {
            // 1. Unified Settings Sync
            await this.loadSettings();

            // 2. Enhanced Platform-Specific Context Validation
            const contextData = await this.getContextData(platform, conversationId);
            
            // Discord-specific selector validation
            if (platform === 'discord') {
                console.log('PersonaSync AI: [ReplyService] Using Discord-specific context validation');
                // Validate Discord selectors are working
                const discordSelectors = [
                    'div[role="textbox"][contenteditable="true"]',
                    '[data-slate-editor="true"]',
                    '[class*="slateTextArea_"] [contenteditable="true"]',
                    '[contenteditable="true"]',
                    '[class*="textArea_"] textarea',
                    '[class*="chatInput_"] textarea',
                    'div[contenteditable="true"][data-testid="chat-input"]',
                    'div[contenteditable="true"][aria-label*="Message"]',
                    'textarea[placeholder*="Message"]',
                    'form[class*="chat_"] textarea',
                    'div[class*="channelTextArea_"] textarea',
                    'div[class*="form_"] [contenteditable="true"]'
                ];
                
                let validDiscordSelector = false;
                for (const selector of discordSelectors) {
                    const elements = document.querySelectorAll(selector);
                    if (elements.length > 0) {
                        validDiscordSelector = true;
                        console.log(`PersonaSync AI: [ReplyService] Discord selector valid: ${selector} (${elements.length} elements)`);
                        break;
                    }
                }
                
                if (!validDiscordSelector) {
                    console.warn('PersonaSync AI: [ReplyService] No valid Discord selectors found, using fallback context');
                }
            }

            const validationResult = this.contextValidator ? this.contextValidator.validateContext(contextData) : { isValid: true, type: 'basic' };

            let finalContext = contextData;
            if (!validationResult.isValid && this.contextValidator) {
                finalContext = validationResult.fallbackToNew
                    ? this.contextValidator.generateFallbackContext({ validationResult })
                    : this.contextValidator.repairContext(contextData);
            }

            const hasHistory = finalContext.messages && finalContext.messages.length > 1;

            // 2.5 Apply Context Window Management to prevent overflow
            const globalScope = (typeof self !== 'undefined' &&
                (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
                ? self : (typeof window !== 'undefined' ? window : globalThis);

            if (globalScope.personaSyncContextWindowManager) {
                const stats = globalScope.personaSyncContextWindowManager.getStats(finalContext);
                console.log(`PersonaSync AI: Context stats - ${stats.messageCount} messages, ${stats.estimatedTokens} tokens, ${stats.utilizationPercent}% utilization`);

                if (stats.needsTruncation) {
                    console.log('PersonaSync AI: Applying context truncation...');
                    finalContext = globalScope.personaSyncContextWindowManager.truncateContext(finalContext);
                }
            } else {
                console.warn('PersonaSync AI: ContextWindowManager not available, context may overflow');
            }


            // 3. Profiles & Intelligence
            const contactProfile = await this.contactProfileManager.getOrCreateProfile(conversationId, platform, sender);
            const moodAnalysis = await this.detectMood(hasHistory ? finalContext.messages : [], finalContext.tone);

            // 4. Style Retrieval
            const profileKey = `profile_${platform}_${conversationId}`;
            const localProfile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            // Handle Cross-Platform Memory (if enabled)
            let crossPlatformData = null;
            if (this.uiPrefs.crossPlatformContext === true && this.crossPlatformManager) {
                crossPlatformData = await this.crossPlatformManager.getCrossPlatformContext(platform, conversationId);
            }

            // Team Mode Support
            let activeProfile = localProfile;
            let voiceContext = "";
            if (this.uiPrefs.activeVoice && this.uiPrefs.activeVoice.startsWith('team:')) {
                const teamRole = this.uiPrefs.activeVoice.split(':')[1];
                const res = await new Promise(r => chrome.storage.local.get(['PersonaSyncTeamProfiles'], r));
                const teamProfile = (res.PersonaSyncTeamProfiles || {})[teamRole];
                if (teamProfile) {
                    activeProfile = teamProfile;
                    voiceContext = `\n[TEAM MODE: ${teamRole.toUpperCase()} VOICE ACTIVE]`;
                }
            }

            const styleSummary = (activeProfile?.summary || `Generally ${this.uiPrefs.userTonePreference || 'casual'}.`) + voiceContext;

            // 5. Contact-Specific Adaptation (Mapping)
            const contactAdaptation = this.contactProfileManager.getReplyAdaptation(conversationId);
            const contactTraits = contactProfile.traits || {};

            // 6. Delegate Prompt Building to PromptManager (Injection-Safe)
            const prompt = this.promptManager.buildPrompt({
                styleSummary,
                learnedTraits: activeProfile?.traits ? JSON.stringify(activeProfile.traits, null, 2) : "",
                commonPhrases: activeProfile?.commonPhrases ? activeProfile.commonPhrases.join(", ") : "",
                examples: activeProfile?.examples ? activeProfile.examples.join("\n") : "",
                context: hasHistory ? finalContext.contextSummary : null,
                inputMessage: incomingMessage,
                intent: PersonaSyncReplyServiceHelpers.detectIntent(incomingMessage),
                mood: moodAnalysis.mood,
                moodInstructions: PersonaSyncReplyServiceHelpers.getMoodBasedInstructions(moodAnalysis.mood).tone,

                // Contact-Specific Overrides or Adjustments
                styleHint: `${contactAdaptation.styleHint}. ${contactAdaptation.toneHint || ''}`,
                lengthHint: contactAdaptation.lengthHint || `${this.uiPrefs.replyLengthPreference || 50}% length target`,
                emojiHint: contactAdaptation.emojiPolicy || `${this.uiPrefs.emojiIntensity || 50}% intensity`,

                safetyPolicy: this.safetyPolicy,
                grammarHint: (this.uiPrefs.styleOverride === 'chill' || contactTraits.formality === 'informal' || activeProfile?.traits?.grammarStyle === 'casual')
                    ? "Casual/Informal" : "Standard Correct Grammar",

                crossPlatformData: crossPlatformData ? crossPlatformData.summary : null,
                isNewConversation: !hasHistory,

                // Relationship Metadata
                contactSection: `Relationship: ${contactProfile.category.toUpperCase()}\nGuidance: ${contactAdaptation.toneHint}\nContact Name: ${contactProfile.contactName}`,
                platformTone: this.getPlatformTone(platform)
            });

            // 6. AI Generation
            const fallbackMsg = PersonaSyncReplyServiceHelpers.generateContextAwareFallback('reply', incomingMessage, sender);
            const aiResult = await this.generateFromAI(
                selectedModel || this.uiPrefs.selectedModel || 'smart',
                prompt,
                { context: { platform, mood: moodAnalysis.mood } },
                fallbackMsg
            );

            const suggestion = typeof aiResult === 'object' ? aiResult.text : aiResult;

            // 7. Humanization & Verification
            const humanized = PersonaSyncReplyServiceHelpers.humanizeResponse(suggestion, {
                styleOverride: this.uiPrefs.styleOverride,
                emojiIntensity: this.uiPrefs.emojiIntensity
            });

            // --- Sentiment Risk Detection ---
            const sentimentRisks = this.sentimentRiskDetector ? this.sentimentRiskDetector.analyze(humanized) : [];

            const smartDelay = await this.smartDelayEngine.calculateDelay(conversationId, platform, {
                messageLength: incomingMessage.length,
                isFirstMessage: !hasHistory
            });

            // Apply User Preference Speed Multiplier
            // 0 (Slow) -> 2.0x delay
            // 50 (Normal) -> 1.0x delay
            // 100 (Fast) -> 0.2x delay
            const speedPref = (this.uiPrefs.responseSpeed !== undefined) ? this.uiPrefs.responseSpeed : 50;
            // Speed 0 -> Multiplier 2.0, Speed 50 -> 1.0, Speed 100 -> ~0
            const userMultiplier = speedPref === 100 ? 0 : (2 - (speedPref / 50));

            const finalDelay = Math.round(smartDelay * Math.max(0.1, userMultiplier));

            if (this.approvalMode === 'auto-send' && finalDelay > 0) {
                console.log(`PersonaSync AI: [ReplyService] Applying delay: ${finalDelay}ms (Base: ${smartDelay}ms, SpeedPref: ${speedPref})`);
                await PersonaSyncReplyServiceHelpers.applyDelay(finalDelay);
            }

            const requiresApproval = PersonaSyncReplyServiceHelpers.determineApproval({
                mood: moodAnalysis.mood,
                confidence: moodAnalysis.confidence,
                isNewConversation: !hasHistory,
                validation: validationResult,
                intent: PersonaSyncReplyServiceHelpers.detectIntent(incomingMessage),
                sentimentRisks // Pass sentiment risks for approval decision
            });

            // 8. Generate Explanation
            const explanation = `Matched ${activeProfile?.traits?.tone || 'casual'} tone with ${Math.round((activeProfile?.traits?.emojiUsage || 0.3) * 100)}% emoji density. Preferred ${activeProfile?.traits?.lengthPreference || 'medium'} length and ${activeProfile?.traits?.punctuationHabit || 'normal'} punctuation. Detected mood: ${moodAnalysis.mood}.`;

            return {
                success: true,
                suggestion: humanized,
                requiresApproval,
                sentimentRisks, // Include detected risks
                platform,
                conversationId,
                isLite: aiResult.isLite || false,
                incomingMessage, // Echo back for regeneration context
                explanation, // Valid reasoning for the UI
                confidence: Math.round((moodAnalysis.confidence || 0.8) * 100) // Normalized 0-100
            };
        } catch (error) {
            console.error('PersonaSync AI: [ReplyService] Critical generation failure', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Proxy for context integrity validation
     */
    validateContextIntegrity(contextData) {
        if (this.contextValidator && this.contextValidator.validateContext) {
            return this.contextValidator.validateContext(contextData);
        }
        return { isValid: true, type: 'basic' };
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
