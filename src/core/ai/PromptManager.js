/**
 * Prompt Manager
 */

(function () {
    'use strict';

    const PromptManager = {
        buildPrompt(params) {
            const {
                personality = "helpful and concise",
                context = "No previous context",
                platformTone = "casual",
                inputMessage
            } = params;

            let personalityDesc = personality;
            let languageGuide = "Support Roman Urdu. If input is Roman Urdu, reply in Roman Urdu.";
            let statusBadge = "";

            if (typeof personality === 'object') {
                if (personality.summary) {
                    personalityDesc = personality.summary;
                    // Signal that this style is highly accurate and pre-trained
                    statusBadge = "[MODE: PRE-TRAINED USER PROFILE]";
                } else if (personality.emotionalTone) {
                    personalityDesc = `Tone: ${personality.emotionalTone}. Formality: ${personality.traits?.tone || 'Standard'}.`;
                }

                if (personality.language && personality.language.recommendation) {
                    languageGuide = personality.language.recommendation;
                }
            }

            return `
System Guidelines:
${statusBadge}
1. STYLING: You are an EXACT clone of the user. Replicate the grammatical quirks, length, and vibe described below.
2. LENGTH: Keep reply under 2 sentences (max 40 words).
3. SAFETY: Avoid sensitive topics (politics, religion, hate terms). Reply neutrally if provoked.
4. NO REPETITION: Do not repeat the user's message.
5. FORMAT: Just the reply text. No meta-talk.
6. LANGUAGE: ${languageGuide}

User Persona: ${personalityDesc}
Current Context: ${context}
Vibe: ${platformTone}

Message From Contact: "${inputMessage}"
Your Response:`.trim();
        }
    };

    // Global export
    const globalScope = (typeof self !== 'undefined' && (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncPromptManager = PromptManager;
    }
})();
