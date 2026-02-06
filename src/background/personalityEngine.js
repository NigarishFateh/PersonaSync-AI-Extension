/**
 * PersonaSync AI - Personality Engine
 * Extracts personality signals and linguistic features from chat history
 */

class PersonalityEngine {
    constructor() {
        this.slangList = ['lol', 'lmao', 'brb', 'idk', 'omw', 'nvm', 'tbh', 'imo', 'btw', 'rn', 'afaik', 'fyi', 'haha', 'hmm', 'uh', 'ah'];
        this.formalMarkers = ['sincerely', 'regards', 'kindly', 'please', 'thank you', 'apologies', 'furthermore', 'nevertheless', 'dear'];
    }

    /**
     * Analyze a collection of messages to generate a comprehensive Style Profile
     * @param {Array<Object>} messages - Array of message objects
     * @param {Object} profile - Existing profile object for metadata context
     * @returns {Object} Style profile
     */
    analyzeMessages(messages, profile = null) {
        if (!messages || messages.length === 0) return null;

        // Filter for outgoing messages for linguistic analysis
        const outgoingMessages = messages.filter(m => m.direction === 'outgoing' || m.isOutgoing);

        // If we only have incoming messages, we can't analyze personality
        if (outgoingMessages.length === 0) return null;

        let totalLength = 0;
        let emojiCount = 0;
        let exclamationCount = 0;
        let questionCount = 0;
        let dotDotDotCount = 0;
        let lowercaseStartCount = 0;
        let totalWords = 0;
        let slangCount = 0;
        let formalCount = 0;
        let phraseFrequencies = {};

        const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]/gu;

        outgoingMessages.forEach(msg => {
            const text = msg.message || msg.text || '';
            if (!text) return;

            totalLength += text.length;

            // Check for initial lowercase (informality signal)
            if (text.length > 0 && text[0] === text[0].toLowerCase() && text[0] !== text[0].toUpperCase()) {
                lowercaseStartCount++;
            }

            const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 0);
            totalWords += words.length;

            // Simple n-gramish phrase extraction (2ndnd word pairs)
            for (let i = 0; i < words.length - 1; i++) {
                const phrase2 = `${words[i]} ${words[i + 1]}`;
                phraseFrequencies[phrase2] = (phraseFrequencies[phrase2] || 0) + 1;
                if (i < words.length - 2) {
                    const phrase3 = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
                    phraseFrequencies[phrase3] = (phraseFrequencies[phrase3] || 0) + 1;
                }
            }

            // Word-level habits
            words.forEach(word => {
                phraseFrequencies[word] = (phraseFrequencies[word] || 0) + 1;
                if (this.slangList.includes(word)) slangCount++;
                if (this.formalMarkers.includes(word)) formalCount++;
            });

            // Emoji detection
            const emojis = text.match(emojiRegex);
            if (emojis) emojiCount += emojis.length;

            // Punctuation habits
            exclamationCount += (text.match(/!/g) || []).length;
            questionCount += (text.match(/\?/g) || []).length;
            dotDotDotCount += (text.match(/\.\.\./g) || []).length;
        });

        const msgCount = outgoingMessages.length;
        const timingStats = this.analyzeTiming(messages);

        // Learning Feedback Loop: Incorporate user edits if metadata exists
        const lastFeedback = profile && profile.metadata ? profile.metadata.lastFeedback : null;
        let feedbackNote = "";
        if (lastFeedback && lastFeedback.accuracy < 1.0) {
            feedbackNote = "Note: User recently corrected AI style. Prioritizing manual edits in baseline.";
        }

        // Find most common phrases
        const commonPhrases = Object.entries(phraseFrequencies)
            .filter(([phrase, count]) => count >= 2)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(entry => entry[0]);

        const profileData = {
            stats: {
                msgCount,
                avgLength: totalLength / msgCount,
                emojiDensity: emojiCount / msgCount,
                slangRate: slangCount / totalWords || 0,
                formalRate: formalCount / totalWords || 0,
                lowercaseStartRate: lowercaseStartCount / msgCount
            },
            traits: {
                lengthPreference: this.getLenPref(totalLength / msgCount),
                emojiUsage: this.getEmojiUsageLevel(emojiCount / msgCount),
                tone: this.calculateTone(formalCount, slangCount, totalWords),
                punctuationHabit: this.getPunctuationHabit(exclamationCount / msgCount, dotDotDotCount / msgCount),
                caseStyle: (lowercaseStartCount / msgCount) > 0.7 ? 'relaxed' : 'standard',
                grammarStyle: this.getGrammarStyle(outgoingMessages),
                preferredEmojis: this.getPreferredEmojis(outgoingMessages),
                voiceImitation: this.detectVoicePattern(outgoingMessages)
            },
            commonPhrases,
            emotionalTone: this.estimateTone(outgoingMessages),
            timing: timingStats,
            feedbackNote,
            lastAnalyzed: Date.now()
        };

        profileData.vector = this.generateVector(profileData);
        profileData.summary = this.generateSummary(profileData);

        return profileData;
    }

    /**
     * Generate a numerical fingerprint (vector) of the personality
     * @param {Object} profile 
     * @returns {Array<number>}
     */
    generateVector(profile) {
        const { stats, traits } = profile;
        return [
            stats.avgLength / 100, // Normalized length
            stats.emojiDensity,    // Emoji frequency
            stats.slangRate * 10,  // Slang intensity
            stats.formalRate * 10, // Formality intensity
            stats.lowercaseStartRate, // Relaxes/Professional casing
            traits.tone === 'formal/professional' ? 1 : 0.5,
            profile.timing.avgResponseTimeMs / 60000 // Speed factor
        ];
    }

    /**
     * Average behavioral data across multiple profiles
     * @param {Array<Object>} profiles 
     * @returns {Object} Global personality baseline
     */
    averageProfiles(profiles) {
        if (!profiles || profiles.length === 0) return null;

        const baseline = {
            stats: { avgLength: 0, emojiDensity: 0, slangRate: 0, formalRate: 0, lowercaseStartRate: 0 },
            timing: { avgResponseTimeMs: 0 },
            commonPhrases: []
        };

        profiles.forEach(p => {
            baseline.stats.avgLength += p.stats.avgLength;
            baseline.stats.emojiDensity += p.stats.emojiDensity;
            baseline.stats.slangRate += p.stats.slangRate;
            baseline.stats.formalRate += p.stats.formalRate;
            baseline.stats.lowercaseStartRate += p.stats.lowercaseStartRate;
            baseline.timing.avgResponseTimeMs += p.timing.avgResponseTimeMs;
            baseline.commonPhrases.push(...(p.commonPhrases || []));
        });

        const count = profiles.length;
        baseline.stats.avgLength /= count;
        baseline.stats.emojiDensity /= count;
        baseline.stats.slangRate /= count;
        baseline.stats.formalRate /= count;
        baseline.stats.lowercaseStartRate /= count;
        baseline.timing.avgResponseTimeMs /= count;

        // Dedupe and limit phrases
        baseline.commonPhrases = Array.from(new Set(baseline.commonPhrases)).slice(0, 15);

        // Re-generate traits based on averages
        baseline.traits = {
            lengthPreference: this.getLenPref(baseline.stats.avgLength),
            emojiUsage: this.getEmojiUsageLevel(baseline.stats.emojiDensity),
            tone: this.calculateTone(baseline.stats.formalRate, baseline.stats.slangRate, 1),
            caseStyle: baseline.stats.lowercaseStartRate > 0.7 ? 'relaxed' : 'standard'
        };

        baseline.summary = this.generateSummary(baseline);
        baseline.vector = this.generateVector(baseline);

        return baseline;
    }

    getLenPref(avg) {
        if (avg < 20) return 'short/concise';
        if (avg < 60) return 'medium/conversational';
        return 'lengthy/detailed';
    }

    getEmojiUsageLevel(rate) {
        if (rate === 0) return 'none';
        if (rate < 0.3) return 'occasional';
        return 'frequent';
    }

    getPunctuationHabit(excRate, ellRate) {
        let habits = [];
        if (excRate > 1.5) habits.push('uses many exclamation marks');
        if (ellRate > 0.5) habits.push('uses ellipses (...) often');
        return habits.length > 0 ? habits.join(', ') : 'standard';
    }

    calculateTone(formal, slang, total) {
        const score = 0.5 + (formal * 2 / (total || 1)) - (slang * 2 / (total || 1));
        if (score > 0.6) return 'formal/professional';
        if (score < 0.4) return 'casual/informal';
        return 'neutral/balanced';
    }

    getGrammarStyle(messages) {
        let errorLikelihood = 0;
        const commonTypos = ['your', 'youre', 'their', 'there', 'its', 'its', 'dont', 'doesnt'];
        let foundErrors = 0;

        messages.forEach(msg => {
            const text = (msg.message || '').toLowerCase();
            commonTypos.forEach(typo => {
                if (text.includes(typo)) foundErrors++;
            });
        });

        errorLikelihood = foundErrors / (messages.length || 1);
        if (errorLikelihood > 0.5) return 'casual/imperfect';
        if (errorLikelihood > 0.1) return 'occasionally loose';
        return 'precise';
    }

    getPreferredEmojis(messages) {
        const emojiFreq = {};
        const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]/gu;

        messages.forEach(msg => {
            const emojis = (msg.message || '').match(emojiRegex);
            if (emojis) {
                emojis.forEach(e => {
                    emojiFreq[e] = (emojiFreq[e] || 0) + 1;
                });
            }
        });

        return Object.entries(emojiFreq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(e => e[0]);
    }

    detectVoicePattern(messages) {
        let dictationProbability = 0;
        messages.forEach(msg => {
            const text = msg.message || '';
            const words = text.split(' ').length;
            const hasPunctuation = /[.!?,]/.test(text);

            // If message is long (>15 words) and has zero punctuation, it might be dictation
            if (words > 15 && !hasPunctuation) dictationProbability += 0.4;
            // Spelled out punctuation names (common in some dictation tools)
            if (/\b(period|comma|question mark)\b/i.test(text)) dictationProbability += 0.6;
        });

        return (dictationProbability / messages.length) > 0.3 ? 'enabled' : 'disabled';
    }

    /**
     * Generate a human-readable style summary for the LLM injection
     */
    generateSummary(profile) {
        const { traits, commonPhrases, feedbackNote } = profile;
        const prefix = feedbackNote ? `${feedbackNote} ` : "";
        const phrasesText = commonPhrases.length > 0 ? `Commonly uses phrases like: "${commonPhrases.slice(0, 3).join('", "')}".` : '';
        const emojisText = (traits.preferredEmojis && traits.preferredEmojis.length > 0) ? `Regularly uses these emojis: ${traits.preferredEmojis.join(' ')}.` : '';

        const voiceHint = traits.voiceImitation === 'enabled' ? "User likely uses voice-to-text; use longer sentences with minimal punctuation." : "";

        return prefix + `User style: ${traits.tone} and ${traits.lengthPreference}. ` +
            `Grammar: ${traits.grammarStyle}. ` +
            `Emoji usage: ${traits.emojiUsage}. ${emojisText} ` +
            `Punctuation habits: ${traits.punctuationHabit}. ` +
            `Sentence casing: ${traits.caseStyle}. ` +
            voiceHint + " " +
            phrasesText;
    }

    /**
     * Analyze response times
     */
    analyzeTiming(messages) {
        let responseTimes = [];
        const sorted = [...messages].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

        for (let i = 1; i < sorted.length; i++) {
            const prev = sorted[i - 1];
            const curr = sorted[i];
            const prevOutgoing = prev.direction === 'outgoing' || prev.isOutgoing;
            const currOutgoing = curr.direction === 'outgoing' || curr.isOutgoing;

            if (!prevOutgoing && currOutgoing) {
                const diff = curr.timestamp - prev.timestamp;
                if (diff > 1000 && diff < 30 * 60 * 1000) {
                    responseTimes.push(diff);
                }
            }
        }

        const avgResponseTime = responseTimes.length > 0
            ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
            : 30000;

        return {
            avgResponseTimeMs: Math.round(avgResponseTime)
        };
    }
    /**
     * Rough emotional tone estimation
     */
    estimateTone(messages) {
        let positive = 0;
        let negative = 0;
        const posWords = ['happy', 'good', 'great', 'awesome', 'thanks', 'cool', 'love', 'nice', 'haha'];
        const negWords = ['bad', 'sad', 'angry', 'hate', 'annoying', 'sorry', 'problem', 'ugh'];

        messages.forEach(msg => {
            const text = (msg.message || msg.text || '').toLowerCase();
            posWords.forEach(w => { if (text.includes(w)) positive++; });
            negWords.forEach(w => { if (text.includes(w)) negative++; });
        });

        if (positive > negative) return 'Positive';
        if (negative > positive) return 'Negative';
        return 'Neutral';
    }

    /**
     * Re-analyze context
     */
    async updateProfile(messages) {
        return this.analyzeMessages(messages);
    }
}

// Export for service worker - self is the global scope in background worker
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonalityEngine = PersonalityEngine;
        globalScope.personaSyncEngine = new PersonalityEngine();
        console.log('PersonaSync AI: Personality Engine initialized');
    }
})();

