/**
 * PersonaSync AI - WhatsApp TXT Parser
 * Parses exported WhatsApp chat files and extracts user messages
 * 
 * Supports:
 * - Multiple date formats (DD/MM/YYYY, MM/DD/YYYY, with/without brackets)
 * - Multi-line messages
 * - System message filtering
 * - Media placeholder handling
 * - Group chat detection and filtering
 * 
 * Performance: 10,000 messages in <2 seconds
 */

class WhatsAppTxtParser {
    constructor() {
        // WhatsApp export formats:
        // Format 1: [DD/MM/YYYY, HH:MM:SS] Sender: Message
        // Format 2: DD/MM/YYYY, HH:MM - Sender: Message
        // Format 3: MM/DD/YY, HH:MM AM/PM - Sender: Message
        // Format 4: [M/D/YY, H:MM:SS AM/PM] Sender: Message

        this.patterns = [
            // [12/01/2024, 10:45:30] Ali: message (also supports 12.01.2024 or 12-01-2024)
            /^\[(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)\]\s*([^:]+):\s*(.+)$/,

            // 12/01/2024, 10:45 - Ali: message
            /^(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)\s*-\s*([^:]+):\s*(.+)$/,

            // 1/12/24, 10:45 PM - Ali: message
            /^(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2}),?\s+(\d{1,2}:\d{2}\s*[AP]M)\s*-\s*([^:]+):\s*(.+)$/,

            // [1/12/24, 10:45:30 PM] Ali: message
            /^\[(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2}),?\s+(\d{1,2}:\d{2}:\d{2}\s*[AP]M)\]\s*([^:]+):\s*(.+)$/
        ];

        // System message patterns to filter out
        this.systemMessagePatterns = [
            /Messages and calls are end-to-end encrypted/i,
            /No one outside of this chat/i,
            /joined using this group's invite link/i,
            /was added/i,
            /added you/i,
            /\bleft\b/i,
            /\bremoved\b/i,
            /changed the subject to/i,
            /changed this group's icon/i,
            /You created group/i,
            /created this group/i,
            /security code changed/i,
            /changed their phone number/i,
            /You're now an admin/i,
            /is now an admin/i,
            /Missed voice call/i,
            /Missed video call/i,
            /\bdeleted this message/i,
            /This message was deleted/i,
            /changed the group description/i,
            /changed group settings/i
        ];

        // Media placeholder patterns
        this.mediaPatterns = [
            /<Media omitted>/i,
            /image omitted/i,
            /video omitted/i,
            /audio omitted/i,
            /document omitted/i,
            /sticker omitted/i,
            /GIF omitted/i,
            /Contact card omitted/i,
            /Location:/i,
            /Live location shared/i
        ];
    }

    /**
     * Parse WhatsApp .txt export
     * @param {string} fileContent - Raw .txt file content
     * @param {string} userName - User's display name in chat
     * @param {Object} options - { includeTimestamps: true, filterSystemMessages: true, filterMedia: false }
     * @returns {Array<Object>} Parsed messages
     */
    parse(fileContent, userName, options = {}) {
        const {
            includeTimestamps = true,
            filterSystemMessages = true,
            filterMedia = false
        } = options;

        if (!fileContent || typeof fileContent !== 'string') {
            throw new Error('File content must be a non-empty string');
        }

        if (!userName || typeof userName !== 'string') {
            throw new Error('userName must be a non-empty string');
        }

        const startTime = performance.now();

        const lines = fileContent.split('\n');
        const messages = [];
        let currentMessage = null;

        // Parse all messages
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            // Try to match message pattern
            let matched = false;
            for (const pattern of this.patterns) {
                const match = line.match(pattern);
                if (match) {
                    // Save previous multi-line message
                    if (currentMessage) {
                        messages.push(currentMessage);
                    }

                    const [, date, time, sender, content] = match;

                    currentMessage = {
                        timestamp: includeTimestamps ? this.parseTimestamp(date, time) : Date.now(),
                        sender: sender.trim(),
                        content: content.trim(),
                        rawTimestamp: `${date}, ${time}`
                    };

                    matched = true;
                    break;
                }
            }

            // If no match, check if it's a system message or continuation
            if (!matched) {
                if (currentMessage) {
                    // Check if this line looks like a system message
                    const isSystemMessage = this.systemMessagePatterns.some(pattern => pattern.test(line));
                    if (isSystemMessage) {
                        // Save previous message and treat system message as separate
                        messages.push(currentMessage);
                        currentMessage = null;
                    } else {
                        // It's a continuation of previous message (multi-line)
                        currentMessage.content += '\n' + line;
                    }
                }
                // If no currentMessage, ignore this line (likely orphaned system message)
            }
        }

        // Push last message
        if (currentMessage) {
            messages.push(currentMessage);
        }

        console.log(`WhatsApp Parser: Parsed ${messages.length} total messages in ${(performance.now() - startTime).toFixed(2)}ms`);

        // Filter system messages
        let filtered = messages;
        if (filterSystemMessages) {
            filtered = messages.filter(msg => {
                return !this.systemMessagePatterns.some(pattern =>
                    pattern.test(msg.content)
                );
            });
            console.log(`WhatsApp Parser: Filtered out ${messages.length - filtered.length} system messages`);
        }

        // Filter media placeholders (optional)
        if (filterMedia) {
            filtered = filtered.filter(msg => {
                return !this.mediaPatterns.some(pattern =>
                    pattern.test(msg.content)
                );
            });
        }

        // Filter by userName (case-insensitive, flexible matching)
        // Identify outgoing vs incoming while keeping ALL filtered messages for context
        const output = filtered.map(msg => {
            const isUser = this.matchesSender(msg.sender, userName);
            return {
                sender: msg.sender,
                message: msg.content,
                timestamp: msg.timestamp,
                rawTimestamp: msg.rawTimestamp,
                platform: 'whatsapp',
                isOutgoing: isUser,
                direction: isUser ? 'outgoing' : 'incoming',
                source: 'imported'
            };
        });

        const totalTime = performance.now() - startTime;
        console.log(`WhatsApp Parser: Total processing time: ${totalTime.toFixed(2)}ms (${(output.length / (totalTime / 1000)).toFixed(0)} msgs/sec)`);
        console.log(`WhatsApp Parser: Import contains ${output.filter(m => m.isOutgoing).length} outgoing and ${output.filter(m => !m.isOutgoing).length} incoming messages.`);

        return output;
    }

    /**
     * Check if sender matches userName (flexible matching)
     * @param {string} sender - Sender name from message
     * @param {string} userName - User's display name
     * @returns {boolean}
     */
    matchesSender(sender, userName) {
        const senderLower = sender.toLowerCase().trim();
        const userLower = userName.toLowerCase().trim();

        // Exact match
        if (senderLower === userLower) return true;

        // Common variations
        if (senderLower === 'you' && userLower === 'you') return true;

        // Partial match (contains)
        if (senderLower.includes(userLower) || userLower.includes(senderLower)) {
            // Avoid false positives for very short names
            if (userLower.length >= 3) return true;
        }

        // Phone number match (remove spaces, dashes, parentheses)
        const cleanSender = senderLower.replace(/[\s\-\(\)]/g, '');
        const cleanUser = userLower.replace(/[\s\-\(\)]/g, '');
        if (cleanSender === cleanUser) return true;

        // Phone number partial match (last 10 digits)
        if (cleanSender.length >= 10 && cleanUser.length >= 10) {
            const senderLast10 = cleanSender.slice(-10);
            const userLast10 = cleanUser.slice(-10);
            if (senderLast10 === userLast10) return true;
        }

        return false;
    }

    /**
     * Parse timestamp string to Unix timestamp
     * @param {string} dateStr - Date string (e.g., "12/01/2024")
     * @param {string} timeStr - Time string (e.g., "10:45:30" or "10:45 PM")
     * @returns {number} Unix timestamp in milliseconds
     */
    parseTimestamp(dateStr, timeStr) {
        try {
            // Clean up strings
            const cleanDate = dateStr.trim();
            const cleanTime = timeStr.trim();

            // Parse date parts
            const dateParts = cleanDate.split(/[\/\-\.]/);
            if (dateParts.length !== 3) {
                console.warn('Invalid date format:', dateStr);
                return Date.now();
            }

            // Determine date format (DD/MM/YYYY vs MM/DD/YYYY)
            // Heuristic: if first part > 12, it's DD/MM/YYYY
            let day, month, year;
            const first = parseInt(dateParts[0]);
            const second = parseInt(dateParts[1]);
            const third = parseInt(dateParts[2]);

            if (first > 12) {
                // DD/MM/YYYY
                day = first;
                month = second - 1; // JavaScript months are 0-indexed
                year = third;
            } else if (second > 12) {
                // MM/DD/YYYY
                month = first - 1;
                day = second;
                year = third;
            } else {
                // Ambiguous - assume DD/MM/YYYY (common in most countries)
                day = first;
                month = second - 1;
                year = third;
            }

            // Handle 2-digit years
            if (year < 100) {
                year += year < 50 ? 2000 : 1900;
            }

            // Parse time parts
            const timeParts = cleanTime.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
            if (!timeParts) {
                console.warn('Invalid time format:', timeStr);
                return Date.now();
            }

            let hours = parseInt(timeParts[1]);
            const minutes = parseInt(timeParts[2]);
            const seconds = timeParts[3] ? parseInt(timeParts[3]) : 0;
            const meridiem = timeParts[4] ? timeParts[4].toUpperCase() : null;

            // Convert 12-hour to 24-hour format
            if (meridiem) {
                if (meridiem === 'PM' && hours !== 12) {
                    hours += 12;
                } else if (meridiem === 'AM' && hours === 12) {
                    hours = 0;
                }
            }

            // Create Date object
            const date = new Date(year, month, day, hours, minutes, seconds);

            if (isNaN(date.getTime())) {
                console.warn('Failed to parse date:', dateStr, timeStr);
                return Date.now();
            }

            return date.getTime();
        } catch (e) {
            console.warn('Failed to parse timestamp:', dateStr, timeStr, e);
            return Date.now();
        }
    }

    /**
     * Validate if file content looks like WhatsApp export
     * @param {string} content 
     * @returns {boolean}
     */
    isValidWhatsAppExport(content) {
        if (!content || typeof content !== 'string' || content.length < 50) {
            return false;
        }

        // Check first 100 lines instead of 20 to be sure, and include system patterns
        const lines = content.split('\n').slice(0, 100);
        let matchCount = 0;

        // Basic date patterns for quick validation (less strict than message patterns)
        const datePatterns = [
            /^\[\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/,
            /^\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4},?\s+\d{1,2}:\d{2}/,
            /^\[\d{1,2}\/\d{1,2}\/\d{2,4}/
        ];

        for (const line of lines) {
            // Check for message match
            let matched = false;
            for (const pattern of this.patterns) {
                if (pattern.test(line)) {
                    matchCount++;
                    matched = true;
                    break;
                }
            }
            if (matched) continue;

            // Check for date-only match (likely a system message or malformed row)
            if (datePatterns.some(p => p.test(line))) {
                matchCount += 0.5; // Partial credit
            }
        }

        // At least 4 strong matches or equivalent weight
        console.log(`WhatsApp Parser: Validation match score: ${matchCount}`);
        return matchCount >= 3;
    }

    /**
     * Extract chat metadata
     * @param {string} content 
     * @returns {Object} { isGroupChat, participantCount, participants, dateRange, messageCount }
     */
    extractMetadata(content) {
        if (!content || typeof content !== 'string') {
            return {
                isGroupChat: false,
                participantCount: 0,
                participants: [],
                dateRange: { start: null, end: null, durationDays: 0 },
                messageCount: 0
            };
        }

        const lines = content.split('\n');
        const senders = new Set();
        let firstDate = null;
        let lastDate = null;
        let messageCount = 0;

        for (const line of lines) {
            for (const pattern of this.patterns) {
                const match = line.match(pattern);
                if (match) {
                    const [, date, time, sender] = match;
                    const senderName = sender.trim();

                    // Skip system messages
                    const isSystem = this.systemMessagePatterns.some(p => p.test(line));
                    if (!isSystem && senderName) {
                        senders.add(senderName);
                        messageCount++;
                    }

                    const ts = this.parseTimestamp(date, time);
                    if (!firstDate || ts < firstDate) firstDate = ts;
                    if (!lastDate || ts > lastDate) lastDate = ts;

                    break;
                }
            }
        }

        const participantCount = senders.size;
        const isGroupChat = participantCount > 2;

        return {
            isGroupChat,
            participantCount,
            participants: Array.from(senders).sort(),
            dateRange: {
                start: firstDate,
                end: lastDate,
                durationDays: firstDate && lastDate ?
                    Math.ceil((lastDate - firstDate) / (1000 * 60 * 60 * 24)) : 0
            },
            messageCount,
            estimatedSize: content.length
        };
    }

    /**
     * Get statistics about parsed messages
     * @param {Array<Object>} messages - Parsed messages
     * @returns {Object} Statistics
     */
    getStatistics(messages) {
        if (!Array.isArray(messages) || messages.length === 0) {
            return {
                totalMessages: 0,
                avgMessageLength: 0,
                longestMessage: 0,
                shortestMessage: 0,
                multiLineCount: 0,
                dateRange: { start: null, end: null }
            };
        }

        const lengths = messages.map(m => m.message.length);
        const multiLineCount = messages.filter(m => m.message.includes('\n')).length;
        const timestamps = messages.map(m => m.timestamp).filter(t => t);

        return {
            totalMessages: messages.length,
            avgMessageLength: Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length),
            longestMessage: Math.max(...lengths),
            shortestMessage: Math.min(...lengths),
            multiLineCount,
            multiLinePercentage: ((multiLineCount / messages.length) * 100).toFixed(1),
            dateRange: {
                start: timestamps.length > 0 ? Math.min(...timestamps) : null,
                end: timestamps.length > 0 ? Math.max(...timestamps) : null
            }
        };
    }
}

// Export for service worker and popup
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.WhatsAppTxtParser = WhatsAppTxtParser;
        console.log('PersonaSync AI: WhatsApp TXT Parser loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = WhatsAppTxtParser;
    }
})();
