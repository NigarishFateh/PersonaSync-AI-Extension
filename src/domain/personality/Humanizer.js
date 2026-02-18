/**
 * PersonaSync AI - Humanization Layer
 * Post-processes AI replies to ensure they feel authentically human
 */

class Humanizer {
    constructor() {
        this.commonTypos = {
            'don\'t': 'dont',
            'can\'t': 'cant',
            'it\'s': 'its',
            'you\'re': 'youre',
            'I\'m': 'im',
            'i\'m': 'im',
            'won\'t': 'wont',
            'shouldn\'t': 'shouldnt',
            'wouldn\'t': 'wouldnt',
            'couldn\'t': 'couldnt',
            'thanks': 'thx',
            'nothing': 'nothin',
            'going': 'goin',
            'doing': 'doin',
            'nahi': 'nai',
            'thik': 'theek',
            'acha': 'achha',
            'mein': 'main',
            'rha': 'raha',
            'kr': 'kar'
        };
    }

    /**
     * Apply humanization transformations based on personality profile
     * @param {string} text - The raw AI suggestion
     * @param {Object} profile - User personality profile
     * @param {Object} options - Manual overrides { emojiIntensity, styleOverride }
     * @returns {string} Humanized text
     */
    humanize(text, profile, options = {}) {
        let result = text;

        // 1. Case Sensitivity Adjustment
        if (profile?.traits?.caseStyle === 'relaxed' || options.styleOverride === 'casual') {
            if (Math.random() < 0.8) {
                // Occasionally lowercase the first letter
                result = result.charAt(0).toLowerCase() + result.slice(1);
            }
        }

        // 2. Grammar Downgrade (Controlled Imperfections)
        if (profile?.traits?.grammarStyle === 'casual/imperfect' || options.styleOverride === 'casual') {
            Object.entries(this.commonTypos).forEach(([correct, typo]) => {
                // 30% chance to use the typo version if the correct version is present
                if (result.includes(correct) && Math.random() < 0.3) {
                    const regex = new RegExp(correct.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
                    result = result.replace(regex, typo);
                }
            });
        }

        // 3. Probabilistic Emoji Insertion
        const emojiIntensity = options.emojiIntensity !== undefined ? options.emojiIntensity : 50;
        const emojiUsage = profile?.traits?.emojiUsage || 'occasional';
        const preferredEmojis = profile?.traits?.preferredEmojis || ['👍', '😊', '🙌'];

        const alreadyHasEmoji = /[\u{1F300}-\u{1F9FF}]/u.test(result);

        // Probability logic for adding an emoji if it's missing
        let addChance = 0;
        if (emojiIntensity > 80) addChance = 0.9;
        else if (emojiIntensity > 50 || emojiUsage === 'frequent') addChance = 0.5;
        else if (emojiIntensity > 20 || emojiUsage === 'occasional') addChance = 0.2;

        if (!alreadyHasEmoji && Math.random() < addChance && preferredEmojis.length > 0) {
            const randomEmoji = preferredEmojis[Math.floor(Math.random() * preferredEmojis.length)];
            result += ' ' + randomEmoji;
        }

        // 4. Punctuation Tweak
        if (profile?.traits?.punctuationHabit?.includes('ellipses') && !result.endsWith('...') && Math.random() < 0.2) {
            result = result.replace(/[.!]$/, '...');
        }

        return result;
    }
}

// Export for service worker
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncHumanizer = Humanizer;
        globalScope.personaSyncHumanizer = new Humanizer();
    }
})();
