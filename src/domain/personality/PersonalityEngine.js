/**
 * PersonaSync AI - Personality Engine
 * Extracts personality signals and linguistic features from chat history
 */

class PersonalityEngine {
    constructor() {
        this.slangList = ['lol', 'lmao', 'brb', 'idk', 'omw', 'nvm', 'tbh', 'imo', 'btw', 'rn', 'afaik', 'fyi', 'haha', 'hmm', 'uh', 'ah', 'ok', 'okay', 'yep', 'yeah', 'nah', 'pk', 'k', 'sry', 'plz', 'pls',
            'yaar', 'bhai', 'hey', 'hi', 'chal', 'abe', 'oye', 'kya', 'nai', 'thik', 'sahi', 'bas', 'abi', 'kr', 'rha'];
        this.formalMarkers = ['sincere', 'sincerely', 'regard', 'regards', 'kindly', 'please', 'thank', 'thanks', 'apologies', 'furthermore', 'nevertheless', 'dear', 'respected', 'appreciate', 'confirmed',
            'shukriya', 'ji', 'jee', 'janab', 'sahib', 'request', 'regards'];

        // Lazy-load LanguageDetector
        this._languageDetector = null;
    }

    get languageDetector() {
        if (!this._languageDetector && typeof PersonaSyncLangUtility !== 'undefined') {
            this._languageDetector = new PersonaSyncLangUtility();
        }
        return this._languageDetector;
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

        // If we only have incoming messages, we can't analyze personality deep enough, but we should still return SOMETHING based on incoming context if possible
        if (outgoingMessages.length === 0) {
            console.log('PersonalityEngine: Zero outgoing messages to analyze.');
            return null;
        }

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

            // Clean text and split into words
            // Remove system markers like <Media omitted> which might have leaked through
            let cleanText = text.toLowerCase();

            // Comprehensive cleaner for WhatsApp export artifacts
            cleanText = cleanText
                .replace(/<[^>]*omitted[^>]*>/g, '') // <Media omitted>
                .replace(/omitted>/g, '')            // stray ending tag
                .replace(/<media/g, '')
                .replace(/<image/g, '')
                .replace(/<video/g, '')
                .replace(/<audio/g, '')
                .replace(/<sticker/g, '')
                .replace(/<gif/g, '')
                .replace(/[<>]/g, '');               // stray brackets

            const words = cleanText.split(/\s+/).filter(w => {
                // Filter empty strings
                if (w.length === 0) return false;
                // Filter artifacts that might have survived regex
                if (w.includes('omitted') || w === 'media' || w === 'image' || w === 'video') return false;
                return true;
            });

            totalWords += words.length;

            // Simple n-gramish phrase extraction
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
        const timingStats = this.analyzeTiming(messages) || { avgResponseTimeMs: 15000 };

        // Learning Feedback Loop: Incorporate user edits if metadata exists
        const lastFeedback = (profile && profile.metadata) ? profile.metadata.lastFeedback : null;
        let feedbackNote = "";
        if (lastFeedback && lastFeedback.accuracy < 1.0) {
            feedbackNote = "Note: User recently corrected AI style. Prioritizing manual edits in baseline.";
        }

        // Find most common phrases
        const commonPhrases = Object.entries(phraseFrequencies)
            .filter(([phrase, count]) => count >= 2)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15)
            .map(entry => entry[0]);

        // Language Detection Integration
        let languageProfile = null;
        if (this.languageDetector) {
            languageProfile = this.languageDetector.analyzeLanguageProfile(outgoingMessages);
        }

        const profileData = {
            stats: {
                msgCount,
                avgLength: totalLength / msgCount,
                emojiDensity: emojiCount / msgCount,
                slangRate: slangCount / (totalWords || 1),
                formalRate: formalCount / (totalWords || 1),
                lowercaseStartRate: lowercaseStartCount / msgCount
            },
            traits: {
                lengthPreference: this.getLenPref(totalLength / msgCount),
                emojiUsage: this.getEmojiUsageLevel(emojiCount / msgCount),
                tone: this.calculateTone(formalCount, slangCount, totalWords, languageProfile),
                punctuationHabit: this.getPunctuationHabit(exclamationCount / msgCount, dotDotDotCount / msgCount),
                caseStyle: (lowercaseStartCount / msgCount) > 0.6 ? 'relaxed' : 'standard',
                grammarStyle: this.getGrammarStyle(outgoingMessages),
                preferredEmojis: this.getPreferredEmojis(outgoingMessages),
                voiceImitation: this.detectVoicePattern(outgoingMessages)
            },
            commonPhrases,
            language: languageProfile,
            emotionalTone: this.estimateTone(outgoingMessages),
            timing: timingStats,
            category: profile?.category || 'other',
            examples: this.extractExamples(outgoingMessages),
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
        const { stats, traits, timing } = profile;
        const responseMs = (timing && timing.avgResponseTimeMs) ? timing.avgResponseTimeMs : 15000;

        return [
            stats.avgLength / 100, // Normalized length
            stats.emojiDensity,    // Emoji frequency
            stats.slangRate * 10,  // Slang intensity
            stats.formalRate * 10, // Formality intensity
            stats.lowercaseStartRate, // Relaxes/Professional casing
            traits.tone === 'formal/professional' ? 1 : 0.5,
            responseMs / 60000 // Speed factor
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

    calculateTone(formal, slang, total, languageProfile = null) {
        // Boost informal score if language is Roman Urdu or has high mixed ratio
        // Many Roman Urdu informalities don't match the English list
        let slangBoost = 0;
        if (languageProfile && (languageProfile.dominant === 'roman_urdu' || languageProfile.romanUrduRatio > 0.3)) {
            slangBoost = 0.2; // Significant informal boost for Roman Urdu users
        }

        const score = 0.5 + (formal * 2 / (total || 1)) - (slang * 2 / (total || 1)) - slangBoost;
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
        const { traits, commonPhrases, feedbackNote, category, language } = profile;
        const prefix = feedbackNote ? `${feedbackNote} ` : "";

        // Language Hint
        let languageHeader = "";
        if (language && language.dominant !== 'english' && language.confidence > 0.3) {
            languageHeader = `[LANGUAGE: ${language.dominant.toUpperCase()}] ${language.recommendation}\n`;
        }

        const phrasesText = commonPhrases.length > 0 ? `Commonly uses phrases like: "${commonPhrases.slice(0, 3).join('", "')}".` : '';
        const emojisText = (traits.preferredEmojis && traits.preferredEmojis.length > 0) ? `Regularly uses these emojis: ${traits.preferredEmojis.join(' ')}.` : '';

        const voiceHint = traits.voiceImitation === 'enabled' ? "User likely uses voice-to-text; use longer sentences with minimal punctuation." : "";

        // Category-based Tonal Adjustments (The Four Dimensions Mapping)
        let categoryHint = "";
        if (category === 'work') {
            categoryHint = "This is a WORK relationship. Dimensions: Formal, Serious, Respectful, and Matter-of-fact. Maintain a polite, professional, and respectful tone. Avoid excessive slang or over-informality.";
        } else if (category === 'friend') {
            categoryHint = "This is a FRIEND relationship. Dimensions: Casual, Funny, Irreverent, and Enthusiastic. Use a casual, warm, and relaxed tone. Feel free to use slang and common emojis.";
        } else if (category === 'family') {
            categoryHint = "This is a FAMILY relationship. Dimensions: Warm, Serious, and Respectful. Use a warm, sincere, and caring tone.";
        } else if (category === 'legal') {
            categoryHint = "This is a LEGAL/SENSITIVE relationship. Dimensions: Highly Formal, Serious, and Matter-of-fact. Be extremely precise, professional, and cautious.";
        } else {
            categoryHint = "This is a GENERAL relationship. Dimensions: Balanced. Match the standard conversational style naturally.";
        }

        return prefix +
            languageHeader +
            `RELATIONSHIP CONTEXT: ${categoryHint}\n` +
            `User style: ${traits.tone} and ${traits.lengthPreference}. ` +
            `Grammar: ${traits.grammarStyle}. ` +
            `Emoji usage: ${traits.emojiUsage}. ${emojisText} ` +
            `Punctuation habits: ${traits.punctuationHabit}. ` +
            `Sentence casing: ${traits.caseStyle}. ` +
            voiceHint + " " +
            phrasesText;
    }

    /**
     * Extract 3-5 representative outgoing messages as style examples
     * Priority: Messages with emojis, medium length, or characteristic slang
     */
    extractExamples(messages) {
        if (!messages || messages.length === 0) return [];

        // Pick unique-ish messages
        const unique = Array.from(new Set(messages.map(m => (m.message || m.text || '').trim())))
            .filter(t => t.length > 5 && t.length < 100);

        // Return 5 random but decent ones
        return unique.slice(-5);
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
     * Alias for analyzeMessages for backward compatibility
     */
    async generateProfile(messages, profile = null) {
        return this.analyzeMessages(messages, profile);
    }

    /**
     * Re-analyze context
     */
    async updateProfile(messages) {
        return this.analyzeMessages(messages);
    }

    /**
     * Batch learning from imported messages (e.g., WhatsApp chat history)
     * Optimized for large datasets (1000+ messages)
     * 
     * @param {Array<Object>} messages - Imported messages (already filtered for user)
     * @param {Object} languageProfile - Language detection results
     * @param {Object} metadata - Import metadata (source, date, etc.)
     * @param {Object} existingProfile - Current live profile (optional)
     * @returns {Object} Merged personality profile with import metadata
     */
    async learnFromImportedMessages(messages, languageProfile = null, metadata = {}, existingProfile = null) {
        const startTime = performance.now();

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            throw new Error('No messages provided for learning');
        }

        console.log(`PersonalityEngine: Learning from ${messages.length} imported messages...`);

        // Step 1: Analyze imported messages to generate profile
        const importedProfile = this.analyzeMessages(messages);

        if (!importedProfile) {
            throw new Error('Failed to generate profile from imported messages');
        }

        // Step 2: Add import-specific metadata
        importedProfile.metadata = {
            source: metadata.source || 'imported',
            platform: metadata.platform || 'whatsapp',
            importDate: Date.now(),
            messageCount: messages.length,
            dateRange: metadata.dateRange || null,
            isGroupChat: metadata.isGroupChat || false,
            participantCount: metadata.participantCount || 0
        };

        // Step 3: Add language preferences
        if (languageProfile) {
            importedProfile.language = {
                dominant: languageProfile.dominant,
                englishRatio: languageProfile.englishRatio,
                romanUrduRatio: languageProfile.romanUrduRatio,
                mixedRatio: languageProfile.mixedRatio,
                confidence: languageProfile.confidence,
                recommendation: languageProfile.recommendation
            };

            // Update summary with language info
            if (languageProfile.dominant === 'roman_urdu') {
                importedProfile.summary = `[LANGUAGE: Roman Urdu] ${importedProfile.summary}`;
            } else if (languageProfile.dominant === 'mixed') {
                importedProfile.summary = `[LANGUAGE: Mixed English/Roman Urdu] ${importedProfile.summary}`;
            }
        }

        // Step 4: Merge with existing live profile (if exists)
        let mergedProfile = importedProfile;

        if (existingProfile && existingProfile.stats) {
            console.log('PersonalityEngine: Merging imported profile with existing live profile...');
            mergedProfile = this.mergeProfiles(importedProfile, existingProfile, {
                importedWeight: 0.6,  // 60% weight to imported (more data)
                liveWeight: 0.4       // 40% weight to live (recent behavior)
            });
        }

        const duration = performance.now() - startTime;
        console.log(`PersonalityEngine: Batch learning completed in ${duration.toFixed(2)}ms`);

        // Performance check
        if (messages.length >= 1000 && duration > 3000) {
            console.warn(`PersonalityEngine: Performance warning - ${messages.length} messages took ${duration.toFixed(2)}ms (target: <3000ms)`);
        }

        return mergedProfile;
    }

    /**
     * Merge two personality profiles with weighted averaging
     * @param {Object} profile1 - First profile (e.g., imported)
     * @param {Object} profile2 - Second profile (e.g., live)
     * @param {Object} weights - { importedWeight: 0.6, liveWeight: 0.4 }
     * @returns {Object} Merged profile
     */
    mergeProfiles(profile1, profile2, weights = { importedWeight: 0.5, liveWeight: 0.5 }) {
        const w1 = weights.importedWeight || 0.5;
        const w2 = weights.liveWeight || 0.5;

        // Weighted average for stats
        const mergedStats = {
            msgCount: profile1.stats.msgCount + profile2.stats.msgCount,
            avgLength: (profile1.stats.avgLength * w1) + (profile2.stats.avgLength * w2),
            emojiDensity: (profile1.stats.emojiDensity * w1) + (profile2.stats.emojiDensity * w2),
            slangRate: (profile1.stats.slangRate * w1) + (profile2.stats.slangRate * w2),
            formalRate: (profile1.stats.formalRate * w1) + (profile2.stats.formalRate * w2),
            lowercaseStartRate: (profile1.stats.lowercaseStartRate * w1) + (profile2.stats.lowercaseStartRate * w2)
        };

        // Merge traits (prefer imported for categorical values)
        const mergedTraits = {
            lengthPreference: profile1.traits.lengthPreference,
            emojiUsage: profile1.traits.emojiUsage,
            tone: profile1.traits.tone,
            punctuationHabit: profile1.traits.punctuationHabit,
            caseStyle: profile1.traits.caseStyle,
            grammarStyle: profile1.traits.grammarStyle,
            preferredEmojis: this.mergeArrays(profile1.traits.preferredEmojis, profile2.traits.preferredEmojis),
            voiceImitation: profile1.traits.voiceImitation
        };

        // Merge common phrases (combine and re-sort)
        const mergedPhrases = this.mergeArrays(profile1.commonPhrases, profile2.commonPhrases).slice(0, 10);

        // Merge timing (weighted average)
        const t1 = profile1.timing || { avgResponseTimeMs: 15000 };
        const t2 = profile2.timing || { avgResponseTimeMs: 15000 };

        const mergedTiming = {
            avgResponseTimeMs: (t1.avgResponseTimeMs * w1) + (t2.avgResponseTimeMs * w2)
        };

        // Merge emotional tone (prefer imported if available)
        const mergedEmotionalTone = profile1.emotionalTone || profile2.emotionalTone || 'Neutral';

        // Merge vectors (weighted)
        const mergedVector = profile1.vector.map((val, idx) =>
            (val * w1) + (profile2.vector[idx] * w2)
        );

        const mergedProfile = {
            stats: mergedStats,
            traits: mergedTraits,
            commonPhrases: mergedPhrases,
            emotionalTone: mergedEmotionalTone,
            category: profile2.category || profile1.category || 'other',
            timing: mergedTiming,
            vector: mergedVector,
            feedbackNote: profile1.feedbackNote || profile2.feedbackNote || '',
            lastAnalyzed: Date.now(),
            metadata: {
                ...profile1.metadata,
                mergedWith: 'live_profile',
                mergeWeights: weights
            },
            language: profile1.language || profile2.language || null
        };

        // Regenerate summary with merged data
        mergedProfile.summary = this.generateSummary(mergedProfile);

        return mergedProfile;
    }

    /**
     * Merge two arrays, removing duplicates and keeping most frequent items
     * @param {Array} arr1 
     * @param {Array} arr2 
     * @returns {Array}
     */
    mergeArrays(arr1, arr2) {
        if (!arr1 || !Array.isArray(arr1)) arr1 = [];
        if (!arr2 || !Array.isArray(arr2)) arr2 = [];

        const combined = [...arr1, ...arr2];
        const frequency = {};

        combined.forEach(item => {
            frequency[item] = (frequency[item] || 0) + 1;
        });

        return Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .map(entry => entry[0]);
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

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = PersonalityEngine;
    }
})();
