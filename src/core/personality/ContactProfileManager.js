/**
 * Contact Profile Manager
 * Manages per-contact personality profiles with category-based adaptation
 */

class ContactProfileManager {
    constructor() {
        this.profiles = new Map(); // contactId -> profile
        this.categoryTemplates = this.initializeCategoryTemplates();
        this.db = null;
        this.isInitialized = false;
        this.CACHE_EXPIRY_MS = 300000; // 5 minutes cache
        this.DEFAULT_CATEGORY = 'other';
    }

    /**
     * Initialize the contact profile manager
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Initialize database connection
            this.db = await this.openDatabase();

            // Load existing profiles from IndexedDB
            await this.loadProfilesFromDB();

            this.isInitialized = true;
            console.log('ContactProfileManager: Initialized successfully');
        } catch (error) {
            console.error('ContactProfileManager: Initialization failed:', error);
            // Fallback to memory-only mode
            this.isInitialized = true;
        }
    }

    /**
     * Open IndexedDB database
     */
    async openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('PersonaSyncContactProfiles', 1);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Create object store for contact profiles
                if (!db.objectStoreNames.contains('contactProfiles')) {
                    const store = db.createObjectStore('contactProfiles', { keyPath: 'contactId' });

                    // Create indexes for efficient querying
                    store.createIndex('category', 'category', { unique: false });
                    store.createIndex('platform', 'platform', { unique: false });
                    store.createIndex('lastUpdated', 'lastUpdated', { unique: false });
                    store.createIndex('messageCount', 'messageCount', { unique: false });
                }

                // Create object store for profile statistics
                if (!db.objectStoreNames.contains('profileStats')) {
                    const statsStore = db.createObjectStore('profileStats', { keyPath: 'contactId' });
                    statsStore.createIndex('totalMessages', 'totalMessages', { unique: false });
                    statsStore.createIndex('avgResponseTime', 'avgResponseTime', { unique: false });
                    statsStore.createIndex('lastInteraction', 'lastInteraction', { unique: false });
                }
            };
        });
    }

    /**
     * Initialize category templates
     */
    initializeCategoryTemplates() {
        return {
            friend: {
                name: 'Friend',
                description: 'Casual conversations with friends',
                traits: {
                    tone: 'casual',
                    formality: 'informal',
                    emojiUsage: 'high',
                    lengthPreference: 'medium',
                    responseStyle: 'friendly',
                    humorLevel: 'moderate',
                    slangUsage: 'moderate',
                    punctuationStyle: 'relaxed'
                },
                replyStyle: {
                    greeting: 'Hey! What\'s up?',
                    farewell: 'Talk to you later!',
                    agreement: 'Totally! 😊',
                    disagreement: 'Hmm, not sure about that...',
                    question: 'What do you think?',
                    excitement: 'That\'s awesome! 🎉',
                    sympathy: 'Oh no, that sucks 😔',
                    apology: 'My bad! Sorry about that'
                },
                adaptation: {
                    emojiPolicy: 'Use emojis freely and naturally',
                    toneHint: 'Be casual and friendly like talking to a friend',
                    lengthHint: 'Can be conversational and detailed',
                    styleHint: 'Use slang, abbreviations, and informal language naturally'
                }
            },
            family: {
                name: 'Family',
                description: 'Warm conversations with family members',
                traits: {
                    tone: 'warm',
                    formality: 'semi-formal',
                    emojiUsage: 'moderate',
                    lengthPreference: 'medium',
                    responseStyle: 'caring',
                    humorLevel: 'light',
                    slangUsage: 'low',
                    punctuationStyle: 'standard'
                },
                replyStyle: {
                    greeting: 'Hi! How are you doing?',
                    farewell: 'Take care! Love you!',
                    agreement: 'I agree with that.',
                    disagreement: 'I see your point, but...',
                    question: 'How about this?',
                    excitement: 'That\'s wonderful news!',
                    sympathy: 'I\'m so sorry to hear that.',
                    apology: 'I apologize for that.'
                },
                adaptation: {
                    emojiPolicy: 'Use warm, family-appropriate emojis',
                    toneHint: 'Be warm and caring, like family',
                    lengthHint: 'Be thoughtful and considerate',
                    styleHint: 'Use proper grammar but maintain warmth'
                }
            },
            work: {
                name: 'Work',
                description: 'Professional conversations with colleagues',
                traits: {
                    tone: 'professional',
                    formality: 'formal',
                    emojiUsage: 'minimal',
                    lengthPreference: 'concise',
                    responseStyle: 'professional',
                    humorLevel: 'minimal',
                    slangUsage: 'none',
                    punctuationStyle: 'strict'
                },
                replyStyle: {
                    greeting: 'Hello, how can I help you?',
                    farewell: 'Thank you for your time.',
                    agreement: 'I concur with that approach.',
                    disagreement: 'I have a different perspective on this.',
                    question: 'Could you clarify this point?',
                    excitement: 'That\'s excellent progress.',
                    sympathy: 'I understand your concerns.',
                    apology: 'I apologize for any inconvenience.'
                },
                adaptation: {
                    emojiPolicy: 'Use professional emojis sparingly (📋, 👍, ✅)',
                    toneHint: 'Be professional and respectful',
                    lengthHint: 'Be concise and to the point',
                    styleHint: 'Use proper grammar and formal language'
                }
            },
            other: {
                name: 'Other',
                description: 'Neutral conversations with unknown contacts',
                traits: {
                    tone: 'neutral',
                    formality: 'polite',
                    emojiUsage: 'low',
                    lengthPreference: 'short',
                    responseStyle: 'neutral',
                    humorLevel: 'low',
                    slangUsage: 'minimal',
                    punctuationStyle: 'standard'
                },
                replyStyle: {
                    greeting: 'Hello!',
                    farewell: 'Goodbye!',
                    agreement: 'I agree.',
                    disagreement: 'I see it differently.',
                    question: 'What do you mean?',
                    excitement: 'That\'s interesting.',
                    sympathy: 'I understand.',
                    apology: 'My apologies.'
                },
                adaptation: {
                    emojiPolicy: 'Use emojis occasionally and appropriately',
                    toneHint: 'Be polite and neutral',
                    lengthHint: 'Keep replies balanced and concise',
                    styleHint: 'Follow standard communication practices'
                }
            },
            legal: {
                name: 'Legal',
                description: 'Formal and precise legal communications',
                traits: {
                    tone: 'formal',
                    formality: 'strict',
                    emojiUsage: 'none',
                    lengthPreference: 'precise',
                    responseStyle: 'cautious',
                    humorLevel: 'none',
                    slangUsage: 'none',
                    punctuationStyle: 'strict'
                },
                replyStyle: {
                    greeting: 'Dear Sir/Madam,',
                    farewell: 'Yours sincerely,',
                    agreement: 'I acknowledge and agree to these terms.',
                    disagreement: 'I must formally disagree with this position.',
                    question: 'Could you please provide written clarification?',
                    excitement: 'I am satisfied with this resolution.',
                    sympathy: 'Your concerns have been noted.',
                    apology: 'We regret any misunderstandings.'
                },
                adaptation: {
                    emojiPolicy: 'NEVER use emojis in this context',
                    toneHint: 'Be extremely professional, precise, and cautious',
                    lengthHint: 'Be as precise and legally clear as possible',
                    styleHint: 'Use formal legal language and perfect grammar'
                }
            },
            sensitive: {
                name: 'Sensitive',
                description: 'Private or high-stakes sensitive conversations',
                traits: {
                    tone: 'serious',
                    formality: 'formal',
                    emojiUsage: 'minimal',
                    lengthPreference: 'concise',
                    responseStyle: 'reserved',
                    humorLevel: 'none',
                    slangUsage: 'none',
                    punctuationStyle: 'standard'
                },
                replyStyle: {
                    greeting: 'Hello.',
                    farewell: 'Talk soon.',
                    agreement: 'I understand and agree.',
                    disagreement: 'I don\'t think that\'s appropriate.',
                    question: 'Can we discuss this privately?',
                    excitement: 'This is significant news.',
                    sympathy: 'I am sorry you are going through this.',
                    apology: 'I apologize for the situation.'
                },
                adaptation: {
                    emojiPolicy: 'Use only the most neutral emojis sparingly',
                    toneHint: 'Be serious, reserved, and respectful',
                    lengthHint: 'Keep messages brief and to the point',
                    styleHint: 'Maintain professional distance and clarity'
                }
            }
        };
    }

    /**
     * Get or create a contact profile
     */
    async getOrCreateProfile(contactId, platform, contactName = null) {
        await this.initialize();

        let profile = this.profiles.get(contactId);

        if (!profile) {
            // Try to load from database first
            profile = await this.loadProfileFromDB(contactId);

            if (!profile) {
                // Create new profile
                profile = await this.createNewProfile(contactId, platform, contactName);
            }

            // Cache in memory
            this.profiles.set(contactId, profile);
        }

        return profile;
    }

    /**
     * Create a new contact profile
     */
    async createNewProfile(contactId, platform, contactName = null) {
        const now = Date.now();

        // Auto-categorize based on contact name and platform
        const category = this.autoCategorizeContact(contactName, platform);
        const template = this.categoryTemplates[category];

        const profile = {
            contactId,
            platform,
            contactName: contactName || 'Unknown',
            category,
            traits: { ...template.traits },
            replyStyle: { ...template.replyStyle },
            adaptation: { ...template.adaptation },
            statistics: {
                messageCount: 0,
                totalMessages: 0,
                avgResponseTime: 0,
                lastInteraction: now,
                firstInteraction: now,
                moodHistory: [],
                responseHistory: []
            },
            preferences: {
                customTone: null,
                customEmojiUsage: null,
                customLength: null,
                overrides: {}
            },
            learning: {
                adaptationScore: 0.5,
                confidenceLevel: 0.5,
                lastUpdated: now,
                updateCount: 0
            },
            createdAt: now,
            updatedAt: now
        };

        // Save to database
        await this.saveProfileToDB(profile);

        console.log(`ContactProfileManager: Created new profile for ${contactName || contactId} (${category})`);
        return profile;
    }

    /**
     * Auto-categorize contact based on name and platform
     */
    autoCategorizeContact(contactName, platform) {
        if (!contactName) {
            return this.DEFAULT_CATEGORY;
        }

        const name = contactName.toLowerCase();

        // Family indicators
        const familyIndicators = [
            'mom', 'dad', 'mother', 'father', 'brother', 'sister', 'son', 'daughter',
            'uncle', 'aunt', 'cousin', 'grandma', 'grandpa', 'grandmother', 'grandfather',
            'hubby', 'wife', 'spouse', 'partner', 'boyfriend', 'girlfriend'
        ];

        // Work indicators
        const workIndicators = [
            'boss', 'manager', 'supervisor', 'director', 'ceo', 'cto', 'cfo',
            'colleague', 'coworker', 'team', 'department', 'office', 'company',
            'client', 'customer', 'vendor', 'supplier', 'hr', 'it', 'support'
        ];

        // Friend indicators (default for most personal contacts)
        const friendIndicators = [
            'friend', 'buddy', 'pal', 'mate', 'homie', 'dude', 'bro', 'sis'
        ];

        // Check family indicators first
        if (familyIndicators.some(indicator => name.includes(indicator))) {
            return 'family';
        }

        // Check work indicators
        if (workIndicators.some(indicator => name.includes(indicator))) {
            return 'work';
        }

        // Check friend indicators
        if (friendIndicators.some(indicator => name.includes(indicator))) {
            return 'friend';
        }

        // Platform-based categorization
        if (platform === 'linkedin' || platform === 'slack') {
            return 'work';
        }

        if (platform === 'instagram' || platform === 'facebook') {
            return 'friend';
        }

        // Default to other
        return this.DEFAULT_CATEGORY;
    }

    /**
     * Update contact profile based on interaction
     */
    async updateProfile(contactId, interactionData) {
        await this.initialize();

        let profile = this.profiles.get(contactId);
        if (!profile) {
            profile = await this.getOrCreateProfile(contactId, interactionData.platform, interactionData.contactName);
        }

        const now = Date.now();

        // Update statistics
        profile.statistics.messageCount++;
        profile.statistics.totalMessages++;
        profile.statistics.lastInteraction = now;

        // Update response time if available
        if (interactionData.responseTime) {
            const currentAvg = profile.statistics.avgResponseTime;
            const newAvg = (currentAvg * (profile.statistics.messageCount - 1) + interactionData.responseTime) / profile.statistics.messageCount;
            profile.statistics.avgResponseTime = newAvg;
        }

        // Update mood history
        if (interactionData.mood) {
            profile.statistics.moodHistory.push({
                mood: interactionData.mood,
                confidence: interactionData.moodConfidence || 0.5,
                timestamp: now
            });

            // Keep only last 50 mood entries
            if (profile.statistics.moodHistory.length > 50) {
                profile.statistics.moodHistory = profile.statistics.moodHistory.slice(-50);
            }
        }

        // Update response history
        if (interactionData.response) {
            profile.statistics.responseHistory.push({
                response: interactionData.response,
                length: interactionData.response.length,
                timestamp: now,
                mood: interactionData.mood
            });

            // Keep only last 100 response entries
            if (profile.statistics.responseHistory.length > 100) {
                profile.statistics.responseHistory = profile.statistics.responseHistory.slice(-100);
            }
        }

        // Adaptive learning
        await this.adaptProfile(profile, interactionData);

        // Update timestamps
        profile.updatedAt = now;
        profile.learning.lastUpdated = now;
        profile.learning.updateCount++;

        // Save to database and cache
        await this.saveProfileToDB(profile);
        this.profiles.set(contactId, profile);

        return profile;
    }

    /**
     * Adapt profile based on interaction patterns
     */
    async adaptProfile(profile, interactionData) {
        const learning = profile.learning;

        // Adapt based on user feedback or patterns
        if (interactionData.userFeedback) {
            this.applyUserFeedback(profile, interactionData.userFeedback);
        }

        // Adapt based on response patterns
        if (profile.statistics.responseHistory.length >= 10) {
            this.analyzeResponsePatterns(profile);
        }

        // Adapt based on mood patterns
        if (profile.statistics.moodHistory.length >= 20) {
            this.analyzeMoodPatterns(profile);
        }

        // Update learning confidence
        const totalInteractions = profile.statistics.totalMessages;
        if (totalInteractions > 0) {
            learning.confidenceLevel = Math.min(0.9, 0.5 + (totalInteractions / 100) * 0.4);
        }
    }

    /**
     * Apply user feedback to profile
     */
    applyUserFeedback(profile, feedback) {
        const { type, adjustment } = feedback;

        switch (type) {
            case 'tone':
                if (adjustment === 'more_formal') {
                    profile.traits.formality = Math.min(1.0, profile.traits.formality + 0.1);
                } else if (adjustment === 'more_casual') {
                    profile.traits.formality = Math.max(0.0, profile.traits.formality - 0.1);
                }
                break;

            case 'emoji':
                if (adjustment === 'more_emojis') {
                    profile.traits.emojiUsage = Math.min(1.0, profile.traits.emojiUsage + 0.1);
                } else if (adjustment === 'fewer_emojis') {
                    profile.traits.emojiUsage = Math.max(0.0, profile.traits.emojiUsage - 0.1);
                }
                break;

            case 'length':
                if (adjustment === 'longer') {
                    profile.traits.lengthPreference = Math.min(1.0, profile.traits.lengthPreference + 0.1);
                } else if (adjustment === 'shorter') {
                    profile.traits.lengthPreference = Math.max(0.0, profile.traits.lengthPreference - 0.1);
                }
                break;
        }

        profile.learning.adaptationScore = Math.min(1.0, profile.learning.adaptationScore + 0.05);
    }

    /**
     * Analyze response patterns
     */
    analyzeResponsePatterns(profile) {
        const responses = profile.statistics.responseHistory;

        // Calculate average response length
        const avgLength = responses.reduce((sum, r) => sum + r.length, 0) / responses.length;

        // Adjust length preference based on patterns
        if (avgLength > 100) {
            profile.traits.lengthPreference = Math.min(1.0, profile.traits.lengthPreference + 0.05);
        } else if (avgLength < 20) {
            profile.traits.lengthPreference = Math.max(0.0, profile.traits.lengthPreference - 0.05);
        }

        // Calculate emoji usage
        const emojiResponses = responses.filter(r => /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]/u.test(r.response));
        const emojiRatio = emojiResponses.length / responses.length;

        if (emojiRatio > 0.3) {
            profile.traits.emojiUsage = Math.min(1.0, profile.traits.emojiUsage + 0.05);
        } else if (emojiRatio < 0.05) {
            profile.traits.emojiUsage = Math.max(0.0, profile.traits.emojiUsage - 0.05);
        }
    }

    /**
     * Analyze mood patterns
     */
    analyzeMoodPatterns(profile) {
        const moods = profile.statistics.moodHistory;

        // Calculate mood distribution
        const moodCounts = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        moods.forEach(m => {
            if (moodCounts[m.mood] !== undefined) {
                moodCounts[m.mood]++;
            }
        });

        const totalMoods = Object.values(moodCounts).reduce((sum, count) => sum + count, 0);

        // Adjust tone based on dominant mood
        const dominantMood = Object.keys(moodCounts).reduce((a, b) =>
            moodCounts[a] > moodCounts[b] ? a : b
        );

        if (dominantMood === 'happy' && moodCounts.happy / totalMoods > 0.6) {
            profile.traits.tone = 'casual';
            profile.traits.humorLevel = Math.min(1.0, profile.traits.humorLevel + 0.1);
        } else if (dominantMood === 'serious' && moodCounts.serious / totalMoods > 0.6) {
            profile.traits.tone = 'formal';
            profile.traits.humorLevel = Math.max(0.0, profile.traits.humorLevel - 0.1);
        }
    }

    /**
     * Get reply adaptation for contact
     */
    getReplyAdaptation(contactId) {
        const profile = this.profiles.get(contactId);
        if (!profile) {
            return this.categoryTemplates[this.DEFAULT_CATEGORY].adaptation;
        }

        // Apply custom overrides if any
        let adaptation = { ...profile.adaptation };

        if (profile.preferences.customTone) {
            adaptation.toneHint = profile.preferences.customTone;
        }

        if (profile.preferences.customEmojiUsage) {
            adaptation.emojiPolicy = profile.preferences.customEmojiUsage;
        }

        if (profile.preferences.customLength) {
            adaptation.lengthHint = profile.preferences.customLength;
        }

        return adaptation;
    }

    /**
     * Get contact statistics
     */
    getContactStats(contactId) {
        const profile = this.profiles.get(contactId);
        if (!profile) {
            return null;
        }

        return {
            contactId: profile.contactId,
            contactName: profile.contactName,
            category: profile.category,
            messageCount: profile.statistics.messageCount,
            totalMessages: profile.statistics.totalMessages,
            avgResponseTime: profile.statistics.avgResponseTime,
            lastInteraction: profile.statistics.lastInteraction,
            adaptationScore: profile.learning.adaptationScore,
            confidenceLevel: profile.learning.confidenceLevel
        };
    }

    /**
     * Get all profiles by category
     */
    getProfilesByCategory(category) {
        const profiles = [];

        for (const [contactId, profile] of this.profiles.entries()) {
            if (profile.category === category) {
                profiles.push({
                    contactId,
                    contactName: profile.contactName,
                    platform: profile.platform,
                    ...profile.statistics,
                    traits: profile.traits
                });
            }
        }

        return profiles;
    }

    /**
     * Update contact category
     */
    async updateContactCategory(contactId, newCategory) {
        const profile = this.profiles.get(contactId);
        if (!profile) {
            throw new Error(`Profile not found for contact: ${contactId}`);
        }

        const oldCategory = profile.category;
        profile.category = newCategory;

        // Apply new category template
        const template = this.categoryTemplates[newCategory];
        profile.traits = { ...template.traits, ...profile.traits };
        profile.replyStyle = { ...template.replyStyle };
        profile.adaptation = { ...template.adaptation };

        // Save changes
        profile.updatedAt = Date.now();
        await this.saveProfileToDB(profile);
        this.profiles.set(contactId, profile);

        console.log(`ContactProfileManager: Updated ${profile.contactName} from ${oldCategory} to ${newCategory}`);
        return profile;
    }

    /**
     * Save profile to IndexedDB
     */
    async saveProfileToDB(profile) {
        if (!this.db) return;

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['contactProfiles'], 'readwrite');
            const store = transaction.objectStore('contactProfiles');

            const request = store.put(profile);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    /**
     * Load profile from IndexedDB
     */
    async loadProfileFromDB(contactId) {
        if (!this.db) return null;

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['contactProfiles'], 'readonly');
            const store = transaction.objectStore('contactProfiles');

            const request = store.get(contactId);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result || null);
        });
    }

    /**
     * Load all profiles from IndexedDB
     */
    async loadProfilesFromDB() {
        if (!this.db) return;

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['contactProfiles'], 'readonly');
            const store = transaction.objectStore('contactProfiles');

            const request = store.getAll();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const profiles = request.result || [];
                profiles.forEach(profile => {
                    this.profiles.set(profile.contactId, profile);
                });
                resolve();
            };
        });
    }

    /**
     * Export profiles for backup
     */
    async exportProfiles() {
        await this.initialize();

        const profiles = [];
        for (const [contactId, profile] of this.profiles.entries()) {
            profiles.push({
                ...profile,
                exportedAt: Date.now()
            });
        }

        return profiles;
    }

    /**
     * Import profiles from backup
     */
    async importProfiles(profiles) {
        await this.initialize();

        for (const profileData of profiles) {
            const { exportedAt, ...profile } = profileData;

            // Update timestamps
            profile.updatedAt = Date.now();
            profile.learning.lastUpdated = Date.now();

            // Save to database and cache
            await this.saveProfileToDB(profile);
            this.profiles.set(profile.contactId, profile);
        }

        console.log(`ContactProfileManager: Imported ${profiles.length} profiles`);
    }

    /**
     * Get manager statistics
     */
    getStats() {
        const categoryStats = {};

        for (const category of Object.keys(this.categoryTemplates)) {
            categoryStats[category] = this.getProfilesByCategory(category).length;
        }

        return {
            totalProfiles: this.profiles.size,
            categoryBreakdown: categoryStats,
            isInitialized: this.isInitialized,
            hasDatabase: !!this.db
        };
    }

    /**
     * Reset all profiles (for testing)
     */
    async reset() {
        console.log('ContactProfileManager: Resetting all profiles');

        this.profiles.clear();

        if (this.db) {
            // Clear database
            return new Promise((resolve, reject) => {
                const transaction = this.db.transaction(['contactProfiles'], 'readwrite');
                const store = transaction.objectStore('contactProfiles');

                const request = store.clear();

                request.onerror = () => reject(request.error);
                request.onsuccess = () => resolve();
            });
        }
    }
}

// Export for use in ReplyService and other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncContactProfileManager = ContactProfileManager;
        console.log('PersonaSync AI: Contact Profile Manager loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ContactProfileManager;
    }
})();
