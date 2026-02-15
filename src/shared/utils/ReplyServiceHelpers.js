/**
 * Reply Service Helper Methods
 * Utility functions for ReplyService
 */

class ReplyServiceHelpers {
    /**
     * Detect urgency level from message content
     */
    static detectUrgency(message) {
        const urgentKeywords = ['urgent', 'asap', 'emergency', 'now', 'immediately', 'quick', 'hurry', 'important'];
        const messageLower = message.toLowerCase();

        const hasUrgentKeyword = urgentKeywords.some(keyword => messageLower.includes(keyword));
        const hasMultipleExclamation = (message.match(/!/g) || []).length >= 2;
        const hasAllCaps = message === message.toUpperCase() && message.length > 5;

        if (hasUrgentKeyword || hasMultipleExclamation || hasAllCaps) {
            return 'high';
        }

        return 'normal';
    }

    /**
     * Check if user is currently active (placeholder - would need actual activity tracking)
     */
    static isUserActive() {
        // This is a placeholder - in a real implementation, this would check:
        // - Recent user interactions
        // - Mouse/keyboard activity
        // - Tab visibility
        return false;
    }

    /**
     * Check if user is idle (placeholder - would need actual activity tracking)
     */
    static isUserIdle() {
        // This is a placeholder - in a real implementation, this would check:
        // - Time since last interaction
        // - System idle time
        return false;
    }

    /**
     * Apply delay with promise
     */
    static async applyDelay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Detect intent from message
     */
    static detectIntent(message) {
        const messageLower = message.toLowerCase().trim();

        // Greeting detection
        const greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'sup', 'yo'];
        if (greetings.some(greeting => messageLower.startsWith(greeting))) {
            return 'greeting';
        }

        // Question detection
        if (messageLower.includes('?') || messageLower.startsWith('what') || messageLower.startsWith('how') ||
            messageLower.startsWith('why') || messageLower.startsWith('when') || messageLower.startsWith('where') ||
            messageLower.startsWith('who') || messageLower.startsWith('can you') || messageLower.startsWith('could you')) {
            return 'question';
        }

        // Default
        return 'statement';
    }

    /**
     * Get mood-based instructions
     */
    static getMoodBasedInstructions(mood) {
        const instructions = {
            happy: {
                tone: 'Match their positive energy with enthusiasm',
                emojiPolicy: 'Use cheerful emojis like 😊, 🎉, 👍',
                length: 'Keep it upbeat and engaging',
                style: 'Be warm and friendly'
            },
            sad: {
                tone: 'Be empathetic and supportive',
                emojiPolicy: 'Use comforting emojis sparingly like 💙, 🤗',
                length: 'Take time to show you care',
                style: 'Be gentle and understanding'
            },
            angry: {
                tone: 'Stay calm and understanding',
                emojiPolicy: 'Avoid emojis that might seem dismissive',
                length: 'Be concise and respectful',
                style: 'Acknowledge their feelings'
            },
            excited: {
                tone: 'Match their excitement',
                emojiPolicy: 'Use energetic emojis like 🔥, ⚡, 🚀',
                length: 'Be enthusiastic',
                style: 'Share their energy'
            },
            neutral: {
                tone: 'Be balanced and natural',
                emojiPolicy: 'Use emojis moderately',
                length: 'Keep it conversational',
                style: 'Follow natural flow'
            }
        };

        return instructions[mood] || instructions.neutral;
    }

    /**
     * Humanize response using Humanizer
     */
    static humanizeResponse(text, options = {}) {
        // Get global humanizer instance
        const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
            ? self : (typeof window !== 'undefined' ? window : globalThis);

        if (globalScope.personaSyncHumanizer) {
            return globalScope.personaSyncHumanizer.humanize(text, null, options);
        }

        // Fallback if humanizer not available
        return text;
    }

    /**
     * Determine if approval is required
     */
    static determineApproval(params) {
        const { mood, confidence, isNewConversation, intent, validation, sentimentRisks } = params;

        // Force approval if sentiment risks are detected (high professional risk)
        if (sentimentRisks && sentimentRisks.length > 0) {
            console.log('PersonaSync AI: [Approval] Manual approval required due to sentiment risks:', sentimentRisks);
            return true;
        }

        // Auto-send for simple greetings (even in new conversations)
        if (intent === 'greeting') {
            return false;
        }

        // Require approval for new conversations (unless it's a greeting handled above)
        if (isNewConversation) {
            return true;
        }

        // Require approval for low confidence mood detection
        if (confidence < 0.5) {
            return true;
        }

        // Require approval for sensitive moods
        if (['angry', 'sad'].includes(mood)) {
            return true;
        }

        // Require approval if context validation failed
        if (validation && !validation.isValid) {
            return true;
        }

        // Default to auto-send for normal conversations
        return false;
    }

    /**
     * Invalidate context cache
     */
    static invalidateContextCache(contextCache, platform, conversationId) {
        const cacheKey = `${platform}:${conversationId}`;
        if (contextCache && contextCache.delete) {
            contextCache.delete(cacheKey);
        }
    }

    /**
     * Generate context-aware fallback message when AI fails
     */
    static generateContextAwareFallback(intent, incomingMessage, contactName) {
        const msg = (incomingMessage || '').toLowerCase();

        // Context: Question
        if (intent === 'question') {
            if (msg.includes('time') || msg.includes('when')) return "Check and let you know!";
            if (msg.includes('where')) return "One sec, checking.";
            return "I'll get back to you on that in a bit.";
        }

        // Context: Greeting
        if (intent === 'greeting') {
            return "Hey! What's going on?";
        }

        // Context: Urgency
        if (this.detectUrgency(incomingMessage) === 'high') {
            return "On it!";
        }

        // Context: Confirmation/Agreement (yep, ok, cool)
        if (['ok', 'okay', 'cool', 'sure', 'yep', 'yeah'].some(w => msg === w)) {
            return "👍";
        }

        // Default generic acknowledgement
        return "Got it.";
    }

    /**
     * Generate unique message ID
     */
    static generateMessageId() {
        return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}

// Export for use in ReplyService
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncReplyServiceHelpers = ReplyServiceHelpers;
        console.log('PersonaSync AI: Reply Service Helpers loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ReplyServiceHelpers;
    }
})();
