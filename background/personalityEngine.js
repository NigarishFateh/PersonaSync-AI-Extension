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

        messages.forEach(msg => {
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

        const msgCount = messages.length;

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
            emotionalTone: this.estimateTone(messages),
            lastAnalyzed: Date.now()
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
