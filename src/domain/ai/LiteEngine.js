/**
 * Lite AI Engine - Provides basic reply suggestions without internet
 * Uses local heuristics and Chrome's window.ai (Gemini Nano) if available.
 */

class LiteEngine {
    constructor() {
        this.TEMPLATES = {
            greeting: [
                "Hey! How's it going?",
                "Hi! What's up?",
                "Hello! Good to hear from you."
            ],
            busy: [
                "A bit tied up right now, will get back to you soon!",
                "Catching up on some work, talk in a bit?",
                "In a meeting, can I call you back?"
            ],
            acknowledgement: [
                "Got it, thanks!",
                "Understood.",
                "Cool, thanks for letting me know."
            ],
            closing: [
                "Talk later!",
                "Have a good one!",
                "See ya soon."
            ]
        };
    }

    /**
     * Generate a basic reply locally
     */
    async generateLiteReply(prompt, context = {}) {
        console.log("PersonaSync AI: [LiteEngine] Attempting offline generation...");

        // 1. Try Chrome Window AI (Gemini Nano) if available
        if (typeof window !== 'undefined' && window.ai && window.ai.createTextSession) {
            try {
                const session = await window.ai.createTextSession();
                const result = await session.prompt(prompt);
                return result;
            } catch (e) {
                console.warn("PersonaSync AI: [LiteEngine] window.ai failed or not ready:", e);
            }
        }

        // 2. Fallback to Heuristic Template Engine
        return this.heuristicFallback(prompt, context);
    }

    /**
     * Simple pattern matching to pick a template
     */
    heuristicFallback(prompt, context) {
        const text = prompt.toLowerCase();
        let category = 'acknowledgement';

        if (text.includes('hi') || text.includes('hey') || text.includes('hello')) category = 'greeting';
        else if (text.includes('busy') || text.includes('where are you') || text.includes('status')) category = 'busy';
        else if (text.includes('bye') || text.includes('later') || text.includes('night')) category = 'closing';

        const templates = this.TEMPLATES[category];
        let reply = templates[Math.floor(Math.random() * templates.length)];

        // 3. Personality Layer (Inject learned traits if available)
        if (context.profile) {
            const profile = context.profile;

            // Add learned emojis
            if (profile.commonEmojis && profile.commonEmojis.length > 0) {
                const emojis = profile.commonEmojis.slice(0, 2).join('');
                reply += " " + emojis;
            }

            // Adjust case (simple personalization)
            if (profile.writingStyle === 'lowercase') {
                reply = reply.toLowerCase();
            }
        }

        return reply;
    }
}

if (typeof self !== 'undefined') {
    self.PersonaSyncLiteEngine = LiteEngine;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LiteEngine;
}
