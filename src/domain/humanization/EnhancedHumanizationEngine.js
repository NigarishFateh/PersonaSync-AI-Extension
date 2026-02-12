/**
 * Enhanced Humanization Engine
 * Makes AI responses truly natural and human-like
 */

class EnhancedHumanizationEngine {
    constructor() {
        this.isInitialized = false;
        this.typingPatterns = new Map();
        this.responseTimings = new Map();
        this.userActivityTracker = null;
        
        // Humanization settings
        this.settings = {
            typingVariation: 0.3,
            pauseProbability: 0.2,
            correctionProbability: 0.1,
            delayVariation: 0.4,
            naturalDelays: true,
            typingSimulation: true,
            contextAwareTiming: true
        };
        
        // Typing patterns by personality
        this.personalityTypingPatterns = {
            casual: {
                speed: { min: 80, max: 120 }, // WPM
                pauses: { short: 0.3, medium: 0.5, long: 0.2 },
                corrections: 0.15,
                rhythm: 'irregular'
            },
            professional: {
                speed: { min: 60, max: 90 },
                pauses: { short: 0.2, medium: 0.6, long: 0.2 },
                corrections: 0.05,
                rhythm: 'steady'
            },
            formal: {
                speed: { min: 50, max: 80 },
                pauses: { short: 0.1, medium: 0.7, long: 0.2 },
                corrections: 0.02,
                rhythm: 'measured'
            },
            humorous: {
                speed: { min: 90, max: 140 },
                pauses: { short: 0.4, medium: 0.4, long: 0.2 },
                corrections: 0.2,
                rhythm: 'playful'
            }
        };
        
        // Natural delay patterns
        this.delayPatterns = {
            quick: { min: 500, max: 2000 },
            normal: { min: 2000, max: 5000 },
            thoughtful: { min: 5000, max: 12000 },
            busy: { min: 8000, max: 20000 }
        };
        
        // Context-aware adjustments
        this.contextAdjustments = {
            urgent: { delayMultiplier: 0.3, typingSpeedMultiplier: 1.5 },
            casual: { delayMultiplier: 0.8, typingSpeedMultiplier: 1.2 },
            important: { delayMultiplier: 1.5, typingSpeedMultiplier: 0.8 },
            emotional: { delayMultiplier: 1.2, typingSpeedMultiplier: 0.9 }
        };
        
        // Performance metrics
        this.metrics = {
            humanizationsApplied: 0,
            averageDelayAdded: 0,
            averageTypingTime: 0,
            correctionsSimulated: 0,
            pausesSimulated: 0
        };
    }

    /**
     * Initialize the humanization engine
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Initialize user activity tracker
            await this._initializeActivityTracker();
            
            // Load learned patterns
            await this._loadLearnedPatterns();
            
            this.isInitialized = true;
            console.log('🕐 Enhanced Humanization Engine initialized');
            
        } catch (error) {
            console.error('❌ Humanization Engine initialization failed:', error);
            throw error;
        }
    }

    /**
     * Initialize user activity tracker
     */
    async _initializeActivityTracker() {
        this.userActivityTracker = {
            lastActivity: Date.now(),
            isActive: true,
            activityPattern: 'regular',
            
            update: () => {
                this.userActivityTracker.lastActivity = Date.now();
                this.userActivityTracker.isActive = true;
            },
            
            checkIdle: () => {
                const idleTime = Date.now() - this.userActivityTracker.lastActivity;
                return idleTime > 15 * 60 * 1000; // 15 minutes
            },
            
            getPattern: () => {
                const recentActivity = this._getRecentActivityPattern();
                return recentActivity;
            }
        };
        
        // Set up activity monitoring
        this._setupActivityMonitoring();
    }

    /**
     * Set up activity monitoring
     */
    _setupActivityMonitoring() {
        // Monitor user interactions
        const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
        
        events.forEach(event => {
            document.addEventListener(event, () => {
                this.userActivityTracker.update();
            }, { passive: true });
        });
        
        // Periodic activity check
        setInterval(() => {
            if (this.userActivityTracker.checkIdle()) {
                this.userActivityTracker.isActive = false;
            }
        }, 60000); // Check every minute
    }

    /**
     * Load learned patterns
     */
    async _loadLearnedPatterns() {
        try {
            // Load from storage if available
            const stored = localStorage.getItem('personasync_humanization_patterns');
            if (stored) {
                const patterns = JSON.parse(stored);
                this.typingPatterns = new Map(Object.entries(patterns.typing || {}));
                this.responseTimings = new Map(Object.entries(patterns.timings || {}));
            }
        } catch (error) {
            console.warn('⚠️ Failed to load learned patterns:', error);
        }
    }

    /**
     * Humanize reply
     */
    async humanize(requestData) {
        const startTime = performance.now();
        
        try {
            const {
                reply,
                personality,
                context,
                platform,
                messageLength
            } = requestData;
            
            // Calculate appropriate delay
            const delay = await this._calculateDelay(requestData);
            
            // Generate typing pattern
            const typingPattern = await this._generateTypingPattern(reply, personality, context);
            
            // Apply text humanization
            const humanizedText = this._humanizeText(reply, personality);
            
            // Update metrics
            const endTime = performance.now();
            this._updateMetrics(endTime - startTime, delay, typingPattern);
            
            const result = {
                text: humanizedText,
                delay: delay,
                typingPattern: typingPattern,
                humanizationTime: endTime - startTime
            };
            
            console.log(`✅ Humanized reply with ${delay}ms delay and ${typingPattern.corrections} corrections`);
            return result;
            
        } catch (error) {
            console.error('❌ Humanization failed:', error);
            
            // Return basic humanization
            return {
                text: requestData.reply,
                delay: 3000,
                typingPattern: this._getDefaultTypingPattern(),
                humanizationTime: 0
            };
        }
    }

    /**
     * Calculate appropriate delay
     */
    async _calculateDelay(requestData) {
        const { reply, personality, context, platform, messageLength } = requestData;
        
        // Get base delay pattern
        let baseDelay = this._getBaseDelay(personality, context);
        
        // Apply context adjustments
        baseDelay = this._applyContextAdjustments(baseDelay, context);
        
        // Apply user activity adjustments
        baseDelay = this._applyActivityAdjustments(baseDelay);
        
        // Apply platform-specific adjustments
        baseDelay = this._applyPlatformAdjustments(baseDelay, platform);
        
        // Apply message length adjustments
        baseDelay = this._applyLengthAdjustments(baseDelay, messageLength);
        
        // Add natural variation
        const variation = this._addNaturalVariation(baseDelay, this.settings.delayVariation);
        
        // Ensure minimum delay
        const finalDelay = Math.max(500, variation);
        
        return Math.round(finalDelay);
    }

    /**
     * Get base delay pattern
     */
    _getBaseDelay(personality, context) {
        const tone = personality.traits?.tone || 'casual';
        const intent = context?.intent || 'reply';
        
        // Base delay by personality
        let delayRange;
        if (tone === 'professional' || tone === 'formal') {
            delayRange = this.delayPatterns.thoughtful;
        } else if (tone === 'humorous') {
            delayRange = this.delayPatterns.normal;
        } else {
            delayRange = this.delayPatterns.normal;
        }
        
        // Adjust by intent
        if (intent === 'question') {
            delayRange = { ...delayRange, min: delayRange.min * 1.2, max: delayRange.max * 1.5 };
        } else if (intent === 'greeting') {
            delayRange = { ...delayRange, min: delayRange.min * 0.5, max: delayRange.max * 0.8 };
        }
        
        // Random delay within range
        return delayRange.min + Math.random() * (delayRange.max - delayRange.min);
    }

    /**
     * Apply context adjustments
     */
    _applyContextAdjustments(delay, context) {
        if (!context) return delay;
        
        const urgency = context.urgency || 'normal';
        const mood = context.mood || 'neutral';
        
        // Urgency adjustments
        if (urgency === 'high') {
            delay *= this.contextAdjustments.urgent.delayMultiplier;
        } else if (urgency === 'low') {
            delay *= 1.3;
        }
        
        // Mood adjustments
        if (mood === 'positive') {
            delay *= 0.9; // Faster when positive
        } else if (mood === 'negative') {
            delay *= 1.2; // Slower when negative
        }
        
        return delay;
    }

    /**
     * Apply user activity adjustments
     */
    _applyActivityAdjustments(delay) {
        if (!this.userActivityTracker.isActive) {
            // User is idle, respond slower
            delay *= 1.5;
        } else {
            // User is active, respond faster
            delay *= 0.8;
        }
        
        return delay;
    }

    /**
     * Apply platform-specific adjustments
     */
    _applyPlatformAdjustments(delay, platform) {
        const platformMultipliers = {
            whatsapp: 1.0,
            discord: 0.8, // Faster on Discord
            google_chat: 1.2, // Slower on Google Chat
            instagram: 0.9 // Slightly faster on Instagram
        };
        
        const multiplier = platformMultipliers[platform] || 1.0;
        return delay * multiplier;
    }

    /**
     * Apply message length adjustments
     */
    _applyLengthAdjustments(delay, messageLength) {
        if (!messageLength) return delay;
        
        // Longer messages take longer to compose
        if (messageLength > 100) {
            delay *= 1.5;
        } else if (messageLength < 20) {
            delay *= 0.7;
        }
        
        return delay;
    }

    /**
     * Add natural variation
     */
    _addNaturalVariation(value, variationPercent) {
        const variation = value * variationPercent;
        const randomVariation = (Math.random() - 0.5) * 2 * variation;
        return value + randomVariation;
    }

    /**
     * Generate typing pattern
     */
    async _generateTypingPattern(text, personality, context) {
        const tone = personality.traits?.tone || 'casual';
        const pattern = this.personalityTypingPatterns[tone] || this.personalityTypingPatterns.casual;
        
        // Calculate typing speed
        const speed = this._calculateTypingSpeed(pattern, context);
        
        // Generate pauses
        const pauses = this._generatePauses(text, pattern);
        
        // Generate corrections
        const corrections = this._generateCorrections(text, pattern);
        
        // Calculate total typing time
        const typingTime = this._calculateTypingTime(text, speed, pauses, corrections);
        
        return {
            speed: speed,
            pauses: pauses,
            corrections: corrections,
            totalTime: typingTime,
            rhythm: pattern.rhythm
        };
    }

    /**
     * Calculate typing speed
     */
    _calculateTypingSpeed(pattern, context) {
        let speedMultiplier = 1.0;
        
        // Context adjustments
        if (context?.urgency === 'high') {
            speedMultiplier *= this.contextAdjustments.urgent.typingSpeedMultiplier;
        }
        
        // Activity adjustments
        if (this.userActivityTracker.isActive) {
            speedMultiplier *= 1.1;
        }
        
        // Calculate final speed
        const baseSpeed = pattern.speed.min + Math.random() * (pattern.speed.max - pattern.speed.min);
        return Math.round(baseSpeed * speedMultiplier);
    }

    /**
     * Generate pauses
     */
    _generatePauses(text, pattern) {
        const pauses = [];
        const words = text.split(' ');
        const pauseProbability = pattern.pauses;
        
        words.forEach((word, index) => {
            if (index === 0) return; // No pause at start
            
            const random = Math.random();
            
            if (random < pauseProbability.short) {
                pauses.push({
                    position: index,
                    duration: 200 + Math.random() * 300, // 200-500ms
                    type: 'short'
                });
            } else if (random < pauseProbability.short + pauseProbability.medium) {
                pauses.push({
                    position: index,
                    duration: 500 + Math.random() * 700, // 500-1200ms
                    type: 'medium'
                });
            } else if (random < pauseProbability.short + pauseProbability.medium + pauseProbability.long) {
                pauses.push({
                    position: index,
                    duration: 1200 + Math.random() * 800, // 1200-2000ms
                    type: 'long'
                });
            }
        });
        
        return pauses;
    }

    /**
     * Generate corrections
     */
    _generateCorrections(text, pattern) {
        const corrections = [];
        const correctionProbability = pattern.corrections;
        
        // Only generate corrections for longer messages
        if (text.length < 20) return corrections;
        
        const words = text.split(' ');
        const numCorrections = Math.floor(words.length * correctionProbability);
        
        for (let i = 0; i < numCorrections; i++) {
            const position = Math.floor(Math.random() * words.length);
            
            corrections.push({
                position: position,
                type: this._getCorrectionType(),
                duration: 500 + Math.random() * 1000 // 500-1500ms
            });
        }
        
        return corrections;
    }

    /**
     * Get correction type
     */
    _getCorrectionType() {
        const types = ['backspace', 'retype', 'punctuation'];
        const weights = [0.6, 0.3, 0.1];
        
        const random = Math.random();
        let cumulative = 0;
        
        for (let i = 0; i < types.length; i++) {
            cumulative += weights[i];
            if (random < cumulative) {
                return types[i];
            }
        }
        
        return types[0];
    }

    /**
     * Calculate typing time
     */
    _calculateTypingTime(text, speed, pauses, corrections) {
        const words = text.split(' ');
        const baseTime = (words.length / speed) * 60 * 1000; // Convert to milliseconds
        
        // Add pause times
        const pauseTime = pauses.reduce((sum, pause) => sum + pause.duration, 0);
        
        // Add correction times
        const correctionTime = corrections.reduce((sum, correction) => sum + correction.duration, 0);
        
        return Math.round(baseTime + pauseTime + correctionTime);
    }

    /**
     * Humanize text
     */
    _humanizeText(text, personality) {
        let humanizedText = text;
        
        // Apply personality-specific text humanization
        const tone = personality.traits?.tone || 'casual';
        
        switch (tone) {
            case 'casual':
                humanizedText = this._applyCasualHumanization(humanizedText);
                break;
            case 'professional':
                humanizedText = this._applyProfessionalHumanization(humanizedText);
                break;
            case 'formal':
                humanizedText = this._applyFormalHumanization(humanizedText);
                break;
            case 'humorous':
                humanizedText = this._applyHumorousHumanization(humanizedText);
                break;
        }
        
        return humanizedText;
    }

    /**
     * Apply casual humanization
     */
    _applyCasualHumanization(text) {
        // Add casual contractions
        text = text.replace(/\bdo not\b/g, "don't");
        text = text.replace(/\bwill not\b/g, "won't");
        text = text.replace(/\bcannot\b/g, "can't");
        text = text.replace(/\bit is\b/g, "it's");
        text = text.replace(/\bthat is\b/g, "that's");
        
        // Add casual interjections
        if (Math.random() < 0.1) {
            const interjections = ['well', 'so', 'hey', 'oh'];
            const interjection = interjections[Math.floor(Math.random() * interjections.length)];
            text = `${interjection}, ${text}`;
        }
        
        return text;
    }

    /**
     * Apply professional humanization
     */
    _applyProfessionalHumanization(text) {
        // Remove excessive casual language
        text = text.replace(/\bgonna\b/g, "going to");
        text = text.replace(/\bwanna\b/g, "want to");
        text = text.replace(/\byeah\b/g, "yes");
        
        // Add professional transitions
        if (Math.random() < 0.1) {
            const transitions = ['Additionally,', 'Furthermore,', 'In addition,'];
            const transition = transitions[Math.floor(Math.random() * transitions.length)];
            text = `${transition} ${text}`;
        }
        
        return text;
    }

    /**
     * Apply formal humanization
     */
    _applyFormalHumanization(text) {
        // Use formal language
        text = text.replace(/\bthanks\b/g, "thank you");
        text = text.replace(/\bsure\b/g, "certainly");
        text = text.replace(/\bok\b/g, "acceptable");
        
        // Add formal closings if appropriate
        if (Math.random() < 0.1) {
            const closings = ['Regards,', 'Sincerely,', 'Best regards,'];
            const closing = closings[Math.floor(Math.random() * closings.length)];
            text = `${text} ${closing}`;
        }
        
        return text;
    }

    /**
     * Apply humorous humanization
     */
    _applyHumorousHumanization(text) {
        // Add playful elements
        if (Math.random() < 0.15) {
            const playful = ['haha', 'lol', 'nice!', 'awesome!'];
            const element = playful[Math.floor(Math.random() * playful.length)];
            text = `${text} ${element}`;
        }
        
        // Add humorous punctuation
        if (Math.random() < 0.2 && !text.includes('!')) {
            text += '!';
        }
        
        return text;
    }

    /**
     * Get recent activity pattern
     */
    _getRecentActivityPattern() {
        // Simple pattern detection based on recent activity
        const now = Date.now();
        const hour = new Date(now).getHours();
        
        if (hour >= 9 && hour <= 17) {
            return 'work_hours';
        } else if (hour >= 18 && hour <= 22) {
            return 'evening';
        } else {
            return 'late_night';
        }
    }

    /**
     * Get default typing pattern
     */
    _getDefaultTypingPattern() {
        return {
            speed: 80,
            pauses: [],
            corrections: [],
            totalTime: 2000,
            rhythm: 'steady'
        };
    }

    /**
     * Record timing for learning
     */
    async recordTiming(timingData) {
        const { conversationId, platform, incomingTimestamp, outgoingTimestamp } = timingData;
        
        const responseTime = outgoingTimestamp - incomingTimestamp;
        
        // Store timing data
        if (!this.responseTimings.has(conversationId)) {
            this.responseTimings.set(conversationId, []);
        }
        
        const conversationTimings = this.responseTimings.get(conversationId);
        conversationTimings.push({
            responseTime,
            platform,
            timestamp: outgoingTimestamp
        });
        
        // Keep only recent timings
        if (conversationTimings.length > 50) {
            conversationTimings.shift();
        }
        
        // Save to storage
        await this._saveLearnedPatterns();
    }

    /**
     * Save learned patterns
     */
    async _saveLearnedPatterns() {
        try {
            const patterns = {
                typing: Object.fromEntries(this.typingPatterns),
                timings: Object.fromEntries(this.responseTimings)
            };
            
            localStorage.setItem('personasync_humanization_patterns', JSON.stringify(patterns));
        } catch (error) {
            console.warn('⚠️ Failed to save learned patterns:', error);
        }
    }

    /**
     * Update performance metrics
     */
    _updateMetrics(humanizationTime, delay, typingPattern) {
        this.metrics.humanizationsApplied++;
        this.metrics.averageDelayAdded = 
            (this.metrics.averageDelayAdded * (this.metrics.humanizationsApplied - 1) + delay) / 
            this.metrics.humanizationsApplied;
        this.metrics.averageTypingTime = 
            (this.metrics.averageTypingTime * (this.metrics.humanizationsApplied - 1) + typingPattern.totalTime) / 
            this.metrics.humanizationsApplied;
        this.metrics.correctionsSimulated += typingPattern.corrections.length;
        this.metrics.pausesSimulated += typingPattern.pauses.length;
    }

    /**
     * Get performance metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            isInitialized: this.isInitialized,
            learnedPatterns: this.typingPatterns.size,
            recordedTimings: this.responseTimings.size,
            userActivity: this.userActivityTracker?.isActive || false
        };
    }

    /**
     * Get learned patterns
     */
    getLearnedPatterns() {
        return {
            typingPatterns: Object.fromEntries(this.typingPatterns),
            responseTimings: Object.fromEntries(this.responseTimings)
        };
    }

    /**
     * Reset learned patterns
     */
    async resetLearnedPatterns() {
        this.typingPatterns.clear();
        this.responseTimings.clear();
        
        try {
            localStorage.removeItem('personasync_humanization_patterns');
        } catch (error) {
            console.warn('⚠️ Failed to reset learned patterns:', error);
        }
        
        console.log('🔄 Learned patterns reset');
    }

    /**
     * Destroy the humanization engine
     */
    async destroy() {
        // Save learned patterns
        await this._saveLearnedPatterns();
        
        // Clear references
        this.userActivityTracker = null;
        this.typingPatterns.clear();
        this.responseTimings.clear();
        
        this.isInitialized = false;
        console.log('🗑️ Enhanced Humanization Engine destroyed');
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.EnhancedHumanizationEngine = EnhancedHumanizationEngine;
        console.log('PersonaSync AI: Enhanced Humanization Engine loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = EnhancedHumanizationEngine;
    }
})();
