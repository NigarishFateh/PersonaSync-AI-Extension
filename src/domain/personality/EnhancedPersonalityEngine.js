/**
 * Enhanced Personality Engine
 * Truly learns and replicates user personality across conversations
 */

class EnhancedPersonalityEngine {
    constructor() {
        this.isInitialized = false;
        this.globalProfile = null;
        this.contactProfiles = new Map();
        this.conversationProfiles = new Map();
        this.learningRate = 0.1;
        this.minSamplesForLearning = 5;
        this.maxHistorySize = 100;
        
        // Personality dimensions
        this.dimensions = {
            tone: ['formal', 'casual', 'professional', 'friendly', 'humorous'],
            formality: { min: 0, max: 1, default: 0.5 },
            emojiUsage: { min: 0, max: 1, default: 0.3 },
            lengthPreference: ['short', 'medium', 'long'],
            humor: ['low', 'moderate', 'high'],
            slang: ['low', 'moderate', 'high'],
            punctuation: ['minimal', 'normal', 'expressive'],
            responseSpeed: { min: 1000, max: 30000, default: 5000 }
        };
        
        // Feature weights for learning
        this.featureWeights = {
            sentenceLength: 0.2,
            emojiFrequency: 0.15,
            formalityScore: 0.2,
            slangUsage: 0.1,
            punctuationHabits: 0.15,
            responseDelay: 0.1,
            wordChoice: 0.1
        };
        
        // Storage manager
        this.storageManager = null;
    }

    /**
     * Initialize the personality engine
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Initialize storage
            await this._initializeStorage();
            
            // Load existing profiles
            await this._loadProfiles();
            
            // Initialize global profile if needed
            if (!this.globalProfile) {
                this.globalProfile = this._createDefaultProfile();
            }
            
            this.isInitialized = true;
            console.log('🎭 Enhanced Personality Engine initialized');
            
        } catch (error) {
            console.error('❌ Personality Engine initialization failed:', error);
            throw error;
        }
    }

    /**
     * Initialize storage manager
     */
    async _initializeStorage() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncStorageManager) {
            this.storageManager = globalScope.PersonaSyncStorageManager;
        } else {
            this.storageManager = new FallbackPersonalityStorage();
        }
        
        await this.storageManager.initialize();
    }

    /**
     * Load existing profiles from storage
     */
    async _loadProfiles() {
        try {
            // Load global profile
            const globalData = await this.storageManager.getGlobalProfile();
            if (globalData) {
                this.globalProfile = globalData;
            }
            
            // Load contact profiles
            const contactData = await this.storageManager.getContactProfiles();
            if (contactData) {
                this.contactProfiles = new Map(Object.entries(contactData));
            }
            
            // Load conversation profiles
            const conversationData = await this.storageManager.getConversationProfiles();
            if (conversationData) {
                this.conversationProfiles = new Map(Object.entries(conversationData));
            }
            
            console.log('📚 Personality profiles loaded');
            
        } catch (error) {
            console.warn('⚠️ Failed to load profiles:', error);
        }
    }

    /**
     * Get contact profile
     */
    async getProfile(contactId) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        let profile = this.contactProfiles.get(contactId);
        
        if (!profile) {
            // Create new profile based on global profile
            profile = this._createContactProfile(contactId);
            this.contactProfiles.set(contactId, profile);
        }
        
        return profile;
    }

    /**
     * Get global profile
     */
    async getGlobalProfile() {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        return this.globalProfile;
    }

    /**
     * Get conversation profile
     */
    async getConversationProfile(conversationId) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        return this.conversationProfiles.get(conversationId);
    }

    /**
     * Update contact profile with new data
     */
    async updateProfile(contactId, features) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        try {
            let profile = this.contactProfiles.get(contactId);
            
            if (!profile) {
                profile = this._createContactProfile(contactId);
                this.contactProfiles.set(contactId, profile);
            }
            
            // Update features with learning
            this._updateProfileFeatures(profile, features);
            
            // Update traits based on features
            this._updateProfileTraits(profile);
            
            // Update confidence
            this._updateProfileConfidence(profile);
            
            // Save to storage
            await this.storageManager.saveContactProfile(contactId, profile);
            
            console.log(`📝 Updated profile for ${contactId}`);
            
        } catch (error) {
            console.error(`❌ Failed to update profile for ${contactId}:`, error);
        }
    }

    /**
     * Update global profile
     */
    async updateGlobalProfile(features) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        try {
            // Update global profile with lower learning rate
            this._updateProfileFeatures(this.globalProfile, features, 0.05);
            
            // Update traits
            this._updateProfileTraits(this.globalProfile);
            
            // Save to storage
            await this.storageManager.saveGlobalProfile(this.globalProfile);
            
            console.log('🌍 Updated global personality profile');
            
        } catch (error) {
            console.error('❌ Failed to update global profile:', error);
        }
    }

    /**
     * Update profile features with learning
     */
    _updateProfileFeatures(profile, features, customLearningRate = null) {
        const learningRate = customLearningRate || this.learningRate;
        
        // Initialize features if needed
        if (!profile.features) {
            profile.features = this._createDefaultFeatures();
        }
        
        // Update each feature with weighted averaging
        Object.keys(features).forEach(key => {
            const currentValue = profile.features[key];
            const newValue = features[key];
            
            if (typeof currentValue === 'number' && typeof newValue === 'number') {
                // Numerical features - weighted average
                profile.features[key] = (currentValue * (1 - learningRate)) + (newValue * learningRate);
            } else if (typeof currentValue === 'object' && typeof newValue === 'object') {
                // Object features - update each property
                Object.keys(newValue).forEach(subKey => {
                    if (typeof currentValue[subKey] === 'number' && typeof newValue[subKey] === 'number') {
                        currentValue[subKey] = (currentValue[subKey] * (1 - learningRate)) + (newValue[subKey] * learningRate);
                    } else {
                        currentValue[subKey] = newValue[subKey];
                    }
                });
            } else {
                // Categorical features - direct update with confidence
                profile.features[key] = newValue;
            }
        });
        
        // Update sample count
        profile.sampleCount = (profile.sampleCount || 0) + 1;
        profile.lastUpdated = Date.now();
    }

    /**
     * Update profile traits based on features
     */
    _updateProfileTraits(profile) {
        const features = profile.features;
        
        if (!profile.traits) {
            profile.traits = {};
        }
        
        // Update tone based on formality and slang
        if (features.formalityScore !== undefined) {
            if (features.formalityScore > 0.7) {
                profile.traits.tone = 'formal';
            } else if (features.formalityScore > 0.5) {
                profile.traits.tone = 'professional';
            } else if (features.slangUsage > 0.3) {
                profile.traits.tone = 'casual';
            } else {
                profile.traits.tone = 'friendly';
            }
        }
        
        // Update formality
        if (features.formalityScore !== undefined) {
            profile.traits.formality = Math.max(0, Math.min(1, features.formalityScore));
        }
        
        // Update emoji usage
        if (features.emojiFrequency !== undefined) {
            if (features.emojiFrequency > 0.2) {
                profile.traits.emojiUsage = 'high';
            } else if (features.emojiFrequency > 0.1) {
                profile.traits.emojiUsage = 'moderate';
            } else {
                profile.traits.emojiUsage = 'low';
            }
        }
        
        // Update length preference
        if (features.sentenceLength !== undefined) {
            if (features.sentenceLength < 6) {
                profile.traits.lengthPreference = 'short';
            } else if (features.sentenceLength > 12) {
                profile.traits.lengthPreference = 'long';
            } else {
                profile.traits.lengthPreference = 'medium';
            }
        }
        
        // Update humor based on emoji and slang
        if (features.emojiFrequency !== undefined && features.slangUsage !== undefined) {
            const humorScore = (features.emojiFrequency * 0.5) + (features.slangUsage * 0.5);
            if (humorScore > 0.4) {
                profile.traits.humor = 'high';
            } else if (humorScore > 0.2) {
                profile.traits.humor = 'moderate';
            } else {
                profile.traits.humor = 'low';
            }
        }
        
        // Update slang usage
        if (features.slangUsage !== undefined) {
            if (features.slangUsage > 0.3) {
                profile.traits.slang = 'high';
            } else if (features.slangUsage > 0.1) {
                profile.traits.slang = 'moderate';
            } else {
                profile.traits.slang = 'low';
            }
        }
        
        // Update punctuation style
        if (features.punctuationHabits !== undefined) {
            const habits = features.punctuationHabits;
            const expressiveness = (habits.exclamationUsage || 0) + (habits.ellipsisUsage || 0);
            
            if (expressiveness > 0.15) {
                profile.traits.punctuation = 'expressive';
            } else if (expressiveness < 0.05) {
                profile.traits.punctuation = 'minimal';
            } else {
                profile.traits.punctuation = 'normal';
            }
        }
        
        // Update response speed
        if (features.responseDelay !== undefined) {
            profile.traits.responseSpeed = Math.max(1000, Math.min(30000, features.responseDelay));
        }
    }

    /**
     * Update profile confidence
     */
    _updateProfileConfidence(profile) {
        const sampleCount = profile.sampleCount || 0;
        
        // Confidence increases with sample count, but caps at 0.95
        const maxConfidence = 0.95;
        const confidenceGrowthRate = 0.1;
        
        profile.confidence = Math.min(maxConfidence, sampleCount * confidenceGrowthRate);
    }

    /**
     * Create default profile
     */
    _createDefaultProfile() {
        return {
            traits: {
                tone: 'friendly',
                formality: 0.5,
                emojiUsage: 'moderate',
                lengthPreference: 'medium',
                humor: 'moderate',
                slang: 'low',
                punctuation: 'normal',
                responseSpeed: 5000
            },
            features: this._createDefaultFeatures(),
            confidence: 0.3,
            sampleCount: 0,
            createdAt: Date.now(),
            lastUpdated: Date.now()
        };
    }

    /**
     * Create contact profile
     */
    _createContactProfile(contactId) {
        const profile = this._createDefaultProfile();
        profile.contactId = contactId;
        profile.type = 'contact';
        
        // Inherit from global profile initially
        if (this.globalProfile) {
            profile.traits = { ...this.globalProfile.traits };
            profile.features = { ...this.globalProfile.features };
        }
        
        return profile;
    }

    /**
     * Create default features
     */
    _createDefaultFeatures() {
        return {
            sentenceLength: 8.0,
            emojiFrequency: 0.15,
            formalityScore: 0.5,
            slangUsage: 0.1,
            responseDelay: 5000,
            punctuationHabits: {
                exclamationUsage: 0.05,
                questionUsage: 0.1,
                periodUsage: 0.8,
                ellipsisUsage: 0.02
            },
            wordChoice: {
                complexity: 0.5,
                variety: 0.5,
                sentiment: 0.1
            }
        };
    }

    /**
     * Extract personality features from message
     */
    extractFeatures(messageData) {
        const message = messageData.message;
        const features = {};
        
        // Sentence length
        features.sentenceLength = this._calculateSentenceLength(message);
        
        // Emoji frequency
        features.emojiFrequency = this._calculateEmojiFrequency(message);
        
        // Formality score
        features.formalityScore = this._calculateFormalityScore(message);
        
        // Slang usage
        features.slangUsage = this._calculateSlangUsage(message);
        
        // Response delay
        features.responseDelay = messageData.responseDelay || 5000;
        
        // Punctuation habits
        features.punctuationHabits = this._analyzePunctuation(message);
        
        // Word choice
        features.wordChoice = this._analyzeWordChoice(message);
        
        return features;
    }

    /**
     * Calculate sentence length
     */
    _calculateSentenceLength(message) {
        const sentences = message.split(/[.!?]+/).filter(s => s.trim().length > 0);
        if (sentences.length === 0) return 0;
        
        const totalWords = sentences.reduce((sum, sentence) => {
            return sum + sentence.trim().split(/\s+/).length;
        }, 0);
        
        return totalWords / sentences.length;
    }

    /**
     * Calculate emoji frequency
     */
    _calculateEmojiFrequency(message) {
        const emojiRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
        const emojis = message.match(emojiRegex) || [];
        const words = message.split(/\s+/).length;
        
        return words > 0 ? emojis.length / words : 0;
    }

    /**
     * Calculate formality score
     */
    _calculateFormalityScore(message) {
        const formalWords = ['please', 'thank', 'regards', 'sincerely', 'appreciate', 'would', 'could'];
        const informalWords = ['hey', 'yo', 'sup', 'lol', 'omg', 'btw', 'gonna', 'wanna'];
        
        const formalCount = formalWords.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const informalCount = informalWords.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const totalIndicators = formalCount + informalCount;
        if (totalIndicators === 0) return 0.5;
        
        return formalCount / totalIndicators;
    }

    /**
     * Calculate slang usage
     */
    _calculateSlangUsage(message) {
        const slangWords = [
            'gonna', 'wanna', 'kinda', 'sorta', 'yeah', 'nah', 'lol', 'lmao', 
            'tbh', 'ngl', 'fr', 'btw', 'imo', 'imho', 'smh', 'fyi', 'np'
        ];
        
        const words = message.toLowerCase().split(/\s+/);
        const slangCount = slangWords.filter(word => words.includes(word)).length;
        
        return words.length > 0 ? slangCount / words.length : 0;
    }

    /**
     * Analyze punctuation habits
     */
    _analyzePunctuation(message) {
        const length = message.length;
        
        return {
            exclamationUsage: (message.match(/!/g) || []).length / length,
            questionUsage: (message.match(/\?/g) || []).length / length,
            periodUsage: (message.match(/\./g) || []).length / length,
            ellipsisUsage: (message.match(/\.\.\./g) || []).length / length,
            commaUsage: (message.match(/,/g) || []).length / length
        };
    }

    /**
     * Analyze word choice
     */
    _analyzeWordChoice(message) {
        const words = message.split(/\s+/);
        
        // Word complexity (average word length)
        const avgWordLength = words.reduce((sum, word) => sum + word.length, 0) / words.length;
        const complexity = Math.min(1, avgWordLength / 8);
        
        // Word variety (unique words ratio)
        const uniqueWords = new Set(words.map(w => w.toLowerCase()));
        const variety = uniqueWords.size / words.length;
        
        // Sentiment (simple positive/negative word ratio)
        const positiveWords = ['good', 'great', 'awesome', 'happy', 'love', 'excellent', 'wonderful'];
        const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'horrible', 'disgusting'];
        
        const positiveCount = positiveWords.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const negativeCount = negativeWords.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const sentiment = (positiveCount - negativeCount) / words.length;
        
        return {
            complexity,
            variety,
            sentiment
        };
    }

    /**
     * Get personality similarity score
     */
    getSimilarity(profile1, profile2) {
        if (!profile1 || !profile2) return 0;
        
        let similarity = 0;
        let weightSum = 0;
        
        // Compare traits
        Object.keys(this.dimensions).forEach(dimension => {
            const value1 = profile1.traits[dimension];
            const value2 = profile2.traits[dimension];
            
            if (value1 !== undefined && value2 !== undefined) {
                if (typeof value1 === 'number' && typeof value2 === 'number') {
                    // Numerical comparison
                    const diff = Math.abs(value1 - value2);
                    const maxRange = this.dimensions[dimension].max - this.dimensions[dimension].min || 1;
                    similarity += (1 - diff / maxRange) * 0.5;
                } else if (Array.isArray(this.dimensions[dimension])) {
                    // Categorical comparison
                    similarity += value1 === value2 ? 1 : 0;
                }
                weightSum += 1;
            }
        });
        
        // Compare features
        if (profile1.features && profile2.features) {
            Object.keys(profile1.features).forEach(feature => {
                const value1 = profile1.features[feature];
                const value2 = profile2.features[feature];
                
                if (value1 !== undefined && value2 !== undefined) {
                    if (typeof value1 === 'number' && typeof value2 === 'number') {
                        const diff = Math.abs(value1 - value2);
                        const maxRange = Math.max(value1, value2) || 1;
                        similarity += (1 - diff / maxRange) * this.featureWeights[feature] || 0.1;
                    }
                    weightSum += this.featureWeights[feature] || 0.1;
                }
            });
        }
        
        return weightSum > 0 ? similarity / weightSum : 0;
    }

    /**
     * Get learning statistics
     */
    getLearningStats() {
        const totalSamples = Array.from(this.contactProfiles.values())
            .reduce((sum, profile) => sum + (profile.sampleCount || 0), 0);
        
        const avgConfidence = Array.from(this.contactProfiles.values())
            .reduce((sum, profile) => sum + (profile.confidence || 0), 0) / Math.max(1, this.contactProfiles.size);
        
        return {
            totalContacts: this.contactProfiles.size,
            totalConversations: this.conversationProfiles.size,
            totalSamples,
            avgConfidence,
            globalConfidence: this.globalProfile?.confidence || 0,
            learningRate: this.learningRate,
            minSamplesForLearning: this.minSamplesForLearning
        };
    }

    /**
     * Export profiles for backup
     */
    async exportProfiles() {
        const exportData = {
            globalProfile: this.globalProfile,
            contactProfiles: Object.fromEntries(this.contactProfiles),
            conversationProfiles: Object.fromEntries(this.conversationProfiles),
            metadata: {
                exportedAt: Date.now(),
                version: '1.0',
                stats: this.getLearningStats()
            }
        };
        
        return exportData;
    }

    /**
     * Import profiles from backup
     */
    async importProfiles(importData) {
        try {
            if (importData.globalProfile) {
                this.globalProfile = importData.globalProfile;
                await this.storageManager.saveGlobalProfile(this.globalProfile);
            }
            
            if (importData.contactProfiles) {
                this.contactProfiles = new Map(Object.entries(importData.contactProfiles));
                for (const [contactId, profile] of this.contactProfiles) {
                    await this.storageManager.saveContactProfile(contactId, profile);
                }
            }
            
            if (importData.conversationProfiles) {
                this.conversationProfiles = new Map(Object.entries(importData.conversationProfiles));
                for (const [conversationId, profile] of this.conversationProfiles) {
                    await this.storageManager.saveConversationProfile(conversationId, profile);
                }
            }
            
            console.log('📥 Personality profiles imported successfully');
            
        } catch (error) {
            console.error('❌ Failed to import profiles:', error);
            throw error;
        }
    }

    /**
     * Reset all profiles
     */
    async resetProfiles() {
        this.globalProfile = this._createDefaultProfile();
        this.contactProfiles.clear();
        this.conversationProfiles.clear();
        
        await this.storageManager.clearAllProfiles();
        await this.storageManager.saveGlobalProfile(this.globalProfile);
        
        console.log('🔄 All personality profiles reset');
    }

    /**
     * Get global scope
     */
    _getGlobalScope() {
        return (typeof self !== 'undefined' && 
            (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
            ? self : (typeof window !== 'undefined' ? window : globalThis);
    }

    /**
     * Destroy the personality engine
     */
    async destroy() {
        // Save current state
        if (this.storageManager) {
            await this.storageManager.saveGlobalProfile(this.globalProfile);
        }
        
        // Clear references
        this.globalProfile = null;
        this.contactProfiles.clear();
        this.conversationProfiles.clear();
        this.storageManager = null;
        
        this.isInitialized = false;
        console.log('🗑️ Enhanced Personality Engine destroyed');
    }
}

// Fallback storage implementation
class FallbackPersonalityStorage {
    async initialize() {
        this.storage = new Map();
    }

    async getGlobalProfile() {
        return this.storage.get('global');
    }

    async saveGlobalProfile(profile) {
        this.storage.set('global', profile);
    }

    async getContactProfiles() {
        const contacts = {};
        for (const [key, value] of this.storage) {
            if (key.startsWith('contact:')) {
                contacts[key.replace('contact:', '')] = value;
            }
        }
        return contacts;
    }

    async saveContactProfile(contactId, profile) {
        this.storage.set(`contact:${contactId}`, profile);
    }

    async getConversationProfiles() {
        const conversations = {};
        for (const [key, value] of this.storage) {
            if (key.startsWith('conversation:')) {
                conversations[key.replace('conversation:', '')] = value;
            }
        }
        return conversations;
    }

    async saveConversationProfile(conversationId, profile) {
        this.storage.set(`conversation:${conversationId}`, profile);
    }

    async clearAllProfiles() {
        this.storage.clear();
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.EnhancedPersonalityEngine = EnhancedPersonalityEngine;
        console.log('PersonaSync AI: Enhanced Personality Engine loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = EnhancedPersonalityEngine;
    }
})();
