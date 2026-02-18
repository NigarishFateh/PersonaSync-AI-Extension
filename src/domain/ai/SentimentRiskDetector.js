/**
 * Sentiment Risk Detector - Social Anxiety Mitigation For Professionals
 * Warns users if a reply might be perceived negatively.
 */

class SentimentRiskDetector {
    constructor() {
        this.RISK_INDICATORS = {
            rude: {
                patterns: [/\b(shut up|whatever|don't care|none of your business|idiot|stupid|dumb)\b/gi],
                keywords: ['rude', 'mean', 'offensive'],
                warning: '⚠️ This reply might sound a bit blunt or rude.'
            },
            cold: {
                patterns: [
                    /^[A-Z][a-z]+\.\s?$/, // Single short sentence ending in a period (e.g. "Okay.")
                    /^\b(k|ok|fine|yup)\b\.?$/i // One-word dismissive answers
                ],
                warning: '⚠️ This reply may come across as cold or uninterested.'
            },
            emotional: {
                patterns: [
                    /!!+/g, // Multiple exclamation marks
                    /\b[A-Z]{4,}\b/g // ALL CAPS words (4+ letters)
                ],
                warning: '⚠️ This reply seems highly emotional or intense.'
            },
            passive_aggressive: {
                patterns: [
                    /\.\.\.$/g, // Ending in ellipsis
                    /fine\.$/gi,
                    /as\s+per\s+my\s+last\s+email/gi,
                    /thanks\s+for\s+nothing/gi,
                    /just\s+making\s+sure\s+you\s+saw/gi
                ],
                warning: '⚠️ This reply may sound passive-aggressive.'
            },
            escalation: {
                patterns: [
                    /you\s+always/gi,
                    /you\s+never/gi,
                    /it's\s+your\s+fault/gi,
                    /unacceptable/gi,
                    /extremely\s+disappointed/gi
                ],
                warning: '⚠️ This wording might escalate a conflict.'
            }
        };
    }

    /**
     * Analyze a text for social/sentiment risks
     */
    analyze(text) {
        if (!text) return [];

        const risks = [];

        // 1. Check heuristics
        for (const [key, indicator] of Object.entries(this.RISK_INDICATORS)) {
            if (indicator.patterns) {
                for (const pattern of indicator.patterns) {
                    if (pattern.test(text)) {
                        risks.push(indicator.warning);
                        break;
                    }
                }
            }
        }

        // 2. Structural checks (e.g. very short reply to long message)
        // This is harder without the incoming message here, so we stick to intrinsic text analysis for now

        return [...new Set(risks)]; // Return unique warnings
    }
}

// Export for use in ReplyService
if (typeof self !== 'undefined') {
    self.SentimentRiskDetector = SentimentRiskDetector;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SentimentRiskDetector;
}
