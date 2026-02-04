/**
 * PersonaSync AI - Personality Engine
 * Extracts personality signals and linguistic features from chat history
 */

class PersonalityEngine {
    constructor() {
        this.slangList = ['lol', 'lmao', 'brb', 'idk', 'omw', 'nvm', 'tbh', 'imo', 'btw', 'rn', 'afaik', 'fyi'];
        this.formalMarkers = ['sincerely', 'regards', 'kindly', 'please', 'thank you', 'apologies', 'furthermore', 'nevertheless'];
    }

    /**
     * Analyze a collection of messages to generate a personality profile
     * @param {Array<Object>} messages - Array of message objects
     * @returns {Object} Personality profile
     */
    analyzeMessages(messages) {
        if (!messages || messages.length === 0) return null;

        // Filter for outgoing messages for linguistic analysis
        const outgoingMessages = messages.filter(m => m.isOutgoing);

        // If we only have incoming messages, we can't analyze personality
        if (outgoingMessages.length === 0) return null;

        let totalLength = 0;
        let emojiCount = 0;
        let exclamationCount = 0;
        let questionCount = 0;
        let dotDotDotCount = 0;
        let uppercaseCount = 0;
        let totalWords = 0;
        let slangCount = 0;
        let formalCount = 0;

        const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]/gu;

        outgoingMessages.forEach(msg => {
            const text = msg.message || '';
            totalLength += text.length;

            const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 0);
            totalWords += words.length;

            // Emoji detection
            const emojis = text.match(emojiRegex);
            if (emojis) emojiCount += emojis.length;

            // Punctuation habits
            exclamationCount += (text.match(/!/g) || []).length;
            questionCount += (text.match(/\?/g) || []).length;
            dotDotDotCount += (text.match(/\.\.\./g) || []).length;

            // Case sensitivity (Formality signal)
            const caps = text.match(/[A-Z]/g);
            if (caps) uppercaseCount += caps.length;

            // Slang detection
            words.forEach(word => {
                if (this.slangList.includes(word)) slangCount++;
                if (this.formalMarkers.includes(word)) formalCount++;
            });
        });

        const msgCount = outgoingMessages.length;
        const timingStats = this.analyzeTiming(messages);

        return {
            usageStats: {
                totalMessages: msgCount,
                avgLength: totalLength / msgCount,
                avgWords: totalWords / msgCount,
            },
            linguisticFeatures: {
                emojiFrequency: emojiCount / msgCount,
                punctuationStyle: {
                    exclamationRate: exclamationCount / msgCount,
                    questionRate: questionCount / msgCount,
                    ellipsisRate: dotDotDotCount / msgCount
                },
                capitalizationIntensity: uppercaseCount / totalLength || 0,
                slangRate: slangCount / totalWords || 0,
                formalityScore: this.calculateFormality(formalCount, slangCount, totalWords)
            },
            emotionalTone: this.estimateTone(outgoingMessages),
            timing: timingStats,
            lastAnalyzed: Date.now()
        };
    }

    /**
     * Analyze response times and typing speed
     */
    analyzeTiming(messages) {
        let responseTimes = [];
        let typingIntervals = [];

        // Sort by timestamp just in case
        const sorted = [...messages].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

        for (let i = 1; i < sorted.length; i++) {
            const prev = sorted[i - 1];
            const curr = sorted[i];

            // Calculate Response Time: Time from last Incoming -> First Outgoing
            if (!prev.isOutgoing && curr.isOutgoing) {
                const diff = curr.timestamp - prev.timestamp;
                // Filter unreasonable times (e.g. > 1 hour) as they might simply be checking phone later
                if (diff > 1000 && diff < 60 * 60 * 1000) {
                    responseTimes.push(diff);
                }
            }

            // Calculate "Burst" Speed: Time between consecutive Outgoing messages
            // This roughly estimates typing speed if they are splitting sentences
            if (prev.isOutgoing && curr.isOutgoing) {
                const diff = curr.timestamp - prev.timestamp;
                if (diff > 500 && diff < 30000) { // between 0.5s and 30s
                    typingIntervals.push(diff);
                }
            }
        }

        const avgResponseTime = responseTimes.length > 0
            ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
            : 15000; // Default 15s

        // Estimate WPM based on burst intervals (very rough)
        // If we have no burst data, default to 60 WPM
        let estimatedWPM = 60;

        return {
            avgResponseTimeMs: Math.round(avgResponseTime),
            estimatedWPM: estimatedWPM // Placeholder for now, hard to calc accurately without keylogs
        };
    }

    /**
     * Formal vs Casual heuristic
     */
    calculateFormality(formalCount, slangCount, totalWords) {
        if (totalWords === 0) return 0.5;
        // Basic score between 0 (Casual) and 1 (Formal)
        let score = 0.5 + (formalCount * 0.1) - (slangCount * 0.1);
        return Math.max(0, Math.min(1, score));
    }

    /**
     * Rough emotional tone estimation
     */
    estimateTone(messages) {
        // This would ideally use a more complex model, but we'll use a basic heuristic for now
        let positive = 0;
        let negative = 0;
        const posWords = ['happy', 'good', 'great', 'awesome', 'thanks', 'thank', 'love', 'nice', 'cool'];
        const negWords = ['bad', 'sad', 'angry', 'hate', 'annoying', 'wrong', 'sorry', 'problem'];

        messages.forEach(msg => {
            const text = (msg.message || '').toLowerCase();
            posWords.forEach(w => { if (text.includes(w)) positive++; });
            negWords.forEach(w => { if (text.includes(w)) negative++; });
        });

        if (positive > negative) return 'Positive';
        if (negative > positive) return 'Negative';
        return 'Neutral';
    }

    /**
     * Merge a new message into an existing profile (incremental update)
     */
    updateProfile(currentProfile, newMessages) {
        // For simplicity, we re-run full analysis or we could merge
        // Re-analyzing recent context is usually more accurate for "current" persona
        return this.analyzeMessages(newMessages);
    }
}

const personaSyncEngine = new PersonalityEngine();
