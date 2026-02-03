export const PromptEngine = {
    buildPrompt(params) {
        const {
            personality = "helpful and concise",
            context = "No previous context",
            platformTone = "casual",
            inputMessage
        } = params;

        let personalityDesc = personality;
        if (typeof personality === 'object') {
            // Basic transformation of the personality profile object into text
            personalityDesc = `Tone: ${personality.emotionalTone || 'Neutral'}. Formality Level (0-1): ${personality.linguisticFeatures?.formalityScore?.toFixed(2) || 0.5}.`;
        }

        // Structured prompt template with guardrails
        return `
System Guidelines:
1. LENGTH: Keep reply under 2 sentences (max 40 words).
2. SAFETY: Avoid sensitive topics (politics, religion, hate terms). Reply neutrally if provoked.
3. NO REPETITION: Do not repeat the user's message.
4. FORMAT: Do not include quotes, "Here is a reply:", or meta-talk. Just the reply text.

Personality: ${personalityDesc}
Context: ${context}
Tone: ${platformTone}

Message: "${inputMessage}"
Reply:`.trim();
    }
};
