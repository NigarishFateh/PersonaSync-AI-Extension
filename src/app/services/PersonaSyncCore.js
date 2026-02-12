/**
 * PersonaSync AI Core System
 * Main orchestrator that bridges the gap between components and delivers true personality-aware AI
 */

class PersonaSyncCore {
    constructor() {
        this.isInitialized = false;
        this.isEnabled = false;
        this.currentPlatform = null;
        this.activeConversation = null;
        
        // Core components
        this.messageDetector = null;
        this.personalityEngine = null;
        this.replyGenerator = null;
        this.humanizationEngine = null;
        this.domInjector = null;
        this.storageManager = null;
        
        // Performance metrics
        this.metrics = {
            messagesProcessed: 0,
            repliesGenerated: 0,
            personalityAccuracy: 0,
            responseTime: 0,
            errors: 0
        };
        
        // Event listeners
        this.eventListeners = new Map();
        
        // Initialization promises
        this.initPromise = null;
    }

    /**
     * Initialize the core system
     */
    async initialize() {
        if (this.isInitialized) return;
        
        if (this.initPromise) {
            return this.initPromise;
        }

        this.initPromise = this._performInitialization();
        return this.initPromise;
    }

    async _performInitialization() {
        try {
            console.log('🤖 PersonaSync Core: Starting initialization...');
            
            // 1. Initialize storage manager
            await this._initializeStorage();
            
            // 2. Initialize personality engine
            await this._initializePersonalityEngine();
            
            // 3. Initialize message detector
            await this._initializeMessageDetector();
            
            // 4. Initialize reply generator
            await this._initializeReplyGenerator();
            
            // 5. Initialize humanization engine
            await this._initializeHumanizationEngine();
            
            // 6. Initialize DOM injector
            await this._initializeDOMInjector();
            
            // 7. Set up event handlers
            this._setupEventHandlers();
            
            // 8. Load user preferences
            await this._loadUserPreferences();
            
            this.isInitialized = true;
            console.log('✅ PersonaSync Core: Initialization complete');
            
            this.emit('core:initialized', { timestamp: Date.now() });
            
        } catch (error) {
            console.error('❌ PersonaSync Core: Initialization failed:', error);
            this.metrics.errors++;
            throw error;
        }
    }

    /**
     * Initialize storage manager
     */
    async _initializeStorage() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncStorageManager) {
            this.storageManager = new globalScope.PersonaSyncStorageManager();
        } else {
            // Fallback storage manager
            this.storageManager = new FallbackStorageManager();
        }
        
        await this.storageManager.initialize();
        console.log('📦 Storage manager initialized');
    }

    /**
     * Initialize personality engine
     */
    async _initializePersonalityEngine() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncContactProfileManager) {
            this.personalityEngine = new globalScope.PersonaSyncContactProfileManager();
        } else {
            // Enhanced personality engine
            this.personalityEngine = new EnhancedPersonalityEngine();
        }
        
        await this.personalityEngine.initialize();
        console.log('🎭 Personality engine initialized');
    }

    /**
     * Initialize message detector
     */
    async _initializeMessageDetector() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncMessageObserver) {
            this.messageDetector = new globalScope.PersonaSyncMessageObserver();
        } else {
            // Enhanced message detector
            this.messageDetector = new EnhancedMessageDetector();
        }
        
        await this.messageDetector.initialize();
        console.log('🔍 Message detector initialized');
    }

    /**
     * Initialize reply generator
     */
    async _initializeReplyGenerator() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.ReplyService) {
            this.replyGenerator = globalScope.ReplyService;
        } else {
            // Enhanced reply generator
            this.replyGenerator = new EnhancedReplyGenerator();
        }
        
        await this.replyGenerator.initialize();
        console.log('💬 Reply generator initialized');
    }

    /**
     * Initialize humanization engine
     */
    async _initializeHumanizationEngine() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncSmartDelayEngine) {
            this.humanizationEngine = new globalScope.PersonaSyncSmartDelayEngine();
        } else {
            // Enhanced humanization engine
            this.humanizationEngine = new EnhancedHumanizationEngine();
        }
        
        await this.humanizationEngine.initialize();
        console.log('🕐 Humanization engine initialized');
    }

    /**
     * Initialize DOM injector
     */
    async _initializeDOMInjector() {
        const globalScope = this._getGlobalScope();
        
        if (globalScope && globalScope.PersonaSyncDOMInjector) {
            this.domInjector = new globalScope.PersonaSyncDOMInjector();
        } else {
            // Enhanced DOM injector
            this.domInjector = new EnhancedDOMInjector();
        }
        
        await this.domInjector.initialize();
        console.log('🎯 DOM injector initialized');
    }

    /**
     * Set up event handlers
     */
    _setupEventHandlers() {
        // Message detection events
        this.messageDetector.on('message:received', this.handleIncomingMessage.bind(this));
        this.messageDetector.on('message:sent', this.handleOutgoingMessage.bind(this));
        
        // Platform detection
        this.messageDetector.on('platform:detected', this.handlePlatformDetection.bind(this));
        
        // Conversation events
        this.messageDetector.on('conversation:changed', this.handleConversationChange.bind(this));
        
        console.log('🔗 Event handlers set up');
    }

    /**
     * Load user preferences
     */
    async _loadUserPreferences() {
        try {
            const preferences = await this.storageManager.getUserPreferences();
            
            this.isEnabled = preferences.enabled || false;
            this.approvalMode = preferences.approvalMode || 'manual';
            this.personalitySettings = preferences.personality || {};
            
            console.log('⚙️ User preferences loaded');
        } catch (error) {
            console.warn('⚠️ Failed to load user preferences:', error);
            
            // Set defaults
            this.isEnabled = false;
            this.approvalMode = 'manual';
            this.personalitySettings = {};
        }
    }

    /**
     * Enable PersonaSync AI
     */
    async enable() {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        this.isEnabled = true;
        
        // Start message detection
        await this.messageDetector.start();
        
        // Update UI
        this._updateUIState('enabled');
        
        this.emit('core:enabled', { timestamp: Date.now() });
        console.log('✅ PersonaSync AI enabled');
    }

    /**
     * Disable PersonaSync AI
     */
    async disable() {
        this.isEnabled = false;
        
        // Stop message detection
        await this.messageDetector.stop();
        
        // Clear active conversation
        this.activeConversation = null;
        
        // Update UI
        this._updateUIState('disabled');
        
        this.emit('core:disabled', { timestamp: Date.now() });
        console.log('⏸️ PersonaSync AI disabled');
    }

    /**
     * Handle incoming message
     */
    async handleIncomingMessage(messageData) {
        if (!this.isEnabled) return;
        
        try {
            const startTime = performance.now();
            
            // Update metrics
            this.metrics.messagesProcessed++;
            
            // Extract conversation context
            const context = await this._extractConversationContext(messageData);
            
            // Get personality profile
            const personality = await this._getPersonalityProfile(messageData);
            
            // Generate reply suggestion
            const reply = await this._generateReply(messageData, context, personality);
            
            // Apply humanization
            const humanizedReply = await this._humanizeReply(reply, messageData);
            
            // Present to user
            await this._presentReply(humanizedReply, messageData);
            
            // Update metrics
            const endTime = performance.now();
            this.metrics.responseTime = endTime - startTime;
            this.metrics.repliesGenerated++;
            
            this.emit('reply:generated', {
                messageId: messageData.id,
                responseTime: this.metrics.responseTime,
                personality: personality.traits
            });
            
        } catch (error) {
            console.error('❌ Error handling incoming message:', error);
            this.metrics.errors++;
            this.emit('reply:error', { error: error.message, messageData });
        }
    }

    /**
     * Handle outgoing message (for learning)
     */
    async handleOutgoingMessage(messageData) {
        if (!this.isEnabled) return;
        
        try {
            // Update personality model
            await this._updatePersonalityModel(messageData);
            
            // Record response timing
            await this._recordResponseTiming(messageData);
            
            this.emit('personality:updated', { messageId: messageData.id });
            
        } catch (error) {
            console.error('❌ Error handling outgoing message:', error);
            this.metrics.errors++;
        }
    }

    /**
     * Handle platform detection
     */
    handlePlatformDetection(platformData) {
        this.currentPlatform = platformData.platform;
        
        // Configure platform-specific settings
        this._configurePlatformSettings(platformData);
        
        this.emit('platform:detected', platformData);
        console.log(`🌐 Platform detected: ${platformData.platform}`);
    }

    /**
     * Handle conversation change
     */
    async handleConversationChange(conversationData) {
        this.activeConversation = conversationData;
        
        // Load conversation-specific personality
        await this._loadConversationPersonality(conversationData);
        
        this.emit('conversation:changed', conversationData);
    }

    /**
     * Extract conversation context
     */
    async _extractConversationContext(messageData) {
        try {
            // Get recent messages
            const recentMessages = await this.storageManager.getRecentMessages(
                messageData.conversationId, 
                10
            );
            
            // Analyze conversation flow
            const context = {
                messages: recentMessages,
                intent: this._detectIntent(messageData),
                mood: this._detectMood(recentMessages),
                continuity: this._analyzeContinuity(recentMessages),
                urgency: this._detectUrgency(messageData)
            };
            
            return context;
        } catch (error) {
            console.warn('⚠️ Failed to extract context:', error);
            return { messages: [], intent: 'reply', mood: 'neutral' };
        }
    }

    /**
     * Get personality profile
     */
    async _getPersonalityProfile(messageData) {
        try {
            // Get contact-specific profile
            const contactProfile = await this.personalityEngine.getProfile(
                messageData.contactId || messageData.senderId
            );
            
            // Get global personality
            const globalProfile = await this.personalityEngine.getGlobalProfile();
            
            // Merge profiles
            const mergedProfile = this._mergeProfiles(contactProfile, globalProfile);
            
            return mergedProfile;
        } catch (error) {
            console.warn('⚠️ Failed to get personality profile:', error);
            
            // Return default profile
            return this._getDefaultPersonality();
        }
    }

    /**
     * Generate reply suggestion
     */
    async _generateReply(messageData, context, personality) {
        try {
            const replyData = {
                incomingMessage: messageData.message,
                context: context,
                personality: personality,
                platform: this.currentPlatform,
                conversationId: messageData.conversationId
            };
            
            const reply = await this.replyGenerator.generateReply(replyData);
            
            return reply;
        } catch (error) {
            console.error('❌ Failed to generate reply:', error);
            throw error;
        }
    }

    /**
     * Apply humanization to reply
     */
    async _humanizeReply(reply, messageData) {
        try {
            const humanizationData = {
                reply: reply.suggestion,
                personality: reply.personality,
                context: reply.context,
                platform: this.currentPlatform,
                messageLength: messageData.message.length
            };
            
            const humanizedReply = await this.humanizationEngine.humanize(humanizationData);
            
            return {
                ...reply,
                suggestion: humanizedReply.text,
                delay: humanizedReply.delay,
                typingPattern: humanizedReply.typingPattern
            };
        } catch (error) {
            console.warn('⚠️ Failed to humanize reply:', error);
            return reply; // Return original reply if humanization fails
        }
    }

    /**
     * Present reply to user
     */
    async _presentReply(reply, messageData) {
        try {
            // Create suggestion UI
            const suggestionData = {
                reply: reply.suggestion,
                explanation: reply.explanation,
                confidence: reply.confidence,
                approvalMode: this.approvalMode,
                delay: reply.delay,
                typingPattern: reply.typingPattern
            };
            
            await this.domInjector.injectSuggestion(suggestionData, messageData);
            
        } catch (error) {
            console.error('❌ Failed to present reply:', error);
            throw error;
        }
    }

    /**
     * Update personality model
     */
    async _updatePersonalityModel(messageData) {
        try {
            // Extract features from user's message
            const features = this._extractPersonalityFeatures(messageData);
            
            // Update contact profile
            await this.personalityEngine.updateProfile(
                messageData.contactId || messageData.senderId,
                features
            );
            
            // Update global profile
            await this.personalityEngine.updateGlobalProfile(features);
            
        } catch (error) {
            console.warn('⚠️ Failed to update personality model:', error);
        }
    }

    /**
     * Record response timing
     */
    async _recordResponseTiming(messageData) {
        try {
            const timingData = {
                conversationId: messageData.conversationId,
                platform: this.currentPlatform,
                incomingTimestamp: messageData.incomingTimestamp,
                outgoingTimestamp: messageData.timestamp,
                messageLength: messageData.message.length
            };
            
            await this.humanizationEngine.recordTiming(timingData);
            
        } catch (error) {
            console.warn('⚠️ Failed to record timing:', error);
        }
    }

    /**
     * Extract personality features from message
     */
    _extractPersonalityFeatures(messageData) {
        const message = messageData.message;
        const features = {
            sentenceLength: this._calculateAverageSentenceLength(message),
            emojiFrequency: this._calculateEmojiFrequency(message),
            formalityScore: this._calculateFormalityScore(message),
            slangUsage: this._calculateSlangUsage(message),
            punctuationHabits: this._analyzePunctuation(message),
            responseDelay: messageData.responseDelay || 0
        };
        
        return features;
    }

    /**
     * Calculate average sentence length
     */
    _calculateAverageSentenceLength(message) {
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
        const formalIndicators = ['please', 'thank', 'regards', 'sincerely', 'appreciate'];
        const informalIndicators = ['hey', 'yo', 'sup', 'lol', 'omg', 'btw'];
        
        const formalCount = formalIndicators.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const informalCount = informalIndicators.filter(word => 
            message.toLowerCase().includes(word)
        ).length;
        
        const totalIndicators = formalCount + informalCount;
        if (totalIndicators === 0) return 0.5; // neutral
        
        return formalCount / totalIndicators;
    }

    /**
     * Calculate slang usage
     */
    _calculateSlangUsage(message) {
        const slangWords = ['gonna', 'wanna', 'kinda', 'sorta', 'yeah', 'nah', 'lol', 'lmao', 'tbh', 'ngl'];
        const words = message.toLowerCase().split(/\s+/);
        
        const slangCount = slangWords.filter(word => words.includes(word)).length;
        
        return words.length > 0 ? slangCount / words.length : 0;
    }

    /**
     * Analyze punctuation habits
     */
    _analyzePunctuation(message) {
        const features = {
            exclamationUsage: (message.match(/!/g) || []).length / message.length,
            questionUsage: (message.match(/\?/g) || []).length / message.length,
            periodUsage: (message.match(/\./g) || []).length / message.length,
            ellipsisUsage: (message.match(/\.\.\./g) || []).length / message.length
        };
        
        return features;
    }

    /**
     * Detect message intent
     */
    _detectIntent(messageData) {
        const message = messageData.message.toLowerCase();
        
        if (message.includes('?')) return 'question';
        if (message.includes('help') || message.includes('urgent')) return 'request';
        if (message.match(/^(hi|hello|hey|yo)/)) return 'greeting';
        if (message.match(/^(bye|goodbye|see ya)/)) return 'farewell';
        
        return 'statement';
    }

    /**
     * Detect mood from recent messages
     */
    _detectMood(recentMessages) {
        // Simple mood detection based on message content
        const positiveWords = ['great', 'awesome', 'happy', 'love', 'excited', 'wonderful'];
        const negativeWords = ['sad', 'angry', 'frustrated', 'upset', 'disappointed', 'worried'];
        
        let positiveScore = 0;
        let negativeScore = 0;
        
        recentMessages.forEach(msg => {
            const text = msg.message.toLowerCase();
            positiveScore += positiveWords.filter(word => text.includes(word)).length;
            negativeScore += negativeWords.filter(word => text.includes(word)).length;
        });
        
        if (positiveScore > negativeScore) return 'positive';
        if (negativeScore > positiveScore) return 'negative';
        
        return 'neutral';
    }

    /**
     * Analyze conversation continuity
     */
    _analyzeContinuity(recentMessages) {
        if (recentMessages.length < 2) return 'new';
        
        const lastMessage = recentMessages[recentMessages.length - 1];
        const timeSinceLastMessage = Date.now() - lastMessage.timestamp;
        
        // If last message was within 5 minutes, it's ongoing
        if (timeSinceLastMessage < 5 * 60 * 1000) return 'ongoing';
        
        return 'resumed';
    }

    /**
     * Detect urgency
     */
    _detectUrgency(messageData) {
        const message = messageData.message.toLowerCase();
        const urgentWords = ['urgent', 'asap', 'immediately', 'now', 'quick', 'fast', 'help'];
        
        const urgencyScore = urgentWords.filter(word => message.includes(word)).length;
        
        return urgencyScore > 0 ? 'high' : 'normal';
    }

    /**
     * Merge personality profiles
     */
    _mergeProfiles(contactProfile, globalProfile) {
        const merged = {
            traits: { ...globalProfile.traits },
            features: { ...globalProfile.features },
            confidence: globalProfile.confidence
        };
        
        // Override with contact-specific traits if available
        if (contactProfile && contactProfile.traits) {
            Object.assign(merged.traits, contactProfile.traits);
            merged.confidence = Math.max(merged.confidence, contactProfile.confidence || 0);
        }
        
        return merged;
    }

    /**
     * Get default personality
     */
    _getDefaultPersonality() {
        return {
            traits: {
                tone: 'neutral',
                formality: 0.5,
                emojiUsage: 'moderate',
                lengthPreference: 'medium',
                humor: 'low',
                slang: 'low'
            },
            features: {
                sentenceLength: 8.0,
                emojiFrequency: 0.1,
                formalityScore: 0.5,
                slangUsage: 0.1,
                punctuationHabits: {
                    exclamationUsage: 0.05,
                    questionUsage: 0.1,
                    periodUsage: 0.8,
                    ellipsisUsage: 0.02
                }
            },
            confidence: 0.3
        };
    }

    /**
     * Configure platform-specific settings
     */
    _configurePlatformSettings(platformData) {
        const platform = platformData.platform;
        
        // Platform-specific configurations
        const configs = {
            whatsapp: {
                maxMessageLength: 4096,
                emojiSupport: true,
                typingIndicator: true,
                sendDelay: 1000
            },
            discord: {
                maxMessageLength: 2000,
                emojiSupport: true,
                typingIndicator: true,
                sendDelay: 500
            },
            google_chat: {
                maxMessageLength: 5000,
                emojiSupport: true,
                typingIndicator: true,
                sendDelay: 800
            },
            instagram: {
                maxMessageLength: 1000,
                emojiSupport: true,
                typingIndicator: false,
                sendDelay: 1200
            }
        };
        
        this.platformConfig = configs[platform] || configs.whatsapp;
    }

    /**
     * Load conversation-specific personality
     */
    async _loadConversationPersonality(conversationData) {
        try {
            const conversationId = conversationData.id;
            const personality = await this.personalityEngine.getConversationProfile(conversationId);
            
            this.conversationPersonality = personality;
            
        } catch (error) {
            console.warn('⚠️ Failed to load conversation personality:', error);
            this.conversationPersonality = null;
        }
    }

    /**
     * Update UI state
     */
    _updateUIState(state) {
        // Emit event for UI components to update
        this.emit('ui:state:changed', { state, timestamp: Date.now() });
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
     * Event emission
     */
    emit(event, data) {
        // Emit to registered listeners
        const listeners = this.eventListeners.get(event);
        if (listeners) {
            listeners.forEach(listener => {
                try {
                    listener(data);
                } catch (error) {
                    console.error(`❌ Error in event listener for ${event}:`, error);
                }
            });
        }
        
        // Also emit to global scope if available
        const globalScope = this._getGlobalScope();
        if (globalScope && globalScope.dispatchEvent) {
            globalScope.dispatchEvent(new CustomEvent(event, { detail: data }));
        }
    }

    /**
     * Add event listener
     */
    on(event, listener) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, []);
        }
        this.eventListeners.get(event).push(listener);
    }

    /**
     * Remove event listener
     */
    off(event, listener) {
        const listeners = this.eventListeners.get(event);
        if (listeners) {
            const index = listeners.indexOf(listener);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        }
    }

    /**
     * Get system metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            isInitialized: this.isInitialized,
            isEnabled: this.isEnabled,
            currentPlatform: this.currentPlatform,
            activeConversation: this.activeConversation,
            uptime: this.isInitialized ? Date.now() - this.initTime : 0
        };
    }

    /**
     * Get system status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            enabled: this.isEnabled,
            platform: this.currentPlatform,
            conversation: this.activeConversation,
            components: {
                storage: !!this.storageManager,
                personality: !!this.personalityEngine,
                detector: !!this.messageDetector,
                generator: !!this.replyGenerator,
                humanization: !!this.humanizationEngine,
                injector: !!this.domInjector
            }
        };
    }

    /**
     * Destroy the core system
     */
    async destroy() {
        console.log('🗑️ PersonaSync Core: Destroying...');
        
        // Disable first
        await this.disable();
        
        // Destroy components
        if (this.messageDetector) await this.messageDetector.destroy();
        if (this.personalityEngine) await this.personalityEngine.destroy();
        if (this.replyGenerator) await this.replyGenerator.destroy();
        if (this.humanizationEngine) await this.humanizationEngine.destroy();
        if (this.domInjector) await this.domInjector.destroy();
        if (this.storageManager) await this.storageManager.destroy();
        
        // Clear references
        this.messageDetector = null;
        this.personalityEngine = null;
        this.replyGenerator = null;
        this.humanizationEngine = null;
        this.domInjector = null;
        this.storageManager = null;
        
        // Clear event listeners
        this.eventListeners.clear();
        
        this.isInitialized = false;
        console.log('✅ PersonaSync Core: Destroyed');
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncCore = PersonaSyncCore;
        console.log('PersonaSync AI: Core system loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = PersonaSyncCore;
    }
})();
