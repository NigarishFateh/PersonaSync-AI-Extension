/**
 * Social Metrics Engine
 * Calculates tone consistency, PersonaSync scores, and awards badges.
 */

class SocialMetricsEngine {
    constructor(db) {
        this.db = db;
        this.BADGE_CRITERIA = {
            FAST_RESPONDER: {
                id: 'fast_responder',
                name: 'Fast Responder',
                icon: '⚡',
                description: 'Average response time under 3 minutes',
                check: (stats) => stats.avgResponseTime < 180000 && stats.totalReplies > 50
            },
            EMPATHETIC: {
                id: 'empathetic',
                name: 'Empathetic Communicator',
                icon: '❤️',
                description: 'High frequency of warm and supportive tones',
                check: (stats) => (stats.moodDistribution.happy || 0) + (stats.moodDistribution.sad || 0) > 0.4 * stats.totalReplies
            },
            PROFESSIONAL: {
                id: 'professional',
                name: 'Professional Communicator',
                icon: '💼',
                description: 'Consistently maintains professional tone in serious contexts',
                check: (stats) => (stats.moodDistribution.serious || 0) > 0.3 * stats.totalReplies
            },
            NIGHT_OWL: {
                id: 'night_owl',
                name: 'Night Owl',
                icon: '🦉',
                description: 'Active mostly during late night hours',
                check: (stats) => stats.lateNightRatio > 0.6
            }
        };
    }

    /**
     * Calculate global social metrics
     */
    async calculateMetrics() {
        const allMessages = await this.db.getAllMessages();
        if (allMessages.length < 20) {
            return {
                consistencyScore: 0,
                badges: [],
                stats: null,
                insufficientData: true
            };
        }

        const platformStats = this._calculatePlatformStats(allMessages);
        const consistencyScore = this._calculateConsistencyScore(platformStats);
        const badges = this._determineBadges(platformStats.global);

        return {
            consistencyScore,
            badges,
            platformStats,
            lastUpdated: Date.now()
        };
    }

    /**
     * Internal: Calculate stats per platform and globally
     */
    _calculatePlatformStats(messages) {
        const stats = {
            global: this._createEmptyStats(),
            platforms: {}
        };

        messages.forEach(m => {
            const p = m.platform || 'unknown';
            if (!stats.platforms[p]) stats.platforms[p] = this._createEmptyStats();

            this._updateStatsWithMsg(stats.global, m);
            this._updateStatsWithMsg(stats.platforms[p], m);
        });

        // Finalize averages
        this._finalizeStats(stats.global);
        Object.values(stats.platforms).forEach(pStats => this._finalizeStats(pStats));

        return stats;
    }

    _createEmptyStats() {
        return {
            totalReplies: 0,
            moodDistribution: {},
            avgResponseTime: 0,
            responseTimes: [],
            lateNightReplies: 0,
            totalWords: 0
        };
    }

    _updateStatsWithMsg(statObj, msg) {
        if (msg.isAI || msg.isOutgoing) statObj.totalReplies++;

        // Mood tracking with fallback
        let mood = msg.detectedMood;
        if (!mood) {
            const text = (msg.message || "").toLowerCase();
            if (text.match(/happy|great|cool|nice|😊|😂|🎉/)) mood = 'happy';
            else if (text.match(/urgent|important|professional|talk|💼|📋|meeting/)) mood = 'serious';
            else if (text.match(/busy|later|wait|📅|🏃/)) mood = 'busy';
            else if (text.match(/sad|sorry|pity|💙|🤗/)) mood = 'sad';
            else mood = 'neutral';
        }

        statObj.moodDistribution[mood] = (statObj.moodDistribution[mood] || 0) + 1;

        // Word count
        statObj.totalWords += (msg.message || "").split(/\s+/).length;

        // Timing
        const date = new Date(msg.timestamp);
        const hour = date.getHours();
        if (hour >= 23 || hour <= 4) statObj.lateNightReplies++;
    }

    _finalizeStats(statObj) {
        statObj.lateNightRatio = statObj.totalReplies > 0 ? statObj.lateNightReplies / statObj.totalReplies : 0;

        // Normalize mood distribution
        const moodTotal = Object.values(statObj.moodDistribution).reduce((a, b) => a + b, 0);
        if (moodTotal > 0) {
            Object.keys(statObj.moodDistribution).forEach(k => {
                statObj.moodDistribution[k] = statObj.moodDistribution[k] / moodTotal;
            });
        }
    }

    /**
     * Calculate how similar the mood distributions are across platforms
     */
    _calculateConsistencyScore(platformStats) {
        const platforms = Object.keys(platformStats.platforms);
        if (platforms.length < 2) return 100; // Only one platform used = 100% consistent

        let totalVariance = 0;
        const moods = ['happy', 'serious', 'busy', 'neutral'];

        moods.forEach(mood => {
            const values = platforms.map(p => platformStats.platforms[p].moodDistribution[mood] || 0);
            const mean = values.reduce((a, b) => a + b, 0) / values.length;
            const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
            totalVariance += variance;
        });

        // Inverse of variance, mapped to 0-100
        // Variance 0 = 100%. Max theoretical variance for 4 categories is ~1.0 total.
        const score = Math.max(0, 100 - (totalVariance * 250));
        return Math.round(score);
    }

    _determineBadges(globalStats) {
        return Object.values(this.BADGE_CRITERIA)
            .filter(criteria => criteria.check(globalStats))
            .map(b => ({
                id: b.id,
                name: b.name,
                icon: b.icon,
                description: b.description
            }));
    }
}

if (typeof self !== 'undefined') {
    self.PersonaSyncSocialMetrics = SocialMetricsEngine;
}
