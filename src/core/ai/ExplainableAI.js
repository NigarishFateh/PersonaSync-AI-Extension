/**
 * Explainable AI System
 * Provides transparent reasoning for reply suggestions
 */

class ExplainableAI {
    constructor() {
        this.explanationCache = new Map();
        this.cacheExpiry = 300000; // 5 minutes cache
        this.explanationTemplates = this.initializeTemplates();
        this.isInitialized = false;
    }

    /**
     * Initialize the explainable AI system
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            this.isInitialized = true;
            console.log('ExplainableAI: Initialized successfully');
        } catch (error) {
            console.error('ExplainableAI: Initialization failed:', error);
            this.isInitialized = true; // Continue with default values
        }
    }

    /**
     * Initialize explanation templates
     */
    initializeTemplates() {
        return {
            // Tone-based explanations
            tone: {
                casual: "I used a casual tone because your recent messages show you prefer relaxed, friendly conversations.",
                professional: "I chose a professional tone since this appears to be a work-related conversation.",
                formal: "I responded formally because the context suggests a more serious or respectful interaction.",
                humorous: "I added some humor since your conversation style shows you enjoy lighthearted exchanges.",
                empathetic: "I showed empathy because the message seemed to require an understanding and caring response."
            },
            
            // Context-based explanations
            context: {
                ongoing_conversation: "I maintained the conversation flow by referencing our previous discussion.",
                new_conversation: "I started fresh since this appears to be our first interaction.",
                question_answered: "I focused on providing a clear answer to your question.",
                greeting_matched: "I matched your greeting energy with a similar friendly opening.",
                emotional_support: "I offered support because the message seemed to require emotional understanding."
            },
            
            // Personality-based explanations
            personality: {
                learned_style: "I adapted to your typical writing style based on our past conversations.",
                emoji_usage: "I used emojis because you tend to include them in your messages.",
                length_preference: "I kept the response length similar to your usual message length.",
                word_choice: "I chose words that match your vocabulary and communication style.",
                punctuation_style: "I followed your punctuation preferences for consistency."
            },
            
            // Mood-based explanations
            mood: {
                happy: "I matched your positive energy with an enthusiastic and upbeat response.",
                serious: "I maintained a serious tone to match the gravity of the conversation.",
                busy: "I kept it brief since you seem to be in a hurry or focused on other tasks.",
                neutral: "I responded neutrally to match the balanced tone of the conversation."
            },
            
            // Contact-based explanations
            contact: {
                friend: "I used a friendly, casual tone since this is a personal conversation.",
                family: "I responded warmly and caringly as appropriate for family communication.",
                work: "I maintained a professional tone suitable for workplace communication.",
                unknown: "I used a polite, balanced tone appropriate for a new acquaintance."
            },
            
            // Style preset explanations
            preset: {
                auto: "I automatically adapted the style based on the conversation context and your preferences.",
                chill: "I kept it relaxed and casual as you selected the 'Chill' style preset.",
                professional: "I maintained a formal, business-appropriate tone as requested.",
                funny: "I added humor and wit as you chose the 'Funny' style preset.",
                short: "I kept it brief and to-the-point as you selected 'Short & Sweet'."
            }
        };
    }

    /**
     * Generate explanation for a reply suggestion
     */
    async generateExplanation(data) {
        await this.initialize();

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
        } = data;

        // Check cache first
        const cacheKey = this.generateCacheKey(data);
        const cached = this.explanationCache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp) < this.cacheExpiry) {
            return cached.explanation;
        }

        // Generate explanation components
        const components = {
            tone: this.explainTone(replyText, userProfile, moodAnalysis),
            context: this.explainContext(conversationContext, intent),
            personality: this.explainPersonality(replyText, userProfile, contactProfile),
            mood: this.explainMood(moodAnalysis, replyText),
            contact: this.explainContact(contactProfile),
            preset: this.explainPreset(stylePreset),
            platform: this.explainPlatform(platform, replyText)
        };

        // Combine components into natural explanation
        const explanation = this.combineExplanation(components);

        // Cache the explanation
        this.explanationCache.set(cacheKey, {
            explanation,
            timestamp: Date.now()
        });

        // Clean old cache entries
        this.cleanCache();

        return explanation;
    }

    /**
     * Explain tone choice
     */
    explainTone(replyText, userProfile, moodAnalysis) {
        if (!userProfile || !userProfile.traits) {
            return this.explanationTemplates.tone.neutral || "I used a neutral tone appropriate for the conversation.";
        }

        const tone = userProfile.traits.tone || 'neutral';
        const template = this.explanationTemplates.tone[tone];
        
        if (template) {
            return template;
        }

        // Analyze reply text for tone indicators
        const textLower = replyText.toLowerCase();
        
        if (textLower.includes('!') || textLower.includes('awesome') || textLower.includes('great')) {
            return this.explanationTemplates.tone.casual || "I used an enthusiastic tone to match the positive energy.";
        }
        
        if (textLower.includes('please') || textLower.includes('thank') || textLower.includes('appreciate')) {
            return this.explanationTemplates.tone.formal || "I used a polite and respectful tone.";
        }

        return "I matched the tone to fit naturally with the conversation.";
    }

    /**
     * Explain context consideration
     */
    explainContext(conversationContext, intent) {
        if (!conversationContext) {
            return this.explanationTemplates.context.new_conversation;
        }

        const hasHistory = conversationContext.messages && conversationContext.messages.length > 1;
        
        if (!hasHistory) {
            return this.explanationTemplates.context.new_conversation;
        }

        // Intent-based explanations
        if (intent === 'question') {
            return this.explanationTemplates.context.question_answered;
        }
        
        if (intent === 'greeting') {
            return this.explanationTemplates.context.greeting_matched;
        }

        return this.explanationTemplates.context.ongoing_conversation;
    }

    /**
     * Explain personality adaptation
     */
    explainPersonality(replyText, userProfile, contactProfile) {
        if (!userProfile) {
            return "I adapted to general communication patterns.";
        }

        const explanations = [];

        // Emoji usage
        const hasEmojis = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]/u.test(replyText);
        if (hasEmojis && userProfile.traits && userProfile.traits.emojiUsage === 'high') {
            explanations.push(this.explanationTemplates.personality.emoji_usage);
        }

        // Length preference
        const replyLength = replyText.length;
        if (userProfile.traits && userProfile.traits.lengthPreference) {
            if (replyLength < 30 && userProfile.traits.lengthPreference === 'short') {
                explanations.push(this.explanationTemplates.personality.length_preference);
            } else if (replyLength > 100 && userProfile.traits.lengthPreference === 'long') {
                explanations.push(this.explanationTemplates.personality.length_preference);
            }
        }

        // Word choice and style
        if (userProfile.summary && userProfile.summary.includes('casual')) {
            explanations.push(this.explanationTemplates.personality.learned_style);
        }

        return explanations.length > 0 ? explanations[0] : "I adapted to your communication style.";
    }

    /**
     * Explain mood consideration
     */
    explainMood(moodAnalysis, replyText) {
        if (!moodAnalysis || !moodAnalysis.mood) {
            return this.explanationTemplates.mood.neutral;
        }

        const mood = moodAnalysis.mood;
        const template = this.explanationTemplates.mood[mood];
        
        if (template) {
            return template;
        }

        return "I adjusted the response to match the conversation's emotional tone.";
    }

    /**
     * Explain contact-based adaptation
     */
    explainContact(contactProfile) {
        if (!contactProfile) {
            return this.explanationTemplates.contact.unknown;
        }

        const category = contactProfile.category;
        const template = this.explanationTemplates.contact[category];
        
        if (template) {
            return template;
        }

        return `I adapted my response style based on our relationship type (${category}).`;
    }

    /**
     * Explain style preset influence
     */
    explainPreset(stylePreset) {
        if (!stylePreset || !stylePreset.id) {
            return this.explanationTemplates.preset.auto;
        }

        const presetId = stylePreset.id;
        const template = this.explanationTemplates.preset[presetId];
        
        if (template) {
            return template;
        }

        return `I followed your selected '${stylePreset.name}' style preference.`;
    }

    /**
     * Explain platform considerations
     */
    explainPlatform(platform, replyText) {
        if (!platform) {
            return "";
        }

        const platformExplanations = {
            whatsapp: "I kept it conversational and friendly, appropriate for WhatsApp messaging.",
            discord: "I used a slightly more casual tone, common in Discord conversations.",
            google_chat: "I maintained a professional yet approachable tone suitable for Google Chat.",
            instagram: "I kept it visually appealing with emojis, common in Instagram messaging."
        };

        return platformExplanations[platform] || "";
    }

    /**
     * Combine explanation components into natural language
     */
    combineExplanation(components) {
        const explanations = [];

        // Add components in priority order
        if (components.context) explanations.push(components.context);
        if (components.tone) explanations.push(components.tone);
        if (components.personality) explanations.push(components.personality);
        if (components.mood) explanations.push(components.mood);
        if (components.contact) explanations.push(components.contact);
        if (components.preset) explanations.push(components.preset);
        if (components.platform) explanations.push(components.platform);

        // Combine into natural language
        if (explanations.length === 0) {
            return "I generated this response based on the conversation context and your communication style.";
        }

        if (explanations.length === 1) {
            return explanations[0];
        }

        if (explanations.length === 2) {
            return `${explanations[0]} ${explanations[1].toLowerCase()}`;
        }

        // For multiple explanations, use connecting words
        let combined = explanations[0];
        for (let i = 1; i < explanations.length; i++) {
            if (i === explanations.length - 1) {
                combined += `, and ${explanations[i].toLowerCase()}`;
            } else {
                combined += `, ${explanations[i].toLowerCase()}`;
            }
        }

        return combined;
    }

    /**
     * Generate cache key for explanation
     */
    generateCacheKey(data) {
        const keyParts = [
            data.incomingMessage?.slice(0, 50) || '',
            data.replyText?.slice(0, 50) || '',
            data.intent || '',
            data.moodAnalysis?.mood || '',
            data.contactProfile?.category || '',
            data.stylePreset?.id || '',
            data.platform || ''
        ];

        return keyParts.join('|').toLowerCase();
    }

    /**
     * Clean old cache entries
     */
    cleanCache() {
        const now = Date.now();
        
        for (const [key, value] of this.explanationCache.entries()) {
            if (now - value.timestamp > this.cacheExpiry) {
                this.explanationCache.delete(key);
            }
        }
    }

    /**
     * Get explanation statistics
     */
    getStats() {
        return {
            cacheSize: this.explanationCache.size,
            cacheExpiry: this.cacheExpiry,
            isInitialized: this.isInitialized,
            templateCount: Object.keys(this.explanationTemplates).length
        };
    }

    /**
     * Reset cache
     */
    resetCache() {
        this.explanationCache.clear();
        console.log('ExplainableAI: Cache reset');
    }

    /**
     * Generate simple explanation for UI display
     */
    async generateSimpleExplanation(data) {
        const fullExplanation = await this.generateExplanation(data);
        
        // Simplify for UI display (shorter, more direct)
        if (fullExplanation.length > 100) {
            // Take first sentence or truncate
            const firstSentence = fullExplanation.split('.')[0];
            if (firstSentence.length < 100) {
                return firstSentence + '.';
            }
            return fullExplanation.substring(0, 97) + '...';
        }
        
        return fullExplanation;
    }

    /**
     * Generate detailed explanation with breakdown
     */
    async generateDetailedExplanation(data) {
        await this.initialize();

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
        } = data;

        const breakdown = {
            primary_reason: await this.generateExplanation(data),
            tone_analysis: this.explainTone(replyText, userProfile, moodAnalysis),
            context_analysis: this.explainContext(conversationContext, intent),
            personality_factors: this.explainPersonality(replyText, userProfile, contactProfile),
            mood_consideration: this.explainMood(moodAnalysis, replyText),
            relationship_adaptation: this.explainContact(contactProfile),
            style_preset_influence: this.explainPreset(stylePreset),
            platform_adaptation: this.explainPlatform(platform, replyText)
        };

        return breakdown;
    }

    /**
     * Validate explanation (ensure no sensitive data exposure)
     */
    validateExplanation(explanation) {
        // Check for potential sensitive data patterns
        const sensitivePatterns = [
            /password/i,
            /token/i,
            /key/i,
            /secret/i,
            /private/i,
            /confidential/i
        ];

        const hasSensitiveData = sensitivePatterns.some(pattern => pattern.test(explanation));
        
        if (hasSensitiveData) {
            console.warn('ExplainableAI: Explanation contains potentially sensitive data');
            return "I generated this response based on the conversation context and your communication style.";
        }

        return explanation;
    }

    /**
     * Destroy the explainable AI system
     */
    destroy() {
        this.explanationCache.clear();
        this.isInitialized = false;
    }
}

// Export for use in ReplyService and other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncExplainableAI = ExplainableAI;
        console.log('PersonaSync AI: Explainable AI loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ExplainableAI;
    }
})();
