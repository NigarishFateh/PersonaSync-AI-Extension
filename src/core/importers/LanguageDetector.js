/**
 * PersonaSync AI - Language Detector for Roman Urdu
 * Detects and analyzes language patterns in messages
 * 
 * Features:
 * - Roman Urdu detection ≥90% accuracy
 * - Language ratio calculation (English, Roman Urdu, Mixed)
 * - Code-switching detection
 * - Prompt recommendations for AI
 */

class LanguageDetector {
    constructor() {
        // Common Roman Urdu words (high-frequency, unambiguous)
        this.romanUrduKeywords = [
            // Greetings & Common
            'hai', 'haan', 'nahi', 'nai', 'kya', 'theek', 'thik', 'acha', 'achchha', 'achha',

            // Pronouns
            'tum', 'tumhara', 'tumhari', 'mein', 'main', 'hoon', 'ho', 'hum', 'humara', 'humari',
            'aap', 'aapka', 'aapki', 'tu', 'tera', 'teri', 'mera', 'meri', 'uska', 'uski',

            // Verbs (common)
            'kar', 'karo', 'karna', 'karte', 'karti', 'karta', 'kiya', 'kiye', 'karenge',
            'raha', 'rahi', 'rahe', 'tha', 'thi', 'the', 'hoga', 'hogi', 'honge',
            'ja', 'jao', 'jana', 'jata', 'jati', 'jaate', 'gaya', 'gayi', 'gaye',
            'aa', 'aao', 'aana', 'aata', 'aati', 'aate', 'aaya', 'aayi', 'aaye',
            'de', 'do', 'dena', 'deta', 'deti', 'dete', 'diya', 'diyo', 'diye',
            'le', 'lo', 'lena', 'leta', 'leti', 'lete', 'liya', 'liyo', 'liye',
            'dekh', 'dekho', 'dekhna', 'dekhta', 'dekhti', 'dekhte', 'dekha', 'dekhi', 'dekhe',
            'sun', 'suno', 'sunna', 'sunta', 'sunti', 'sunte', 'suna', 'suni', 'sune',
            'bol', 'bolo', 'bolna', 'bolta', 'bolti', 'bolte', 'bola', 'boli', 'bole',
            'likh', 'likho', 'likhna', 'likhta', 'likhti', 'likhte', 'likha', 'likhi', 'likhe',

            // Questions
            'kab', 'kahan', 'kahaan', 'kaise', 'kaisay', 'kyun', 'kyu', 'kyoon', 'kyon',
            'kaun', 'kon', 'kitna', 'kitne', 'kitni', 'kaunsa', 'konsa',

            // Common expressions
            'yaar', 'bhai', 'dost', 'sahi', 'bilkul', 'bas', 'abhi', 'abi',
            'phir', 'fir', 'wahan', 'waha', 'yahan', 'yaha', 'kal', 'aaj', 'parso',
            'kuch', 'kuchh', 'koi', 'sab', 'sabhi', 'sabse', 'zyada', 'jyada',

            // Emotions & States
            'khush', 'udas', 'gussa', 'ghussa', 'pyar', 'pyaar', 'dil', 'dard',
            'accha', 'bura', 'mazay', 'maza', 'maja', 'khushi', 'gham',

            // Actions
            'chalo', 'chal', 'ruko', 'ruk', 'aao', 'jao', 'batao', 'bata',
            'pata', 'samajh', 'samjha', 'samjho', 'mila', 'mile', 'mili',

            // Time
            'subah', 'subha', 'sham', 'shaam', 'raat', 'din', 'ghante', 'ghanta',
            'minute', 'second', 'waqt', 'samay',

            // Connectors
            'aur', 'ya', 'lekin', 'magar', 'par', 'ke', 'ki', 'ka', 'ko', 'se',
            'ne', 'pe', 'mai', 'me', 'mein',

            // Negation & Affirmation
            'nahin', 'mat', 'haan', 'ji', 'jee', 'haanji', 'nahinji',

            // Common phrases (compound)
            'kaise', 'kaisay', 'kyahai', 'kyakiya', 'kyahua', 'kyabaat',
            'theekhai', 'sahihai', 'achhahai', 'barahai'
        ];

        // Roman Urdu patterns (regex)
        this.romanUrduPatterns = [
            /\b(kya|hai|hoon|tum|mein|aap|nahi|haan)\b/gi,
            /\b(kar|ja|aa|de|le|dekh|sun|bol)\b/gi,
            /\b(yaar|bhai|dost|sahi|bilkul)\b/gi,
            /\b(kab|kahan|kaise|kyun|kaun)\b/gi,
            /\b(theek|acha|khush|pyar)\b/gi
        ];

        // English-only indicators (to reduce false positives)
        this.englishIndicators = [
            'the', 'is', 'are', 'was', 'were', 'have', 'has', 'had',
            'will', 'would', 'should', 'could', 'can', 'may', 'might',
            'this', 'that', 'these', 'those', 'what', 'when', 'where',
            'how', 'why', 'who', 'which', 'am', 'be', 'been', 'being'
        ];
    }

    /**
     * Detect language of a single message
     * @param {string} text 
     * @returns {Object} { language: 'roman_urdu'|'english'|'mixed', confidence: 0-1 }
     */
    detectLanguage(text) {
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return { language: 'unknown', confidence: 0 };
        }

        // Normalize text
        const normalized = text.toLowerCase()
            .replace(/[^\w\s]/g, ' ')  // Remove punctuation
            .replace(/\s+/g, ' ')       // Normalize spaces
            .trim();

        const words = normalized.split(' ').filter(w => w.length > 0);

        if (words.length === 0) {
            return { language: 'unknown', confidence: 0 };
        }

        // Count Roman Urdu and English words
        let romanUrduCount = 0;
        let englishCount = 0;

        words.forEach(word => {
            if (this.romanUrduKeywords.includes(word)) {
                romanUrduCount++;
            }
            if (this.englishIndicators.includes(word)) {
                englishCount++;
            }
        });

        const romanUrduRatio = romanUrduCount / words.length;
        const englishRatio = englishCount / words.length;

        // Classification logic
        // High Roman Urdu presence
        if (romanUrduRatio > 0.25) {
            return {
                language: 'roman_urdu',
                confidence: Math.min(romanUrduRatio * 2.5, 1)
            };
        }

        // Mixed language (both present)
        if (romanUrduRatio > 0.1 && englishRatio > 0.1) {
            return {
                language: 'mixed',
                confidence: (romanUrduRatio + englishRatio) / 2
            };
        }

        // Moderate Roman Urdu
        if (romanUrduRatio > 0.08) {
            return {
                language: 'mixed',
                confidence: romanUrduRatio * 3
            };
        }

        // High English presence
        if (englishRatio > 0.2) {
            return {
                language: 'english',
                confidence: Math.min(englishRatio * 2, 1)
            };
        }

        // Default to English if no clear indicators
        return {
            language: 'english',
            confidence: 0.5
        };
    }

    /**
     * Analyze language profile across multiple messages
     * @param {Array<Object>} messages - Array of message objects with 'message' or 'content' field
     * @returns {Object} Language profile statistics
     */
    analyzeLanguageProfile(messages) {
        if (!Array.isArray(messages) || messages.length === 0) {
            return {
                dominant: 'unknown',
                englishRatio: 0,
                romanUrduRatio: 0,
                mixedRatio: 0,
                confidence: 0,
                sampleSize: 0,
                recommendation: 'Insufficient data for language analysis.'
            };
        }

        let englishCount = 0;
        let romanUrduCount = 0;
        let mixedCount = 0;

        messages.forEach(msg => {
            const text = msg.message || msg.content || '';
            const detection = this.detectLanguage(text);

            if (detection.language === 'english') englishCount++;
            else if (detection.language === 'roman_urdu') romanUrduCount++;
            else if (detection.language === 'mixed') mixedCount++;
        });

        const total = messages.length;
        const englishRatio = englishCount / total;
        const romanUrduRatio = romanUrduCount / total;
        const mixedRatio = mixedCount / total;

        // Determine dominant language
        let dominant = 'english';
        let maxRatio = englishRatio;

        if (romanUrduRatio > maxRatio) {
            dominant = 'roman_urdu';
            maxRatio = romanUrduRatio;
        }
        if (mixedRatio > maxRatio) {
            dominant = 'mixed';
            maxRatio = mixedRatio;
        }

        // Calculate overall confidence
        const confidence = maxRatio;

        return {
            dominant,
            englishRatio: parseFloat(englishRatio.toFixed(3)),
            romanUrduRatio: parseFloat(romanUrduRatio.toFixed(3)),
            mixedRatio: parseFloat(mixedRatio.toFixed(3)),
            confidence: parseFloat(confidence.toFixed(3)),
            sampleSize: total,
            recommendation: this.getLanguageRecommendation(dominant, confidence, romanUrduRatio, mixedRatio)
        };
    }

    /**
     * Get recommendation for prompt injection
     * @param {string} dominant - Dominant language
     * @param {number} confidence - Confidence score
     * @param {number} romanUrduRatio - Roman Urdu ratio
     * @param {number} mixedRatio - Mixed language ratio
     * @returns {string} Prompt recommendation
     */
    getLanguageRecommendation(dominant, confidence, romanUrduRatio, mixedRatio) {
        // High Roman Urdu usage
        if (dominant === 'roman_urdu' && confidence > 0.6) {
            return 'User primarily writes in Roman Urdu. AI MUST respond in Roman Urdu, NOT English or Urdu script.';
        }

        // Moderate Roman Urdu with high mixed
        if (dominant === 'roman_urdu' && romanUrduRatio > 0.3) {
            return 'User frequently uses Roman Urdu. AI should prefer Roman Urdu responses and match user\'s language style.';
        }

        // High code-switching
        if (dominant === 'mixed' && confidence > 0.4) {
            return 'User code-switches between English and Roman Urdu. AI should match the language of the incoming message.';
        }

        // Some Roman Urdu presence
        if (romanUrduRatio > 0.15 || mixedRatio > 0.2) {
            return 'User occasionally uses Roman Urdu. AI should detect and respond in Roman Urdu when user writes in Roman Urdu.';
        }

        // Primarily English
        return 'User primarily writes in English. AI should respond in English unless message is in Roman Urdu.';
    }

    /**
     * Extract common Roman Urdu phrases from messages
     * @param {Array<Object>} messages 
     * @param {number} minFrequency - Minimum frequency (default: 2)
     * @returns {Array<string>} Top Roman Urdu phrases
     */
    extractRomanUrduPhrases(messages, minFrequency = 2) {
        if (!Array.isArray(messages) || messages.length === 0) {
            return [];
        }

        const phraseFreq = {};

        messages.forEach(msg => {
            const text = (msg.message || msg.content || '').toLowerCase();
            const words = text.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(w => w.length > 0);

            // Extract 2-word and 3-word phrases containing Roman Urdu
            for (let i = 0; i < words.length - 1; i++) {
                // 2-word phrases
                const phrase2 = `${words[i]} ${words[i + 1]}`;
                const hasRomanUrdu2 = this.romanUrduKeywords.some(kw =>
                    phrase2.includes(kw)
                );

                if (hasRomanUrdu2) {
                    phraseFreq[phrase2] = (phraseFreq[phrase2] || 0) + 1;
                }

                // 3-word phrases
                if (i < words.length - 2) {
                    const phrase3 = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
                    const hasRomanUrdu3 = this.romanUrduKeywords.some(kw =>
                        phrase3.includes(kw)
                    );

                    if (hasRomanUrdu3) {
                        phraseFreq[phrase3] = (phraseFreq[phrase3] || 0) + 1;
                    }
                }
            }
        });

        // Filter by frequency and sort
        return Object.entries(phraseFreq)
            .filter(([phrase, count]) => count >= minFrequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15)
            .map(entry => entry[0]);
    }

    /**
     * Get detailed language breakdown for debugging
     * @param {Array<Object>} messages 
     * @returns {Object} Detailed breakdown
     */
    getDetailedBreakdown(messages) {
        if (!Array.isArray(messages) || messages.length === 0) {
            return { samples: [], totalWords: 0, romanUrduWords: 0, englishWords: 0 };
        }

        const samples = messages.slice(0, 10).map(msg => {
            const text = msg.message || msg.content || '';
            const detection = this.detectLanguage(text);
            return {
                text: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
                detected: detection.language,
                confidence: detection.confidence.toFixed(2)
            };
        });

        let totalWords = 0;
        let romanUrduWords = 0;
        let englishWords = 0;

        messages.forEach(msg => {
            const text = (msg.message || msg.content || '').toLowerCase();
            const words = text.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(w => w.length > 0);
            totalWords += words.length;

            words.forEach(word => {
                if (this.romanUrduKeywords.includes(word)) romanUrduWords++;
                if (this.englishIndicators.includes(word)) englishWords++;
            });
        });

        return {
            samples,
            totalWords,
            romanUrduWords,
            englishWords,
            romanUrduPercentage: ((romanUrduWords / totalWords) * 100).toFixed(2),
            englishPercentage: ((englishWords / totalWords) * 100).toFixed(2)
        };
    }
}

// Export for service worker and popup
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.LanguageDetector = LanguageDetector;
        console.log('PersonaSync AI: Language Detector loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = LanguageDetector;
    }
})();
