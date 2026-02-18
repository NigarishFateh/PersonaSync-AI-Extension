/**
 * Context Window Manager
 * Implements sliding window and intelligent truncation to prevent context overflow
 */

(function () {
    'use strict';

    class ContextWindowManager {
        constructor(options = {}) {
            // Token limits (conservative estimates: ~4 chars per token)
            this.MAX_CONTEXT_TOKENS = options.maxTokens || 4000;
            this.MAX_CONTEXT_CHARS = this.MAX_CONTEXT_TOKENS * 4;
            this.SAFETY_MARGIN = 0.8; // Use 80% of limit for safety
            this.EFFECTIVE_LIMIT = Math.floor(this.MAX_CONTEXT_CHARS * this.SAFETY_MARGIN);

            // Summarization thresholds
            this.SUMMARIZE_THRESHOLD = 0.6; // Summarize when 60% full
            this.SUMMARIZE_RATIO = 0.3; // Compress to 30% of original
        }

        /**
         * Truncate context to fit within token limits
         */
        truncateContext(contextData, maxChars = this.EFFECTIVE_LIMIT) {
            if (!contextData) return { messages: [], contextSummary: '' };

            const messages = contextData.messages || [];
            const currentSize = this.estimateSize(messages);

            if (currentSize <= maxChars) {
                return contextData; // No truncation needed
            }

            console.log(`PersonaSync AI: Context overflow detected (${currentSize} > ${maxChars}). Applying sliding window...`);

            // Strategy 1: Keep most recent messages
            const truncatedMessages = this.slidingWindow(messages, maxChars);

            // Strategy 2: If still too large, summarize older messages
            if (this.estimateSize(truncatedMessages) > maxChars) {
                return this.summarizeAndTruncate(truncatedMessages, maxChars);
            }

            return {
                ...contextData,
                messages: truncatedMessages,
                contextSummary: this.generateContextSummary(truncatedMessages)
            };
        }

        /**
         * Sliding window: Keep most recent messages
         */
        slidingWindow(messages, maxChars) {
            const result = [];
            let currentSize = 0;

            // Iterate from newest to oldest
            for (let i = messages.length - 1; i >= 0; i--) {
                const msg = messages[i];
                const msgSize = this.estimateMessageSize(msg);

                if (currentSize + msgSize > maxChars) {
                    break; // Stop adding messages
                }

                result.unshift(msg); // Add to beginning
                currentSize += msgSize;
            }

            console.log(`PersonaSync AI: Sliding window kept ${result.length}/${messages.length} messages (${currentSize} chars)`);
            return result;
        }

        /**
         * Summarize older messages and keep recent ones
         */
        summarizeAndTruncate(messages, maxChars) {
            const splitPoint = Math.floor(messages.length * 0.3); // Keep last 30% as-is
            const toSummarize = messages.slice(0, splitPoint);
            const toKeep = messages.slice(splitPoint);

            const summary = this.summarizeMessages(toSummarize);
            const summarySize = summary.length;
            const keepSize = this.estimateSize(toKeep);

            if (summarySize + keepSize > maxChars) {
                // Still too large, apply more aggressive truncation
                const availableForKeep = maxChars - summarySize;
                const truncatedKeep = this.slidingWindow(toKeep, availableForKeep);

                return {
                    messages: truncatedKeep,
                    contextSummary: `[Earlier conversation summary: ${summary}]\n\n${this.generateContextSummary(truncatedKeep)}`
                };
            }

            return {
                messages: toKeep,
                contextSummary: `[Earlier conversation summary: ${summary}]\n\n${this.generateContextSummary(toKeep)}`
            };
        }

        /**
         * Summarize a list of messages
         */
        summarizeMessages(messages) {
            if (!messages || messages.length === 0) return '';

            // Extract key information
            const topics = new Set();
            const sentiments = [];
            let totalLength = 0;

            messages.forEach(msg => {
                // Extract potential topics (simple keyword extraction)
                const words = (msg.message || msg.text || '').toLowerCase().split(/\s+/);
                words.filter(w => w.length > 5).slice(0, 3).forEach(w => topics.add(w));

                totalLength += (msg.message || msg.text || '').length;
            });

            const avgLength = Math.floor(totalLength / messages.length);
            const topicList = Array.from(topics).slice(0, 5).join(', ');

            return `Discussed: ${topicList || 'general topics'}. ${messages.length} messages exchanged (avg ${avgLength} chars).`;
        }

        /**
         * Generate context summary from messages
         */
        generateContextSummary(messages) {
            if (!messages || messages.length === 0) return 'No previous context';

            const recent = messages.slice(-10); // Last 10 messages
            const formatted = recent.map(msg => {
                const sender = msg.isOutgoing ? 'You' : (msg.sender || 'Them');
                const text = (msg.message || msg.text || '').substring(0, 100);
                return `${sender}: ${text}`;
            }).join('\n');

            return formatted;
        }

        /**
         * Estimate size of messages array
         */
        estimateSize(messages) {
            if (!Array.isArray(messages)) return 0;
            return messages.reduce((total, msg) => total + this.estimateMessageSize(msg), 0);
        }

        /**
         * Estimate size of a single message
         */
        estimateMessageSize(msg) {
            if (!msg) return 0;
            const text = msg.message || msg.text || '';
            const sender = msg.sender || '';
            const metadata = JSON.stringify(msg.metadata || {});
            return text.length + sender.length + metadata.length + 50; // +50 for overhead
        }

        /**
         * Check if context needs truncation
         */
        needsTruncation(contextData) {
            if (!contextData || !contextData.messages) return false;
            return this.estimateSize(contextData.messages) > this.EFFECTIVE_LIMIT;
        }

        /**
         * Get context statistics
         */
        getStats(contextData) {
            if (!contextData || !contextData.messages) {
                return {
                    messageCount: 0,
                    totalChars: 0,
                    estimatedTokens: 0,
                    utilizationPercent: 0,
                    needsTruncation: false
                };
            }

            const totalChars = this.estimateSize(contextData.messages);
            const estimatedTokens = Math.ceil(totalChars / 4);
            const utilizationPercent = Math.round((totalChars / this.EFFECTIVE_LIMIT) * 100);

            return {
                messageCount: contextData.messages.length,
                totalChars,
                estimatedTokens,
                utilizationPercent,
                needsTruncation: totalChars > this.EFFECTIVE_LIMIT
            };
        }
    }

    // Export to global scope
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncContextWindowManager = ContextWindowManager;
        globalScope.personaSyncContextWindowManager = new ContextWindowManager();
    }
})();
