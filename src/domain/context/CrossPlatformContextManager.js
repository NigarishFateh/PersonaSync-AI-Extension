/**
 * Cross-Platform Context Manager
 * 
 * Enables seamless context sharing across messaging apps.
 * If you talk to "Alice" on WhatsApp, this manager helps the AI remember
 * the context when you switch to Instagram to talk to "Alice" again.
 */

class CrossPlatformContextManager {
    constructor() {
        this.cache = new Map();
        this.CACHE_TTL = 60000; // 1 minute
    }

    /**
     * Get relevant cross-platform context for a conversation
     * @param {string} currentPlatform - e.g. 'whatsapp'
     * @param {string} contactName - e.g. 'Alice Wonderland'
     */
    async getCrossPlatformContext(currentPlatform, contactName) {
        if (!contactName || contactName.length < 3) return null;

        const cacheKey = `${currentPlatform}:${contactName}`;
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.CACHE_TTL) {
                return cached.data;
            }
        }

        try {
            console.log(`PersonaSync AI: [CrossPlatform] Searching for matches for '${contactName}' on other platforms...`);

            // 1. Find matching profiles
            // We use the new database method to find profiles with similar normalized names
            const profiles = await personaSyncDB.findCrossPlatformProfiles(contactName, currentPlatform);

            if (!profiles || profiles.length === 0) {
                this.cache.set(cacheKey, { data: null, timestamp: Date.now() });
                return null;
            }

            // 2. Aggregate Context
            // Limit to the most recent active platform to avoid context overload
            // Sort by last activity if available (metadata.lastFeedback.timestamp) or just pick the first match
            const bestMatch = profiles.sort((a, b) => {
                const timeA = a.metadata?.lastActivity || 0;
                const timeB = b.metadata?.lastActivity || 0;
                return timeB - timeA;
            })[0];

            if (!bestMatch) return null;

            const otherPlatform = bestMatch.platform;
            const otherName = bestMatch.contactName || bestMatch.conversationId;

            console.log(`PersonaSync AI: [CrossPlatform] Found match on ${otherPlatform} (${otherName})`);

            // 3. Fetch recent messages from that match
            const messages = await personaSyncDB.getMessages(otherPlatform, otherName, 5);
            if (!messages || messages.length === 0) return null;

            // 4. Summarize
            const summary = this.summarizeContext(messages, otherPlatform);

            const result = {
                sourcePlatform: otherPlatform,
                matchName: otherName,
                summary: summary,
                msgCount: messages.length
            };

            this.cache.set(cacheKey, { data: result, timestamp: Date.now() });
            return result;

        } catch (error) {
            console.error('PersonaSync AI: [CrossPlatform] Error fetching context:', error);
            return null;
        }
    }

    summarizeContext(messages, platform) {
        // Simple extraction of the last 2-3 topics
        // In a real implementation, we'd use an LLM or keyword extractor here
        // For now, valid "Cross-Platform Memory" is just recalling the last few messages.

        const lastMsg = messages[messages.length - 1];
        const prevMsg = messages[messages.length - 2];

        let text = `Recently on ${platform}: `;
        if (prevMsg) text += `"${prevMsg.message}" -> `;
        if (lastMsg) text += `"${lastMsg.message}"`;

        return text;
    }
}

// Export
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    globalScope.CrossPlatformContextManager = CrossPlatformContextManager;
})();
