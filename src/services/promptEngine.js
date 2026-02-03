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

        // Structured prompt template for fast, relevant replies
        return `
Instructions: You are acting as the user replying to a message.
Personality: ${personalityDesc}
Context: ${context}
Tone: ${platformTone}

Task: Generate a single, concise reply to the message below. Do not include quotes or explanations.

Message: "${inputMessage}"
Reply: `.trim();
    }
};
