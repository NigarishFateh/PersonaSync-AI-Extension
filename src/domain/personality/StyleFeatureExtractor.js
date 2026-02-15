/**
 * Style Feature Extractor
 * Responsible for computing linguistic style metrics from user messages.
 * Extracts: length, emoji usage, punctuation patterns, formality, slang, etc.
 */

(function () {
    'use strict';

    class StyleFeatureExtractor {
        constructor() {
            this.slangList = [
                'lol', 'lmao', 'brb', 'idk', 'omw', 'nvm', 'tbh', 'imo', 'btw', 'rn', 'afaik', 'fyi', 'haha', 'hmm', 'uh', 'ah', 'ok', 'okay', 'yep', 'yeah', 'nah', 'pk', 'k', 'sry', 'plz', 'pls',
                'gonna', 'wanna', 'kinda', 'sorta', 'ngl', 'fr', 'smh', 'np', 'gotcha'
            ];

            this.formalMarkers = [
                'sincere', 'sincerely', 'regard', 'regards', 'kindly', 'please', 'thank', 'thanks', 'apologies', 'furthermore', 'nevertheless', 'dear', 'respected', 'appreciate', 'confirmed', 'would', 'could'
            ];

            this.emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]/gu;
        }

        /**
         * Analyze a single message string or object to extract style features
         * @param {string|object} messageInput - The message text or message object
         * @returns {object} Feature set
         */
        extract(messageInput) {
            const text = (typeof messageInput === 'string' ? messageInput : (messageInput.text || messageInput.message || '')).trim();
            if (!text) return null;

            return {
                length: this.calculateLength(text),
                emojiDensity: this.calculateEmojiDensity(text),
                punctuation: this.analyzePunctuation(text),
                casing: this.analyzeCasing(text),
                formality: this.calculateFormality(text),
                slang: this.calculateSlangUsage(text),
                wordChoice: this.analyzeWordChoice(text)
            };
        }

        /**
         * Calculate avg sentence words and char length
         */
        calculateLength(text) {
            const words = text.split(/\s+/).filter(w => w.length > 0);
            return {
                charCount: text.length,
                wordCount: words.length,
                avgWordLength: words.length > 0 ? text.length / words.length : 0
            };
        }

        /**
         * Calculate emoji usage metrics
         */
        calculateEmojiDensity(text) {
            const matches = text.match(this.emojiRegex) || [];
            const words = text.split(/\s+/).length;
            return {
                count: matches.length,
                density: words > 0 ? matches.length / words : 0,
                unique: new Set(matches).size,
                list: matches
            };
        }

        /**
         * Analyze punctuation habits
         */
        analyzePunctuation(text) {
            const len = text.length || 1;
            return {
                exclamation: (text.match(/!/g) || []).length,
                question: (text.match(/\?/g) || []).length,
                ellipsis: (text.match(/\.\.\./g) || []).length,
                period: (text.match(/\./g) || []).length,
                comma: (text.match(/,/g) || []).length,
                density: (text.match(/[!?,.]/g) || []).length / len
            };
        }

        /**
         * Analyze capitalization style
         */
        analyzeCasing(text) {
            if (!text) return 'neutral';

            const letters = text.replace(/[^a-zA-Z]/g, '');
            if (letters.length === 0) return 'neutral';

            const upper = letters.replace(/[^A-Z]/g, '').length;
            const ratio = upper / letters.length;

            if (ratio === 1 && letters.length > 3) return 'shout'; // ALL CAPS
            if (ratio === 0 && text.length > 0) return 'lowercase'; // all lowercase

            // Check for initial lowercase (informality)
            const firstChar = text.charAt(0);
            if (firstChar === firstChar.toLowerCase() && firstChar !== firstChar.toUpperCase()) {
                return 'relaxed';
            }

            return 'standard';
        }

        /**
         * Calculate formality score
         */
        calculateFormality(text) {
            const lower = text.toLowerCase();
            let score = 0;
            let foundformal = 0;

            this.formalMarkers.forEach(word => {
                if (lower.includes(word)) foundformal++;
            });

            const words = text.split(/\s+/).length;
            return {
                score: foundformal / (words || 1),
                count: foundformal
            };
        }

        /**
         * Calculate slang usage
         */
        calculateSlangUsage(text) {
            const lower = text.toLowerCase();
            const words = lower.split(/\s+/);
            let foundSlang = 0;

            this.slangList.forEach(slang => {
                // Check whole words to avoid partial matches
                if (words.includes(slang)) foundSlang++;
            });

            return {
                score: foundSlang / (words.length || 1),
                count: foundSlang
            };
        }

        /**
         * Analyze basic word complexity and sentiment placeholders
         */
        analyzeWordChoice(text) {
            const words = text.split(/\s+/);
            const longWords = words.filter(w => w.length > 6).length;

            return {
                complexity: longWords / (words.length || 1)
            };
        }
    }

    // Expose to window/global scope
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncStyleFeatureExtractor = StyleFeatureExtractor;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = StyleFeatureExtractor;
    }

})();
