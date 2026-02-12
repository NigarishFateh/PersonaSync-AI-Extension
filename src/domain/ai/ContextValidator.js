/**
 * Context Validation Layer
 * Validates conversation context integrity before AI processing
 */

class ContextValidator {
    constructor() {
        this.validationRules = {
            minMessages: 1,
            maxMessages: 1000,
            minMessageLength: 1,
            maxMessageLength: 10000,
            requiredFields: ['sender', 'message', 'timestamp'],
            timeWindowMs: 86400000 // 24 hours
        };
    }

    /**
     * Main validation method
     */
    validateContext(contextData) {
        const result = {
            isValid: false,
            type: 'unknown',
            reason: '',
            fallbackToNew: false,
            recommendations: []
        };

        try {
            // 1. Basic structure validation
            if (!this.validateStructure(contextData, result)) {
                return result;
            }

            // 2. Message content validation
            if (!this.validateMessages(contextData.messages, result)) {
                return result;
            }

            // 3. Conversation flow validation
            if (!this.validateConversationFlow(contextData.messages, result)) {
                return result;
            }

            // 4. Time-based validation
            if (!this.validateTimeWindow(contextData.messages, result)) {
                return result;
            }

            // 5. Context completeness validation
            if (!this.validateCompleteness(contextData.messages, result)) {
                return result;
            }

            // All validations passed
            result.isValid = true;
            result.type = this.determineContextType(contextData.messages);
            
            return result;

        } catch (error) {
            console.error('ContextValidator: Validation error', error);
            result.isValid = false;
            result.reason = 'validation_error';
            result.fallbackToNew = true;
            return result;
        }
    }

    /**
     * Validate basic structure
     */
    validateStructure(contextData, result) {
        if (!contextData) {
            result.reason = 'missing_context_data';
            result.fallbackToNew = true;
            return false;
        }

        if (!Array.isArray(contextData.messages)) {
            result.reason = 'invalid_message_structure';
            result.fallbackToNew = true;
            return false;
        }

        return true;
    }

    /**
     * Validate message content
     */
    validateMessages(messages, result) {
        if (messages.length === 0) {
            result.type = 'new_conversation';
            result.reason = 'no_messages';
            result.fallbackToNew = true;
            return false;
        }

        if (messages.length === 1) {
            result.type = 'first_message';
            result.reason = 'single_message';
            result.fallbackToNew = true;
            return false;
        }

        // Check message validity
        const validMessages = messages.filter(msg => this.isValidMessage(msg));
        
        if (validMessages.length < 2) {
            result.type = 'sparse_context';
            result.reason = 'insufficient_valid_messages';
            result.fallbackToNew = true;
            return false;
        }

        result.validMessages = validMessages;
        return true;
    }

    /**
     * Validate individual message
     */
    isValidMessage(message) {
        if (!message || typeof message !== 'object') return false;

        // Check required fields
        for (const field of this.validationRules.requiredFields) {
            if (!message[field]) return false;
        }

        // Check message length
        const text = message.message || '';
        if (text.length < this.validationRules.minMessageLength) return false;
        if (text.length > this.validationRules.maxMessageLength) return false;

        // Check timestamp
        const timestamp = message.timestamp;
        if (!timestamp || typeof timestamp !== 'number' || timestamp <= 0) return false;

        // Check if timestamp is reasonable (not too old or future)
        const now = Date.now();
        const timeDiff = Math.abs(now - timestamp);
        if (timeDiff > this.validationRules.timeWindowMs) return false;

        return true;
    }

    /**
     * Validate conversation flow
     */
    validateConversationFlow(messages, result) {
        // Sort messages by timestamp first to ensure proper order
        const sortedMessages = [...messages].sort((a, b) => a.timestamp - b.timestamp);
        
        // Check for reasonable time gaps between consecutive messages
        for (let i = 1; i < sortedMessages.length; i++) {
            const gap = sortedMessages[i].timestamp - sortedMessages[i - 1].timestamp;
            
            // Negative gap indicates non-chronological order
            if (gap < 0) {
                result.reason = 'non_chronological_timestamps';
                result.fallbackToNew = true;
                return false;
            }
            
            // Very large gaps (>24 hours) might indicate separate conversations
            if (gap > 86400000) {
                result.recommendations.push('large_time_gap_detected');
            }
            
            // Very small gaps (<100ms) might indicate duplicate messages
            if (gap < 100) {
                result.recommendations.push('possible_duplicate_messages');
            }
        }

        return true;
    }

    /**
     * Validate time window
     */
    validateTimeWindow(messages, result) {
        const now = Date.now();
        const messageTimes = messages.map(m => m.timestamp);
        
        const oldestMessage = Math.min(...messageTimes);
        const newestMessage = Math.max(...messageTimes);
        
        const timeSpan = newestMessage - oldestMessage;
        
        // If conversation spans more than 24 hours, recommend context trimming
        if (timeSpan > this.validationRules.timeWindowMs) {
            result.recommendations.push('trim_old_messages');
        }

        // Check if newest message is too old (more than 24 hours)
        if (now - newestMessage > this.validationRules.timeWindowMs) {
            result.reason = 'all_messages_too_old';
            result.fallbackToNew = true;
            return false;
        }

        // Check if oldest message is extremely old (more than 7 days)
        if (now - oldestMessage > 604800000) { // 7 days
            result.recommendations.push('very_old_conversation');
        }

        // Check for future timestamps (more than 5 minutes in future)
        if (newestMessage > now + 300000) { // 5 minutes
            result.reason = 'future_timestamps';
            result.fallbackToNew = true;
            return false;
        }

        return true;
    }

    /**
     * Validate context completeness
     */
    validateCompleteness(messages, result) {
        const senders = [...new Set(messages.map(m => m.sender))];
        
        // Single participant conversation
        if (senders.length === 1) {
            result.recommendations.push('single_participant_conversation');
        }

        // Check for alternating conversation pattern
        let alternatingPattern = true;
        let consecutiveSameSender = 0;
        let maxConsecutiveSameSender = 0;
        
        for (let i = 1; i < messages.length; i++) {
            if (messages[i].sender === messages[i - 1].sender) {
                consecutiveSameSender++;
                maxConsecutiveSameSender = Math.max(maxConsecutiveSameSender, consecutiveSameSender);
                alternatingPattern = false;
            } else {
                consecutiveSameSender = 0;
            }
        }

        if (!alternatingPattern && messages.length > 2) {
            result.recommendations.push('non_alternating_pattern');
        }

        // Check message distribution
        const senderCounts = {};
        senders.forEach(sender => {
            senderCounts[sender] = messages.filter(m => m.sender === sender).length;
        });

        const maxCount = Math.max(...Object.values(senderCounts));
        const totalCount = messages.length;

        if (maxCount / totalCount > 0.8) {
            result.recommendations.push('imbalanced_conversation');
        }

        // Check for very short messages (might be incomplete)
        const shortMessages = messages.filter(m => m.message.length < 5).length;
        if (shortMessages / totalCount > 0.5) {
            result.recommendations.push('many_short_messages');
        }

        // Check for very long messages (might be pasted content)
        const longMessages = messages.filter(m => m.message.length > 500).length;
        if (longMessages > 0) {
            result.recommendations.push('contains_long_messages');
        }

        // Check for potential system messages or notifications
        const systemMessagePatterns = [
            /left the group/i,
            /joined the group/i,
            /changed the subject/i,
            /added you/i,
            /removed you/i
        ];
        
        const systemMessages = messages.filter(m => 
            systemMessagePatterns.some(pattern => pattern.test(m.message))
        ).length;
        
        if (systemMessages > 0) {
            result.recommendations.push('contains_system_messages');
        }

        // Ensure we always have at least one recommendation if there are issues
        if (result.recommendations.length === 0 && (senders.length === 1 || !alternatingPattern)) {
            result.recommendations.push('conversation_pattern_analysis');
        }

        return true;
    }

    /**
     * Determine context type
     */
    determineContextType(messages) {
        if (messages.length <= 2) return 'early_conversation';
        if (messages.length >= 10) return 'established_conversation';
        return 'ongoing_conversation';
    }

    /**
     * Generate fallback context
     */
    generateFallbackContext(originalContext) {
        return {
            messages: [],
            tone: null,
            contextSummary: 'This is the start of the conversation',
            isFallback: true,
            originalIssue: originalContext.validationResult?.reason || 'unknown'
        };
    }

    /**
     * Sanitize and repair context
     */
    repairContext(contextData) {
        try {
            const repaired = {
                ...contextData,
                messages: this.repairMessages(contextData.messages || [])
            };

            // Regenerate summary if needed
            if (!repaired.contextSummary || repaired.contextSummary.includes('undefined')) {
                repaired.contextSummary = this.generateSafeSummary(repaired.messages);
            }

            return repaired;
        } catch (error) {
            console.error('ContextValidator: Repair failed', error);
            return this.generateFallbackContext({ validationResult: { reason: 'repair_failed' } });
        }
    }

    /**
     * Repair message array
     */
    repairMessages(messages) {
        if (!Array.isArray(messages)) return [];

        return messages
            .filter(msg => msg && typeof msg === 'object')
            .map(msg => ({
                sender: msg.sender || 'Unknown',
                message: msg.message || '',
                timestamp: msg.timestamp || Date.now(),
                isOutgoing: msg.isOutgoing || false
            }))
            .filter(msg => msg.message.trim().length > 0)
            .sort((a, b) => a.timestamp - b.timestamp)
            .slice(-50); // Keep last 50 messages
    }

    /**
     * Generate safe summary
     */
    generateSafeSummary(messages) {
        if (!messages || messages.length === 0) {
            return 'This is the start of the conversation';
        }

        const recentMessages = messages.slice(-3);
        const context = recentMessages
            .map(m => `${m.sender || 'User'}: ${m.message || ''}`)
            .join('\n');

        return context.length > 200 ? context.substring(0, 197) + '...' : context;
    }
}

// Export for use in ReplyService
(function () {
    const globalScope = (typeof self !== 'undefined' && 
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncContextValidator = ContextValidator;
        console.log('PersonaSync AI: Context Validator loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ContextValidator;
    }
})();
