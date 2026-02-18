/**
 * Mood Analyzer - Emotional State Detection and Classification
 * Analyzes chat history to detect user mood and adjust AI responses
 */

class MoodAnalyzer {
    constructor() {
        this.moodCache = new Map(); // conversationId -> mood data
        this.CACHE_EXPIRY_MS = 30000; // 30 seconds cache
        this.ANALYSIS_WINDOW = 20; // Last 20 messages for mood analysis
        this.MOOD_WEIGHTS = {
            // Positive indicators
            happy: {
                words: ['happy', 'excited', 'great', 'awesome', 'fantastic', 'love', 'wonderful', 'amazing', 'excellent', 'perfect', 'brilliant', 'joy', 'celebration', 'success', 'win', 'yay', 'woohoo'],
                emojis: ['😊', '😂', '❤️', '🎉', '✨', '👍', '💕', '😄', '🤗', '🌟', '💯', '🎊', '🥳', '🏆', '🌈'],
                patterns: [/!!+/g, /\?\?/g, /:D/gi, /<3/g, /:P/gi, /XD/gi],
                weight: 2.0
            },
            // Busy indicators
            busy: {
                words: ['busy', 'work', 'meeting', 'call', 'brb', 'afk', 'ttyl', 'later', 'not now', 'occupied', 'in a bit', 'hold on', 'wait', 'moment'],
                emojis: ['⏳', '⏰', '📅', '💼', '💻', '📞', '🏃', '🚗'],
                patterns: [/brb/gi, /afk/gi, /ttyl/gi, /back\s+in\s+a\s+bit/gi],
                weight: 2.5
            },
            // Serious indicators
            serious: {
                words: ['serious', 'important', 'urgent', 'critical', 'matter', 'discussion', 'talk', 'need', 'must', 'require', 'formal', 'professional', 'business', 'project', 'deadline', 'issue', 'problem'],
                emojis: ['📋', '📌', '📝', '📊', '📈', '📉', '⚠️', '🔍', '🔧'],
                patterns: [/please\s+(note|understand|consider)/gi, /this\s+is\s+(important|serious|urgent)/gi],
                weight: 2.0
            },
            // Neutral indicators
            neutral: {
                words: ['ok', 'okay', 'alright', 'sure', 'yes', 'no', 'maybe', 'hmm', 'interesting', 'cool', 'nice', 'fine', 'good', 'bad', 'sahi', 'ji', 'haan', 'theek', 'acha'],
                emojis: ['👍', '👎', '🤔', '🙂', '😐', '🤷'],
                patterns: [],
                weight: 1.0
            }
        };

        // Add Roman Urdu equivalents to existing categories
        this.MOOD_WEIGHTS.happy.words.push('khush', 'mazay', 'maza', 'zabar', 'wah', 'shakal', 'pyara', 'jaan', 'haye');
        this.MOOD_WEIGHTS.busy.words.push('masroof', 'kaam', 'baad', 'busy', 'meeting', 'bahar');
        this.MOOD_WEIGHTS.serious.words.push('zaruri', 'import', 'masla', 'pareshan', 'urgent', 'kaam');
    }

    /**
     * Analyze mood from conversation history
     */
    async analyzeMood(messages, conversationId, platform = null) {
        const cacheKey = `${platform}:${conversationId}`;
        const now = Date.now();

        // Check cache first
        if (this.moodCache.has(cacheKey)) {
            const cached = this.moodCache.get(cacheKey);
            if (now - cached.timestamp < this.CACHE_EXPIRY_MS) {
                console.log(`MoodAnalyzer: Using cached mood for ${conversationId}`);
                return cached.moodData;
            }
        }

        try {
            console.log(`MoodAnalyzer: Analyzing mood for ${conversationId} (${messages?.length || 0} messages)`);

            // Get relevant messages for analysis
            const relevantMessages = this.getRelevantMessages(messages);

            if (relevantMessages.length === 0) {
                const neutralMood = this.createNeutralMood();
                this.cacheMoodData(cacheKey, neutralMood);
                return neutralMood;
            }

            // Perform multi-layer analysis
            const wordAnalysis = this.analyzeWords(relevantMessages);
            const emojiAnalysis = this.analyzeEmojis(relevantMessages);
            const patternAnalysis = this.analyzePatterns(relevantMessages);
            const timingAnalysis = this.analyzeTiming(relevantMessages);
            const lengthAnalysis = this.analyzeMessageLength(relevantMessages);
            const intensityAnalysis = this.analyzeIntensity(relevantMessages);

            // Combine all analyses
            const combinedScores = this.combineAnalyses({
                wordAnalysis,
                emojiAnalysis,
                patternAnalysis,
                timingAnalysis,
                lengthAnalysis,
                intensityAnalysis
            });

            // Determine dominant mood
            const moodData = this.determineMood(combinedScores, relevantMessages);

            // Cache the result
            this.cacheMoodData(cacheKey, moodData);

            console.log(`MoodAnalyzer: Detected mood: ${moodData.mood} (${moodData.confidence}) for ${conversationId}`);
            return moodData;

        } catch (error) {
            console.error('MoodAnalyzer: Error analyzing mood:', error);
            const neutralMood = this.createNeutralMood();
            this.cacheMoodData(cacheKey, neutralMood);
            return neutralMood;
        }
    }

    /**
     * Get relevant messages for mood analysis
     */
    getRelevantMessages(messages) {
        if (!messages || messages.length === 0) {
            return [];
        }

        // Filter for user's messages (outgoing) and recent messages
        const userMessages = messages
            .filter(m => m.isOutgoing === true)
            .slice(-this.ANALYSIS_WINDOW);

        // If no user messages, use all messages
        if (userMessages.length === 0) {
            return messages.slice(-this.ANALYSIS_WINDOW);
        }

        return userMessages;
    }

    /**
     * Analyze words for mood indicators
     */
    analyzeWords(messages) {
        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        let totalWords = 0;

        messages.forEach(message => {
            const text = (message.message || '').toLowerCase();
            const words = text.split(/\s+/).filter(word => word.length > 0);

            words.forEach(word => {
                totalWords++;

                // Check against mood dictionaries
                Object.keys(this.MOOD_WEIGHTS).forEach(mood => {
                    const moodData = this.MOOD_WEIGHTS[mood];

                    // Check word matches
                    if (moodData.words.includes(word)) {
                        scores[mood] += moodData.weight;
                    }

                    // Check partial matches
                    moodData.words.forEach(indicator => {
                        if (word.includes(indicator) || indicator.includes(word)) {
                            scores[mood] += moodData.weight * 0.5;
                        }
                    });
                });
            });
        });

        // Normalize scores
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalWords > 0 ? scores[mood] / totalWords : 0;
        });

        return {
            scores: normalizedScores,
            totalWords,
            dominant: this.getDominantMood(normalizedScores)
        };
    }

    /**
     * Analyze emojis for mood indicators
     */
    analyzeEmojis(messages) {
        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        let totalEmojis = 0;

        messages.forEach(message => {
            const text = message.message || '';

            // Extract emojis
            const emojis = text.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu) || [];

            emojis.forEach(emoji => {
                totalEmojis++;

                Object.keys(this.MOOD_WEIGHTS).forEach(mood => {
                    const moodData = this.MOOD_WEIGHTS[mood];
                    if (moodData.emojis.includes(emoji)) {
                        scores[mood] += moodData.weight;
                    }
                });
            });
        });

        // Normalize scores
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalEmojis > 0 ? scores[mood] / totalEmojis : 0;
        });

        return {
            scores: normalizedScores,
            totalEmojis,
            dominant: this.getDominantMood(normalizedScores)
        };
    }

    /**
     * Analyze text patterns for mood indicators
     */
    analyzePatterns(messages) {
        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        let totalPatterns = 0;

        messages.forEach(message => {
            const text = message.message || '';

            Object.keys(this.MOOD_WEIGHTS).forEach(mood => {
                const moodData = this.MOOD_WEIGHTS[mood];

                moodData.patterns.forEach(pattern => {
                    const matches = text.match(pattern);
                    if (matches) {
                        scores[mood] += matches.length * moodData.weight;
                        totalPatterns += matches.length;
                    }
                });
            });
        });

        // Normalize scores
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalPatterns > 0 ? scores[mood] / totalPatterns : 0;
        });

        return {
            scores: normalizedScores,
            totalPatterns,
            dominant: this.getDominantMood(normalizedScores)
        };
    }

    /**
     * Analyze message timing patterns
     */
    analyzeTiming(messages) {
        if (messages.length < 2) {
            return { scores: { happy: 0.25, busy: 0.25, serious: 0.25, neutral: 0.25 }, dominant: 'neutral' };
        }

        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        const timestamps = messages.map(m => m.timestamp).sort((a, b) => a - b);

        // Analyze response times
        for (let i = 1; i < timestamps.length; i++) {
            const timeDiff = timestamps[i] - timestamps[i - 1];

            if (timeDiff < 5000) { // Fast responses (happy/engaged)
                scores.happy += 0.1;
            } else if (timeDiff > 30000) { // Slow responses (busy/away)
                scores.busy += 0.2;
            } else if (timeDiff > 60000) { // Very slow responses (serious/considering)
                scores.serious += 0.1;
            } else {
                scores.neutral += 0.1;
            }
        }

        // Normalize scores
        const totalScore = Object.values(scores).reduce((sum, score) => sum + score, 0);
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalScore > 0 ? scores[mood] / totalScore : 0.25;
        });

        return {
            scores: normalizedScores,
            dominant: this.getDominantMood(normalizedScores),
            avgResponseTime: this.calculateAverageResponseTime(timestamps)
        };
    }

    /**
     * Analyze message length patterns
     */
    analyzeMessageLength(messages) {
        if (messages.length === 0) {
            return { scores: { happy: 0.25, busy: 0.25, serious: 0.25, neutral: 0.25 }, dominant: 'neutral' };
        }

        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        const lengths = messages.map(m => (m.message || '').length);

        const avgLength = lengths.reduce((sum, len) => sum + len, 0) / lengths.length;

        // Very short messages (busy)
        if (avgLength < 10) {
            scores.busy += 0.3;
        }
        // Very long messages (serious)
        else if (avgLength > 100) {
            scores.serious += 0.2;
        }
        // Medium messages (happy/engaged)
        else if (avgLength >= 20 && avgLength <= 50) {
            scores.happy += 0.2;
        }
        // Default to neutral
        else {
            scores.neutral += 0.3;
        }

        // Normalize scores
        const totalScore = Object.values(scores).reduce((sum, score) => sum + score, 0);
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalScore > 0 ? scores[mood] / totalScore : 0.25;
        });

        return {
            scores: normalizedScores,
            dominant: this.getDominantMood(normalizedScores),
            averageLength: avgLength
        };
    }

    /**
     * Analyze message intensity (punctuation, capitalization)
     */
    analyzeIntensity(messages) {
        const scores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        let totalIntensity = 0;

        messages.forEach(message => {
            const text = message.message || '';

            // Exclamation marks (happy/excited)
            const exclamations = (text.match(/!/g) || []).length;
            if (exclamations > 0) {
                scores.happy += exclamations * 0.1;
                totalIntensity += exclamations;
            }

            // Question marks (serious/inquisitive)
            const questions = (text.match(/\?/g) || []).length;
            if (questions > 0) {
                scores.serious += questions * 0.1;
                totalIntensity += questions;
            }

            // All caps (serious/emphatic)
            if (text === text.toUpperCase() && text.length > 3) {
                scores.serious += 0.2;
                totalIntensity += 1;
            }

            // Multiple punctuation (excited)
            const punctuation = (text.match(/[.!?]{2,}/g) || []).length;
            if (punctuation > 0) {
                scores.happy += punctuation * 0.05;
                totalIntensity += punctuation;
            }
        });

        // Normalize scores
        const normalizedScores = {};
        Object.keys(scores).forEach(mood => {
            normalizedScores[mood] = totalIntensity > 0 ? scores[mood] / totalIntensity : 0.25;
        });

        return {
            scores: normalizedScores,
            dominant: this.getDominantMood(normalizedScores),
            totalIntensity
        };
    }

    /**
     * Combine all analyses into final mood determination
     */
    combineAnalyses(analyses) {
        const combinedScores = { happy: 0, busy: 0, serious: 0, neutral: 0 };
        const weights = {
            wordAnalysis: 0.3,
            emojiAnalysis: 0.25,
            patternAnalysis: 0.2,
            timingAnalysis: 0.15,
            lengthAnalysis: 0.05,
            intensityAnalysis: 0.05
        };

        Object.keys(analyses).forEach(analysisType => {
            const analysis = analyses[analysisType];
            const weight = weights[analysisType];

            if (analysis && analysis.scores) {
                Object.keys(analysis.scores).forEach(mood => {
                    combinedScores[mood] += (analysis.scores[mood] || 0) * weight;
                });
            }
        });

        // Normalize combined scores
        const totalScore = Object.values(combinedScores).reduce((sum, score) => sum + score, 0);
        const normalizedScores = {};
        Object.keys(combinedScores).forEach(mood => {
            normalizedScores[mood] = totalScore > 0 ? combinedScores[mood] / totalScore : 0.25;
        });

        return {
            scores: normalizedScores,
            dominant: this.getDominantMood(normalizedScores),
            analyses: analyses
        };
    }

    /**
     * Get dominant mood from scores
     */
    getDominantMood(scores) {
        let maxScore = 0;
        let dominantMood = 'neutral';

        Object.keys(scores).forEach(mood => {
            if (scores[mood] > maxScore) {
                maxScore = scores[mood];
                dominantMood = mood;
            }
        });

        return dominantMood;
    }

    /**
     * Determine final mood with confidence
     */
    determineMood(combinedScores, messages) {
        const dominantMood = combinedScores.dominant;
        const confidence = combinedScores.scores[dominantMood];

        // Check for mood consistency
        const consistency = this.calculateMoodConsistency(combinedScores);

        // Adjust confidence based on consistency
        const adjustedConfidence = confidence * consistency;

        // Get mood signals for explanation
        const signals = this.getMoodSignals(combinedScores, messages);

        return {
            mood: dominantMood,
            confidence: Math.min(adjustedConfidence, 0.95), // Cap at 95%
            signals: signals,
            scores: combinedScores.scores,
            analyses: combinedScores.analyses,
            messageCount: messages.length,
            timestamp: Date.now()
        };
    }

    /**
     * Calculate mood consistency (how concentrated the scores are)
     */
    calculateMoodConsistency(combinedScores) {
        const scores = combinedScores.scores;
        const values = Object.values(scores);

        if (values.length === 0) return 0.5;

        const maxScore = Math.max(...values);
        const secondMaxScore = [...values].sort((a, b) => b - a)[1] || 0;

        // If there's a clear winner, consistency is high
        if (maxScore > secondMaxScore * 1.5) {
            return 0.9;
        }
        // If scores are close, consistency is lower
        else if (maxScore - secondMaxScore < 0.1) {
            return 0.5;
        }
        // Moderate consistency
        else {
            return 0.7;
        }
    }

    /**
     * Get mood signals for explanation
     */
    getMoodSignals(combinedScores, messages) {
        const signals = [];
        const analyses = combinedScores.analyses;

        // Word analysis signals
        if (analyses.wordAnalysis) {
            if (analyses.wordAnalysis.totalWords > 0) {
                signals.push(`word_analysis_${analyses.wordAnalysis.dominant}`);
            }
        }

        // Emoji analysis signals
        if (analyses.emojiAnalysis) {
            if (analyses.emojiAnalysis.totalEmojis > 0) {
                signals.push(`emoji_analysis_${analyses.emojiAnalysis.dominant}`);
            }
        }

        // Pattern analysis signals
        if (analyses.patternAnalysis) {
            if (analyses.patternAnalysis.totalPatterns > 0) {
                signals.push(`pattern_analysis_${analyses.patternAnalysis.dominant}`);
            }
        }

        // Timing analysis signals
        if (analyses.timingAnalysis && analyses.timingAnalysis.avgResponseTime) {
            const avgTime = analyses.timingAnalysis.avgResponseTime;
            if (avgTime < 5000) {
                signals.push('quick_responses');
            } else if (avgTime > 30000) {
                signals.push('slow_responses');
            }
        }

        // Length analysis signals
        if (analyses.lengthAnalysis && analyses.lengthAnalysis.averageLength) {
            const avgLen = analyses.lengthAnalysis.averageLength;
            if (avgLen < 10) {
                signals.push('short_messages');
            } else if (avgLen > 100) {
                signals.push('long_messages');
            }
        }

        // Intensity analysis signals
        if (analyses.intensityAnalysis && analyses.intensityAnalysis.totalIntensity > 0) {
            signals.push('high_intensity');
        }

        return signals;
    }

    /**
     * Create neutral mood
     */
    createNeutralMood() {
        return {
            mood: 'neutral',
            confidence: 0.5,
            signals: ['no_history'],
            scores: { happy: 0.25, busy: 0.25, serious: 0.25, neutral: 0.25 },
            messageCount: 0,
            timestamp: Date.now()
        };
    }

    /**
     * Calculate average response time
     */
    calculateAverageResponseTime(timestamps) {
        if (timestamps.length < 2) return 0;

        const responseTimes = [];
        for (let i = 1; i < timestamps.length; i++) {
            const diff = timestamps[i] - timestamps[i - 1];
            if (diff > 0 && diff < 300000) { // Within 5 minutes
                responseTimes.push(diff);
            }
        }

        return responseTimes.length > 0
            ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
            : 0;
    }

    /**
     * Cache mood data
     */
    cacheMoodData(cacheKey, moodData) {
        this.moodCache.set(cacheKey, {
            moodData: moodData,
            timestamp: Date.now()
        });

        // Clean old cache entries
        this.cleanCache();
    }

    /**
     * Clean expired cache entries
     */
    cleanCache() {
        const now = Date.now();
        let cleaned = 0;

        for (const [key, value] of this.moodCache.entries()) {
            if (now - value.timestamp > this.CACHE_EXPIRY_MS) {
                this.moodCache.delete(key);
                cleaned++;
            }
        }

        if (cleaned > 0) {
            console.log(`MoodAnalyzer: Cleaned ${cleaned} expired cache entries`);
        }
    }

    /**
     * Get mood-based reply adjustments
     */
    getMoodAdjustments(moodData) {
        const adjustments = {
            emojiPolicy: 'Use emojis sparingly.',
            toneHint: 'Match the conversation tone naturally.',
            lengthHint: 'Keep reply concise.',
            styleHint: 'Follow user\'s personal writing style.'
        };

        switch (moodData.mood) {
            case 'happy':
                adjustments.emojiPolicy = 'Use more positive emojis, including stringing 2-3 together.';
                adjustments.toneHint = 'Be enthusiastic and warm. Use positive language and friendly tone.';
                adjustments.lengthHint = 'Can be slightly longer and more expressive.';
                adjustments.styleHint = 'Be energetic and engaging. Use exclamation points and positive expressions.';
                break;

            case 'busy':
                adjustments.emojiPolicy = 'Use minimal or no emojis.';
                adjustments.toneHint = 'Be brief and direct. Get straight to the point.';
                adjustments.lengthHint = 'Keep it very short and concise.';
                adjustments.styleHint = 'Use short sentences. Be efficient with your words.';
                break;

            case 'serious':
                adjustments.emojiPolicy = 'Use formal or no emojis. Use professional emojis like 📋 or 📌 if needed.';
                adjustments.toneHint = 'Be thoughtful and measured. Use proper grammar and formal language.';
                adjustments.lengthHint = 'Can be detailed and comprehensive.';
                adjustments.styleHint = 'Use proper punctuation and complete sentences. Avoid slang and casual expressions.';
                break;

            case 'neutral':
            default:
                adjustments.emojiPolicy = 'Use emojis occasionally and appropriately.';
                adjustments.toneHint = 'Match the conversation tone naturally.';
                adjustments.lengthHint = 'Keep reply balanced and conversational.';
                adjustments.styleHint = 'Follow user\'s personal writing style.';
                break;
        }

        return adjustments;
    }

    /**
     * Get mood statistics
     */
    getStats() {
        return {
            cachedMoods: this.moodCache.size,
            cacheExpiry: this.CACHE_EXPIRY_MS,
            analysisWindow: this.ANALYSIS_WINDOW
        };
    }

    /**
     * Reset all caches (for testing)
     */
    reset() {
        console.log('MoodAnalyzer: Resetting all caches');
        this.moodCache.clear();
    }
}

// Export for use in ReplyService and other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncMoodAnalyzer = MoodAnalyzer;
        console.log('PersonaSync AI: Mood Analyzer loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = MoodAnalyzer;
    }
})();
