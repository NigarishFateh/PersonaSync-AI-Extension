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
     * @param {string} conversationId - e.g. 'Alice Wonderland' (the primary ID used in DB)
     */
    async getCrossPlatformContext(currentPlatform, conversationId) {
        if (!conversationId) return null;

        const cacheKey = `${currentPlatform}:${conversationId}`;
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.CACHE_TTL) {
                return cached.data;
            }
        }

        try {
            console.log(`PersonaSync AI: [CrossPlatform] Searching context for '${conversationId}' on other platforms...`);

            // 1. Strong Link (Explicit Identity)
            const linkedProfiles = await personaSyncDB.getLinkedProfiles(currentPlatform, conversationId);
            let match = null;

            if (linkedProfiles && linkedProfiles.length > 0) {
                // Use the first linked profile (or the one with most recent activity if we had that metadata)
                // Linked profiles structure check: the DB returns { linkId, platform, conversationId, identityId }
                // We need to fetch the actual profile or metadata to know which one is best? 
                // Any linked profile is valid. Let's pick the first one from a *different* platform.

                const other = linkedProfiles.find(p => p.platform !== currentPlatform);
                if (other) {
                    console.log(`PersonaSync AI: [CrossPlatform] Found explicit link: ${other.platform}/${other.conversationId}`);
                    match = {
                        platform: other.platform,
                        name: other.conversationId,
                        source: 'linked'
                    };
                }
            }

            // 2. Weak Link (Fuzzy Search Fallback)
            // Only if no strong link is found
            if (!match) {
                const profiles = await personaSyncDB.findCrossPlatformProfiles(conversationId, currentPlatform);
                if (profiles && profiles.length > 0) {
                    // Sort by last activity if available
                    const best = profiles.sort((a, b) => {
                        const timeA = a.metadata?.lastActivity || 0;
                        const timeB = b.metadata?.lastActivity || 0;
                        return timeB - timeA;
                    })[0];

                    if (best) {
                        console.log(`PersonaSync AI: [CrossPlatform] Found fuzzy match: ${best.platform}/${best.conversationId}`);
                        match = {
                            platform: best.platform,
                            name: best.contactName || best.conversationId,
                            source: 'inferred' // Flag as inferred so we can treat it with caution
                        };
                    }
                }
            }

            if (!match) {
                this.cache.set(cacheKey, { data: null, timestamp: Date.now() });
                return null;
            }

            // 3. Fetch recent messages from the match
            const messages = await personaSyncDB.getMessages(match.platform, match.name, 10); // Fetch a few more for better context
            if (!messages || messages.length === 0) return null;

            // 4. Summarize
            const summary = this.summarizeContext(messages, match.platform);

            const result = {
                sourcePlatform: match.platform,
                matchName: match.name,
                summary: summary,
                msgCount: messages.length,
                matchType: match.source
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
