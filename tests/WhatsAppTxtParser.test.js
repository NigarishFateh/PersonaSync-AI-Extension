/**
 * WhatsApp TXT Parser - Unit Tests
 * Tests all parsing scenarios and edge cases
 */

// Mock performance API for Node.js environment
if (typeof performance === 'undefined') {
    global.performance = {
        now: () => Date.now()
    };
}

// Load the parser
const WhatsAppTxtParser = require('../src/core/importers/WhatsAppTxtParser.js');

// Test data
const testCases = {
    // Format 1: Brackets with seconds
    format1: `[12/01/2024, 10:45:30] Ali: kya haal hai?
[12/01/2024, 10:46:15] Sara: theek hoon, tum?
[12/01/2024, 10:47:00] Ali: bilkul sahi 😄`,

    // Format 2: No brackets, with dash
    format2: `12/01/2024, 10:45 - Ali: How are you?
12/01/2024, 10:46 - Sara: I'm good, thanks!
12/01/2024, 10:47 - Ali: Great to hear!`,

    // Format 3: 12-hour format with AM/PM
    format3: `1/12/24, 10:45 PM - Ali: Good night
1/12/24, 10:46 PM - Sara: Sleep well
1/12/24, 11:00 PM - Ali: You too`,

    // Format 4: Brackets with AM/PM
    format4: `[1/12/24, 10:45:30 PM] Ali: Testing
[1/12/24, 10:46:00 PM] Sara: Received`,

    // Multi-line messages
    multiLine: `[12/01/2024, 10:45:30] Ali: This is line 1
This is line 2
This is line 3
[12/01/2024, 10:46:00] Sara: Single line`,

    // System messages
    systemMessages: `[12/01/2024, 10:00:00] Messages and calls are end-to-end encrypted
[12/01/2024, 10:01:00] Ali: Real message
[12/01/2024, 10:02:00] Sara joined using this group's invite link
[12/01/2024, 10:03:00] Ali: Another real message
[12/01/2024, 10:04:00] You created group "Test Group"`,

    // Media placeholders
    mediaMessages: `[12/01/2024, 10:00:00] Ali: Check this out
[12/01/2024, 10:01:00] Ali: <Media omitted>
[12/01/2024, 10:02:00] Sara: image omitted
[12/01/2024, 10:03:00] Ali: Real message after media`,

    // Group chat
    groupChat: `[12/01/2024, 10:00:00] Ali: Hello everyone
[12/01/2024, 10:01:00] Sara: Hi Ali
[12/01/2024, 10:02:00] John: Hey guys
[12/01/2024, 10:03:00] Ali: How's it going?
[12/01/2024, 10:04:00] Sara: Great!`,

    // Phone numbers as names
    phoneNumbers: `[12/01/2024, 10:00:00] +92 300 1234567: Hello
[12/01/2024, 10:01:00] +92 301 7654321: Hi there
[12/01/2024, 10:02:00] +92 300 1234567: How are you?`,

    // Mixed formats (edge case)
    mixed: `[12/01/2024, 10:45:30] Ali: Message 1
12/01/2024, 10:46 - Sara: Message 2
[1/12/24, 10:47:00 PM] Ali: Message 3`,

    // Empty and invalid lines
    edgeCases: `
[12/01/2024, 10:00:00] Ali: Valid message

[12/01/2024, 10:01:00] Sara: Another valid

Invalid line without format
[12/01/2024, 10:02:00] Ali: Back to valid
`
};

// Test suite
class WhatsAppParserTests {
    constructor() {
        this.parser = new WhatsAppTxtParser();
        this.passedTests = 0;
        this.failedTests = 0;
        this.totalTests = 0;
    }

    assert(condition, testName, message = '') {
        this.totalTests++;
        if (condition) {
            this.passedTests++;
            console.log(`✅ PASS: ${testName}`);
        } else {
            this.failedTests++;
            console.error(`❌ FAIL: ${testName}${message ? ' - ' + message : ''}`);
        }
    }

    assertEqual(actual, expected, testName) {
        this.assert(actual === expected, testName, `Expected ${expected}, got ${actual}`);
    }

    // Test 1: Parse Format 1 (Brackets with seconds)
    testFormat1() {
        const messages = this.parser.parse(testCases.format1, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 2, 'Format 1: Parse 2 messages from Ali');
        this.assert(aliMessages[0].message === 'kya haal hai?', 'Format 1: First message content');
        this.assert(aliMessages[0].platform === 'whatsapp', 'Format 1: Platform is whatsapp');
        this.assert(aliMessages[0].direction === 'outgoing', 'Format 1: Direction is outgoing');
        this.assert(aliMessages[0].source === 'imported', 'Format 1: Source is imported');
    }

    // Test 2: Parse Format 2 (No brackets)
    testFormat2() {
        const messages = this.parser.parse(testCases.format2, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 2, 'Format 2: Parse 2 messages from Ali');
        this.assert(aliMessages[0].message === 'How are you?', 'Format 2: First message content');
    }

    // Test 3: Parse Format 3 (12-hour with AM/PM)
    testFormat3() {
        const messages = this.parser.parse(testCases.format3, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 2, 'Format 3: Parse 2 messages from Ali');
        this.assert(aliMessages[0].message === 'Good night', 'Format 3: First message content');
    }

    // Test 4: Parse Format 4 (Brackets with AM/PM)
    testFormat4() {
        const messages = this.parser.parse(testCases.format4, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 1, 'Format 4: Parse 1 message from Ali');
        this.assert(aliMessages[0].message === 'Testing', 'Format 4: Message content');
    }

    // Test 5: Multi-line messages
    testMultiLine() {
        const messages = this.parser.parse(testCases.multiLine, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 1, 'Multi-line: Parse 1 message from Ali');
        this.assert(
            aliMessages[0].message === 'This is line 1\nThis is line 2\nThis is line 3',
            'Multi-line: Message contains all lines'
        );
    }

    // Test 6: System message filtering
    testSystemMessages() {
        const messages = this.parser.parse(testCases.systemMessages, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 2, 'System: Filter out system messages');
        this.assert(aliMessages[0].message === 'Real message', 'System: First real message');
        this.assert(aliMessages[1].message === 'Another real message', 'System: Second real message');
    }

    // Test 7: Media placeholder filtering
    testMediaFiltering() {
        const messagesWithMedia = this.parser.parse(testCases.mediaMessages, 'Ali', { filterMedia: false });
        const messagesWithoutMedia = this.parser.parse(testCases.mediaMessages, 'Ali', { filterMedia: true });
        const aliWithMedia = messagesWithMedia.filter(m => m.isOutgoing);
        const aliWithoutMedia = messagesWithoutMedia.filter(m => m.isOutgoing);

        this.assert(aliWithMedia.length > aliWithoutMedia.length, 'Media: Filter reduces message count');
        this.assert(aliWithoutMedia.length === 2, 'Media: Only non-media messages remain');
    }

    // Test 8: Group chat detection
    testGroupChat() {
        const metadata = this.parser.extractMetadata(testCases.groupChat);
        this.assert(metadata.isGroupChat === true, 'Group: Detected as group chat');
        this.assertEqual(metadata.participantCount, 3, 'Group: 3 participants detected');
        this.assert(metadata.participants.includes('Ali'), 'Group: Ali in participants');
        this.assert(metadata.participants.includes('Sara'), 'Group: Sara in participants');
        this.assert(metadata.participants.includes('John'), 'Group: John in participants');
    }

    // Test 9: Phone number matching
    testPhoneNumbers() {
        const messages = this.parser.parse(testCases.phoneNumbers, '+92 300 1234567');
        const phoneMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(phoneMessages.length, 2, 'Phone: Parse 2 messages from phone number');

        // Test flexible matching (with spaces removed)
        const messages2 = this.parser.parse(testCases.phoneNumbers, '+923001234567');
        const phoneMessages2 = messages2.filter(m => m.isOutgoing);
        this.assertEqual(phoneMessages2.length, 2, 'Phone: Match without spaces');
    }

    // Test 10: Sender matching variations
    testSenderMatching() {
        const testChat = `[12/01/2024, 10:00:00] Ali: Message 1
[12/01/2024, 10:01:00] ali: Message 2
[12/01/2024, 10:02:00] ALI: Message 3`;

        const messages = this.parser.parse(testChat, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 3, 'Sender: Case-insensitive matching');
    }

    // Test 11: Timestamp parsing
    testTimestampParsing() {
        const messages = this.parser.parse(testCases.format1, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assert(aliMessages[0].timestamp > 0, 'Timestamp: Valid timestamp generated');
        this.assert(typeof aliMessages[0].timestamp === 'number', 'Timestamp: Is a number');
        this.assert(aliMessages[0].rawTimestamp, 'Timestamp: Raw timestamp preserved');
    }

    // Test 12: Validation
    testValidation() {
        this.assert(this.parser.isValidWhatsAppExport(testCases.format1), 'Validation: Valid format 1');
        this.assert(this.parser.isValidWhatsAppExport(testCases.format2), 'Validation: Valid format 2');
        this.assert(!this.parser.isValidWhatsAppExport('Random text without format'), 'Validation: Invalid format');
        this.assert(!this.parser.isValidWhatsAppExport(''), 'Validation: Empty string');
    }

    // Test 13: Metadata extraction
    testMetadata() {
        const metadata = this.parser.extractMetadata(testCases.format1);
        this.assert(metadata.participantCount > 0, 'Metadata: Participant count > 0');
        this.assert(metadata.messageCount > 0, 'Metadata: Message count > 0');
        this.assert(metadata.dateRange.start !== null, 'Metadata: Start date exists');
        this.assert(metadata.dateRange.end !== null, 'Metadata: End date exists');
    }

    // Test 14: Statistics
    testStatistics() {
        const messages = this.parser.parse(testCases.multiLine, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        const stats = this.parser.getStatistics(aliMessages);

        this.assert(stats.totalMessages === 1, 'Stats: Total messages correct');
        this.assert(stats.multiLineCount === 1, 'Stats: Multi-line count correct');
        this.assert(stats.avgMessageLength > 0, 'Stats: Average length calculated');
    }

    // Test 15: Performance (10k messages)
    testPerformance() {
        // Generate 10,000 messages
        let largeChat = '';
        for (let i = 0; i < 10000; i++) {
            const hour = Math.floor(i / 60) % 24;
            const minute = i % 60;
            const sender = i % 2 === 0 ? 'Ali' : 'Sara';
            largeChat += `[12/01/2024, ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00] ${sender}: Message ${i}\n`;
        }

        const startTime = performance.now();
        const messages = this.parser.parse(largeChat, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        const endTime = performance.now();
        const duration = endTime - startTime;

        this.assertEqual(aliMessages.length, 5000, 'Performance: Parsed 5000 messages from Ali');
        this.assert(duration < 2000, `Performance: Parsed 10k messages in ${duration.toFixed(2)}ms (< 2000ms)`);

        console.log(`📊 Performance: ${(10000 / (duration / 1000)).toFixed(0)} messages/second`);
    }

    // Test 16: Error handling
    testErrorHandling() {
        try {
            this.parser.parse(null, 'Ali');
            this.assert(false, 'Error: Should throw on null content');
        } catch (e) {
            this.assert(true, 'Error: Throws on null content');
        }

        try {
            this.parser.parse('valid content', null);
            this.assert(false, 'Error: Should throw on null userName');
        } catch (e) {
            this.assert(true, 'Error: Throws on null userName');
        }

        try {
            this.parser.parse('', 'Ali');
            this.assert(false, 'Error: Should throw on empty content');
        } catch (e) {
            this.assert(true, 'Error: Throws on empty content');
        }
    }

    // Test 17: Edge cases
    testEdgeCases() {
        const messages = this.parser.parse(testCases.edgeCases, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        this.assertEqual(aliMessages.length, 2, 'Edge: Handles empty lines and invalid formats');
    }

    // Test 18: Output format
    testOutputFormat() {
        const messages = this.parser.parse(testCases.format1, 'Ali');
        const aliMessages = messages.filter(m => m.isOutgoing);
        const msg = aliMessages[0];

        this.assert(msg.hasOwnProperty('sender'), 'Output: Has sender field');
        this.assert(msg.hasOwnProperty('message'), 'Output: Has message field');
        this.assert(msg.hasOwnProperty('timestamp'), 'Output: Has timestamp field');
        this.assert(msg.hasOwnProperty('platform'), 'Output: Has platform field');
        this.assert(msg.hasOwnProperty('direction'), 'Output: Has direction field');
        this.assert(msg.hasOwnProperty('source'), 'Output: Has source field');

        this.assertEqual(msg.platform, 'whatsapp', 'Output: Platform is whatsapp');
        this.assertEqual(msg.direction, 'outgoing', 'Output: Direction is outgoing');
        this.assertEqual(msg.source, 'imported', 'Output: Source is imported');
    }

    // Run all tests
    runAll() {
        console.log('\n🧪 Running WhatsApp TXT Parser Tests...\n');

        this.testFormat1();
        this.testFormat2();
        this.testFormat3();
        this.testFormat4();
        this.testMultiLine();
        this.testSystemMessages();
        this.testMediaFiltering();
        this.testGroupChat();
        this.testPhoneNumbers();
        this.testSenderMatching();
        this.testTimestampParsing();
        this.testValidation();
        this.testMetadata();
        this.testStatistics();
        this.testPerformance();
        this.testErrorHandling();
        this.testEdgeCases();
        this.testOutputFormat();

        console.log('\n' + '='.repeat(50));
        console.log(`📊 Test Results:`);
        console.log(`   Total Tests: ${this.totalTests}`);
        console.log(`   ✅ Passed: ${this.passedTests}`);
        console.log(`   ❌ Failed: ${this.failedTests}`);
        console.log(`   Success Rate: ${((this.passedTests / this.totalTests) * 100).toFixed(1)}%`);
        console.log('='.repeat(50) + '\n');

        return this.failedTests === 0;
    }
}

// Run tests if executed directly
if (typeof module !== 'undefined' && require.main === module) {
    const tests = new WhatsAppParserTests();
    const success = tests.runAll();
    process.exit(success ? 0 : 1);
}

// Export for use in other test files
if (typeof module !== 'undefined') {
    module.exports = WhatsAppParserTests;
}
