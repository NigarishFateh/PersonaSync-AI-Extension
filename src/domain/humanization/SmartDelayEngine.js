/**
 * Smart Delay Learning Engine
 * Learns user's natural response timing and applies realistic delays to auto-replies
 */

class SmartDelayEngine {
    constructor() {
        this.responseData = new Map(); // contactId -> ResponseData
        this.globalPatterns = {
            averageDelay: 5000, // 5 seconds default
            variance: 2000,     // 2 seconds variance
            minDelay: 1000,    // 1 second minimum
            maxDelay: 30000    // 30 seconds maximum
        };
        this.learningEnabled = true;
        this.minSamplesForLearning = 5;
        this.adaptationRate = 0.1;
        this.storageKey = 'personaSync_smartDelayData';
        this.isInitialized = false;
        
        // Time-based patterns
        this.timePatterns = {
            morning: { avgDelay: 8000, variance: 3000 },   // 8am-12pm
            afternoon: { avgDelay: 5000, variance: 2000 },  // 12pm-6pm
            evening: { avgDelay: 4000, variance: 1500 },    // 6pm-10pm
            night: { avgDelay: 12000, variance: 4000 }      // 10pm-8am
        };
        
        // Platform-specific patterns
        this.platformPatterns = {
            whatsapp: { multiplier: 1.0, varianceMultiplier: 1.0 },
            discord: { multiplier: 0.8, varianceMultiplier: 1.2 },
            google_chat: { multiplier: 1.2, varianceMultiplier: 0.8 },
            instagram: { multiplier: 0.9, varianceMultiplier: 1.1 }
        };
    }

    /**
     * Initialize the delay engine
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Load saved data from storage
            await this.loadStoredData();
            
            this.isInitialized = true;
            console.log('SmartDelayEngine: Initialized successfully');
        } catch (error) {
            console.error('SmartDelayEngine: Initialization failed:', error);
            this.isInitialized = true; // Continue with default values
        }
    }

    /**
     * Load stored delay data from Chrome storage
     */
    async loadStoredData() {
        return new Promise((resolve) => {
            chrome.storage.local.get([this.storageKey], (data) => {
                if (data[this.storageKey]) {
                    const stored = data[this.storageKey];
                    
                    // Restore response data
                    if (stored.responseData) {
                        this.responseData = new Map(Object.entries(stored.responseData));
                    }
                    
                    // Restore global patterns
                    if (stored.globalPatterns) {
                        this.globalPatterns = { ...this.globalPatterns, ...stored.globalPatterns };
                    }
                    
                    console.log(`SmartDelayEngine: Loaded data for ${this.responseData.size} contacts`);
                }
                resolve();
            });
        });
    }

    /**
     * Save delay data to Chrome storage
     */
    async saveData() {
        return new Promise((resolve) => {
            const dataToSave = {
                [this.storageKey]: {
                    responseData: Object.fromEntries(this.responseData),
                    globalPatterns: this.globalPatterns,
                    lastUpdated: Date.now()
                }
            };
            
            chrome.storage.local.set(dataToSave, () => {
                resolve();
            });
        });
    }

    /**
     * Record a user response for learning
     */
    async recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp) {
        await this.initialize();
        
        if (!this.learningEnabled) return;
        
        const delay = outgoingTimestamp - incomingTimestamp;
        
        // Validate delay (must be reasonable)
        if (delay < 500 || delay > 300000) { // 0.5s to 5min
            console.warn(`SmartDelayEngine: Ignoring unreasonable delay: ${delay}ms`);
            return;
        }
        
        // Get or create contact data
        if (!this.responseData.has(contactId)) {
            this.responseData.set(contactId, {
                delays: [],
                patterns: {
                    averageDelay: this.globalPatterns.averageDelay,
                    variance: this.globalPatterns.variance,
                    minDelay: this.globalPatterns.minDelay,
                    maxDelay: this.globalPatterns.maxDelay
                },
                timePatterns: { ...this.timePatterns },
                platformPatterns: { ...this.platformPatterns },
                lastUpdated: Date.now(),
                sampleCount: 0
            });
        }
        
        const contactData = this.responseData.get(contactId);
        
        // Add new delay
        contactData.delays.push({
            delay: delay,
            timestamp: outgoingTimestamp,
            timeOfDay: this.getTimeOfDay(outgoingTimestamp),
            platform: platform
        });
        
        // Keep only last 100 samples per contact
        if (contactData.delays.length > 100) {
            contactData.delays = contactData.delays.slice(-100);
        }
        
        // Update patterns
        this.updateContactPatterns(contactData);
        
        // Update global patterns
        this.updateGlobalPatterns();
        
        // Save data
        await this.saveData();
        
        console.log(`SmartDelayEngine: Recorded ${delay}ms delay for ${contactId} (${contactData.sampleCount} samples)`);
    }

    /**
     * Update contact-specific patterns
     */
    updateContactPatterns(contactData) {
        const delays = contactData.delays.map(d => d.delay);
        
        if (delays.length === 0) return;
        
        // Calculate basic statistics
        const avgDelay = delays.reduce((sum, d) => sum + d, 0) / delays.length;
        const variance = this.calculateVariance(delays, avgDelay);
        const minDelay = Math.min(...delays);
        const maxDelay = Math.max(...delays);
        
        // Update patterns with adaptation rate
        const adaptationFactor = Math.min(this.adaptationRate, 1 / delays.length);
        
        contactData.patterns.averageDelay = this.adaptValue(
            contactData.patterns.averageDelay,
            avgDelay,
            adaptationFactor
        );
        
        contactData.patterns.variance = this.adaptValue(
            contactData.patterns.variance,
            variance,
            adaptationFactor
        );
        
        contactData.patterns.minDelay = this.adaptValue(
            contactData.patterns.minDelay,
            minDelay,
            adaptationFactor
        );
        
        contactData.patterns.maxDelay = this.adaptValue(
            contactData.patterns.maxDelay,
            maxDelay,
            adaptationFactor
        );
        
        // Update time-based patterns
        this.updateTimePatterns(contactData);
        
        // Update platform patterns
        this.updatePlatformPatterns(contactData);
        
        contactData.sampleCount = delays.length;
        contactData.lastUpdated = Date.now();
    }

    /**
     * Update time-based patterns for a contact
     */
    updateTimePatterns(contactData) {
        const timeGroups = this.groupByTimeOfDay(contactData.delays);
        
        Object.keys(timeGroups).forEach(timeOfDay => {
            const delays = timeGroups[timeOfDay].map(d => d.delay);
            if (delays.length >= 3) { // Need at least 3 samples
                const avgDelay = delays.reduce((sum, d) => sum + d, 0) / delays.length;
                const variance = this.calculateVariance(delays, avgDelay);
                
                if (!contactData.timePatterns[timeOfDay]) {
                    contactData.timePatterns[timeOfDay] = {
                        avgDelay: this.globalPatterns.averageDelay,
                        variance: this.globalPatterns.variance
                    };
                }
                
                contactData.timePatterns[timeOfDay].avgDelay = this.adaptValue(
                    contactData.timePatterns[timeOfDay].avgDelay,
                    avgDelay,
                    this.adaptationRate
                );
                
                contactData.timePatterns[timeOfDay].variance = this.adaptValue(
                    contactData.timePatterns[timeOfDay].variance,
                    variance,
                    this.adaptationRate
                );
            }
        });
    }

    /**
     * Update platform-specific patterns for a contact
     */
    updatePlatformPatterns(contactData) {
        const platformGroups = this.groupByPlatform(contactData.delays);
        
        Object.keys(platformGroups).forEach(platform => {
            const delays = platformGroups[platform].map(d => d.delay);
            if (delays.length >= 3) { // Need at least 3 samples
                const avgDelay = delays.reduce((sum, d) => sum + d, 0) / delays.length;
                const variance = this.calculateVariance(delays, avgDelay);
                
                if (!contactData.platformPatterns[platform]) {
                    contactData.platformPatterns[platform] = {
                        multiplier: 1.0,
                        varianceMultiplier: 1.0
                    };
                }
                
                const globalAvg = this.globalPatterns.averageDelay;
                const globalVariance = this.globalPatterns.variance;
                
                const multiplier = this.adaptValue(
                    contactData.platformPatterns[platform].multiplier,
                    avgDelay / globalAvg,
                    this.adaptationRate
                );
                
                const varianceMultiplier = this.adaptValue(
                    contactData.platformPatterns[platform].varianceMultiplier,
                    variance / globalVariance,
                    this.adaptationRate
                );
                
                // Clamp multipliers to reasonable values
                contactData.platformPatterns[platform].multiplier = Math.max(0.3, Math.min(3.0, multiplier));
                contactData.platformPatterns[platform].varianceMultiplier = Math.max(0.5, Math.min(2.0, varianceMultiplier));
            }
        });
    }

    /**
     * Update global patterns based on all contact data
     */
    updateGlobalPatterns() {
        const allDelays = [];
        
        for (const contactData of this.responseData.values()) {
            allDelays.push(...contactData.delays.map(d => d.delay));
        }
        
        if (allDelays.length < this.minSamplesForLearning) return;
        
        const avgDelay = allDelays.reduce((sum, d) => sum + d, 0) / allDelays.length;
        const variance = this.calculateVariance(allDelays, avgDelay);
        const minDelay = Math.min(...allDelays);
        const maxDelay = Math.max(...allDelays);
        
        // Update global patterns with slow adaptation
        const globalAdaptationRate = this.adaptationRate * 0.1;
        
        this.globalPatterns.averageDelay = this.adaptValue(
            this.globalPatterns.averageDelay,
            avgDelay,
            globalAdaptationRate
        );
        
        this.globalPatterns.variance = this.adaptValue(
            this.globalPatterns.variance,
            variance,
            globalAdaptationRate
        );
        
        this.globalPatterns.minDelay = this.adaptValue(
            this.globalPatterns.minDelay,
            minDelay,
            globalAdaptationRate
        );
        
        this.globalPatterns.maxDelay = this.adaptValue(
            this.globalPatterns.maxDelay,
            maxDelay,
            globalAdaptationRate
        );
    }

    /**
     * Calculate delay for an auto-reply
     */
    async calculateDelay(contactId, platform, context = {}) {
        await this.initialize();
        
        // Get contact-specific data
        const contactData = this.responseData.get(contactId);
        
        if (!contactData || contactData.sampleCount < this.minSamplesForLearning) {
            // Use global patterns for new contacts
            return this.calculateDelayFromPatterns(this.globalPatterns, platform, context);
        }
        
        // Use contact-specific patterns
        const patterns = contactData.patterns;
        const timeOfDay = this.getTimeOfDay(Date.now());
        
        // Get time-based adjustment
        let adjustedAvgDelay = patterns.averageDelay;
        let adjustedVariance = patterns.variance;
        
        if (contactData.timePatterns[timeOfDay]) {
            const timePattern = contactData.timePatterns[timeOfDay];
            adjustedAvgDelay = timePattern.avgDelay;
            adjustedVariance = timePattern.variance;
        }
        
        // Apply platform adjustment
        const platformPattern = contactData.platformPatterns[platform] || this.platformPatterns[platform];
        if (platformPattern) {
            adjustedAvgDelay *= platformPattern.multiplier;
            adjustedVariance *= platformPattern.varianceMultiplier;
        }
        
        // Apply context adjustments
        adjustedAvgDelay = this.applyContextAdjustments(adjustedAvgDelay, context);
        
        // Generate delay with normal distribution
        const delay = this.generateNormalDelay(adjustedAvgDelay, adjustedVariance);
        
        // Clamp to reasonable bounds
        const clampedDelay = Math.max(
            patterns.minDelay,
            Math.min(patterns.maxDelay, delay)
        );
        
        console.log(`SmartDelayEngine: Calculated ${clampedDelay}ms delay for ${contactId} (avg: ${adjustedAvgDelay.toFixed(0)}ms, variance: ${adjustedVariance.toFixed(0)}ms)`);
        
        return clampedDelay;
    }

    /**
     * Calculate delay from patterns (fallback method)
     */
    calculateDelayFromPatterns(patterns, platform, context) {
        let avgDelay = patterns.averageDelay;
        let variance = patterns.variance;
        
        // Apply platform adjustment
        const platformPattern = this.platformPatterns[platform];
        if (platformPattern) {
            avgDelay *= platformPattern.multiplier;
            variance *= platformPattern.varianceMultiplier;
        }
        
        // Apply time-based adjustment
        const timeOfDay = this.getTimeOfDay(Date.now());
        const timePattern = this.timePatterns[timeOfDay];
        if (timePattern) {
            avgDelay = timePattern.avgDelay;
            variance = timePattern.variance;
        }
        
        // Apply context adjustments
        avgDelay = this.applyContextAdjustments(avgDelay, context);
        
        // Generate delay with normal distribution
        const delay = this.generateNormalDelay(avgDelay, variance);
        
        // Clamp to reasonable bounds
        return Math.max(
            patterns.minDelay,
            Math.min(patterns.maxDelay, delay)
        );
    }

    /**
     * Apply context-based adjustments
     */
    applyContextAdjustments(avgDelay, context) {
        let adjustedDelay = avgDelay;
        
        // Adjust based on message length
        if (context.messageLength) {
            if (context.messageLength > 100) {
                adjustedDelay *= 1.2; // Longer messages take longer to respond to
            } else if (context.messageLength < 20) {
                adjustedDelay *= 0.8; // Short messages get quicker responses
            }
        }
        
        // Adjust based on conversation urgency
        if (context.urgency === 'high') {
            adjustedDelay *= 0.5; // Urgent messages get faster responses
        } else if (context.urgency === 'low') {
            adjustedDelay *= 1.5; // Low urgency messages get slower responses
        }
        
        // Adjust based on user activity
        if (context.userActive) {
            adjustedDelay *= 0.7; // Active user gets faster responses
        } else if (context.userIdle) {
            adjustedDelay *= 1.3; // Idle user gets slower responses
        }
        
        // Adjust based on conversation flow
        if (context.isFirstMessage) {
            adjustedDelay *= 1.5; // First messages get slower responses
        } else if (context.isQuickReply) {
            adjustedDelay *= 0.6; // Quick replies get faster responses
        }
        
        return adjustedDelay;
    }

    /**
     * Generate delay using normal distribution
     */
    generateNormalDelay(mean, variance) {
        // Box-Muller transform for normal distribution
        const u1 = Math.random();
        const u2 = Math.random();
        const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        
        const standardDeviation = Math.sqrt(variance);
        return mean + z0 * standardDeviation;
    }

    /**
     * Get time of day category
     */
    getTimeOfDay(timestamp) {
        const hour = new Date(timestamp).getHours();
        
        if (hour >= 8 && hour < 12) return 'morning';
        if (hour >= 12 && hour < 18) return 'afternoon';
        if (hour >= 18 && hour < 22) return 'evening';
        return 'night';
    }

    /**
     * Group delays by time of day
     */
    groupByTimeOfDay(delays) {
        const groups = {};
        
        delays.forEach(delayData => {
            const timeOfDay = delayData.timeOfDay;
            if (!groups[timeOfDay]) {
                groups[timeOfDay] = [];
            }
            groups[timeOfDay].push(delayData);
        });
        
        return groups;
    }

    /**
     * Group delays by platform
     */
    groupByPlatform(delays) {
        const groups = {};
        
        delays.forEach(delayData => {
            const platform = delayData.platform;
            if (!groups[platform]) {
                groups[platform] = [];
            }
            groups[platform].push(delayData);
        });
        
        return groups;
    }

    /**
     * Calculate variance
     */
    calculateVariance(values, mean) {
        if (values.length === 0) return 0;
        
        const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
        const avgSquaredDiff = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;
        
        return avgSquaredDiff;
    }

    /**
     * Adapt value with learning rate
     */
    adaptValue(currentValue, newValue, adaptationRate) {
        return currentValue + (newValue - currentValue) * adaptationRate;
    }

    /**
     * Get statistics for a contact
     */
    getContactStats(contactId) {
        const contactData = this.responseData.get(contactId);
        if (!contactData) {
            return null;
        }
        
        return {
            contactId,
            sampleCount: contactData.sampleCount,
            patterns: { ...contactData.patterns },
            lastUpdated: contactData.lastUpdated,
            timePatterns: { ...contactData.timePatterns },
            platformPatterns: { ...contactData.platformPatterns }
        };
    }

    /**
     * Get global statistics
     */
    getGlobalStats() {
        const totalSamples = Array.from(this.responseData.values())
            .reduce((sum, data) => sum + data.sampleCount, 0);
        
        return {
            totalContacts: this.responseData.size,
            totalSamples,
            globalPatterns: { ...this.globalPatterns },
            learningEnabled: this.learningEnabled,
            minSamplesForLearning: this.minSamplesForLearning
        };
    }

    /**
     * Enable or disable learning
     */
    setLearningEnabled(enabled) {
        this.learningEnabled = enabled;
        console.log(`SmartDelayEngine: Learning ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Reset all data
     */
    async reset() {
        console.log('SmartDelayEngine: Resetting all data');
        
        this.responseData.clear();
        this.globalPatterns = {
            averageDelay: 5000,
            variance: 2000,
            minDelay: 1000,
            maxDelay: 30000
        };
        
        await this.saveData();
    }

    /**
     * Export data for backup
     */
    async exportData() {
        await this.initialize();
        
        return {
            responseData: Object.fromEntries(this.responseData),
            globalPatterns: this.globalPatterns,
            timePatterns: this.timePatterns,
            platformPatterns: this.platformPatterns,
            exportedAt: Date.now()
        };
    }

    /**
     * Import data from backup
     */
    async importData(data) {
        if (data.responseData) {
            this.responseData = new Map(Object.entries(data.responseData));
        }
        
        if (data.globalPatterns) {
            this.globalPatterns = { ...this.globalPatterns, ...data.globalPatterns };
        }
        
        if (data.timePatterns) {
            this.timePatterns = { ...this.timePatterns, ...data.timePatterns };
        }
        
        if (data.platformPatterns) {
            this.platformPatterns = { ...this.platformPatterns, ...data.platformPatterns };
        }
        
        await this.saveData();
        
        console.log(`SmartDelayEngine: Imported data for ${this.responseData.size} contacts`);
    }
}

// Export for use in ReplyService and other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncSmartDelayEngine = SmartDelayEngine;
        console.log('PersonaSync AI: Smart Delay Engine loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SmartDelayEngine;
    }
})();
