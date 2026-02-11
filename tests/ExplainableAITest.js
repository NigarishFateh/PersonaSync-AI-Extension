/**
 * Explainable AI Tests
 * Tests explanation generation, UI components, and data privacy
 */

// Mock chrome APIs
global.chrome = {
    storage: {
        sync: { get: (keys, cb) => cb({}), set: (data, cb) => cb && cb() },
        local: { get: (keys, cb) => cb({}), set: (data, cb) => cb && cb() }
    }
};

// Mock DOM environment
global.document = {
    createElement: (tag) => ({
        id: '',
        className: '',
        innerHTML: '',
        style: {},
        dataset: {},
        classList: {
            add: () => {},
            remove: () => {},
            toggle: () => {},
            contains: () => false
        },
        appendChild: () => {},
        remove: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        removeEventListener: () => {}
    }),
    getElementById: () => null,
    head: { appendChild: () => {} },
    body: { appendChild: () => {} },
    addEventListener: () => {}
};

global.window = {
    location: { href: 'https://web.whatsapp.com/' }
};

// Load ExplainableAI
const ExplainableCode = require('fs').readFileSync(require('path').join(__dirname, '../src/core/ai/ExplainableAI.js'), 'utf8');
eval(ExplainableCode);

class ExplainableAITest {
    constructor() {
        this.explainableAI = new PersonaSyncExplainableAI();
        this.results = { passed: 0, failed: 0, total: 0 };
    }

    assert(condition, message) {
        this.results.total++;
        if (condition) {
            this.results.passed++;
            console.log(` ✅ PASS: ${message}`);
        } else {
            this.results.failed++;
            console.error(` ❌ FAIL: ${message}`);
        }
    }

    assertEqual(actual, expected, message) {
        this.assert(actual === expected, `${message} - Expected: ${expected}, Got: ${actual}`);
    }

    assertContains(text, substring, message) {
        this.assert(text.includes(substring), `${message} - Should contain: "${substring}"`);
    }

    // Test 1: ExplainableAI initialization
    async testInitialization() {
        console.log('\n🧠 Testing ExplainableAI Initialization...');

        await this.explainableAI.initialize();

        this.assert(this.explainableAI.isInitialized, 'Should be initialized');
        this.assert(this.explainableAI.explanationTemplates, 'Should have explanation templates');
        this.assert(this.explainableAI.cacheExpiry === 300000, 'Should have 5 minute cache expiry');
        this.assert(this.explainableAI.explanationCache instanceof Map, 'Should have explanation cache');

        return true;
    }

    // Test 2: Template system
    async testTemplateSystem() {
        console.log('\n📋 Testing Template System...');

        await this.explainableAI.initialize();

        // Check template categories
        const templates = this.explainableAI.explanationTemplates;
        
        this.assert(templates.tone, 'Should have tone templates');
        this.assert(templates.context, 'Should have context templates');
        this.assert(templates.personality, 'Should have personality templates');
        this.assert(templates.mood, 'Should have mood templates');
        this.assert(templates.contact, 'Should have contact templates');
        this.assert(templates.preset, 'Should have preset templates');

        // Check specific templates
        this.assert(templates.tone.casual, 'Should have casual tone template');
        this.assert(templates.context.ongoing_conversation, 'Should have ongoing conversation template');
        this.assert(templates.personality.emoji_usage, 'Should have emoji usage template');
        this.assert(templates.mood.happy, 'Should have happy mood template');
        this.assert(templates.contact.friend, 'Should have friend contact template');
        this.assert(templates.preset.auto, 'Should have auto preset template');

        return true;
    }

    // Test 3: Basic explanation generation
    async testBasicExplanationGeneration() {
        console.log('\n💬 Testing Basic Explanation Generation...');

        await this.explainableAI.initialize();

        const testData = {
            replyText: "Hey! That sounds great! 😊",
            incomingMessage: "I got the job!",
            conversationContext: {
                messages: [
                    { message: "How did the interview go?", timestamp: Date.now() - 10000 },
                    { message: "I got the job!", timestamp: Date.now() - 5000 }
                ]
            },
            userProfile: {
                traits: { tone: 'casual', emojiUsage: 'high' }
            },
            moodAnalysis: { mood: 'happy', confidence: 0.8 },
            contactProfile: { category: 'friend' },
            stylePreset: { id: 'chill', name: 'Chill' },
            intent: 'greeting',
            platform: 'whatsapp'
        };

        const explanation = await this.explainableAI.generateExplanation(testData);

        this.assert(explanation, 'Should generate explanation');
        this.assert(typeof explanation === 'string', 'Explanation should be a string');
        this.assert(explanation.length > 10, 'Explanation should have meaningful content');
        this.assertContains(explanation, 'conversation', 'Should mention conversation context');
        this.assertContains(explanation, 'tone', 'Should mention tone');

        return true;
    }

    // Test 4: Tone explanation
    async testToneExplanation() {
        console.log('\n🎭 Testing Tone Explanation...');

        await this.explainableAI.initialize();

        // Test different tones
        const toneTests = [
            {
                replyText: "That's awesome! 🎉",
                userProfile: { traits: { tone: 'casual' } },
                expectedKeyword: 'casual'
            },
            {
                replyText: "Thank you for your consideration.",
                userProfile: { traits: { tone: 'formal' } },
                expectedKeyword: 'formal'
            },
            {
                replyText: "I understand your concern.",
                userProfile: { traits: { tone: 'professional' } },
                expectedKeyword: 'professional'
            }
        ];

        for (const test of toneTests) {
            const explanation = this.explainableAI.explainTone(test.replyText, test.userProfile, null);
            this.assertContains(explanation.toLowerCase(), test.expectedKeyword.toLowerCase(), 
                `Should explain ${test.expectedKeyword} tone`);
        }

        return true;
    }

    // Test 5: Context explanation
    async testContextExplanation() {
        console.log('\n📝 Testing Context Explanation...');

        await this.explainableAI.initialize();

        // Test ongoing conversation
        const contextTest = {
            conversationContext: {
                messages: [
                    { message: "Hi there!", timestamp: Date.now() - 10000 },
                    { message: "How are you?", timestamp: Date.now() - 5000 }
                ]
            },
            intent: 'question'
        };

        const explanation = this.explainableAI.explainContext(contextTest.conversationContext, contextTest.intent);
        this.assertContains(explanation, 'ongoing', 'Should mention ongoing conversation');

        // Test new conversation
        const newConversationTest = {
            conversationContext: { messages: [] },
            intent: 'greeting'
        };

        const newExplanation = this.explainableAI.explainContext(newConversationTest.conversationContext, newConversationTest.intent);
        this.assertContains(newExplanation, 'new', 'Should mention new conversation');

        return true;
    }

    // Test 6: Personality explanation
    async testPersonalityExplanation() {
        console.log('\n👤 Testing Personality Explanation...');

        await this.explainableAI.initialize();

        // Test emoji usage
        const emojiTest = {
            replyText: "Great! 😊👍",
            userProfile: { traits: { emojiUsage: 'high' } }
        };

        const emojiExplanation = this.explainableAI.explainPersonality(emojiTest.replyText, emojiTest.userProfile, null);
        this.assertContains(emojiExplanation, 'emoji', 'Should mention emoji usage');

        // Test length preference
        const lengthTest = {
            replyText: "This is a very long message with lots of details and information.",
            userProfile: { traits: { lengthPreference: 'long' } }
        };

        const lengthExplanation = this.explainableAI.explainPersonality(lengthTest.replyText, lengthTest.userProfile, null);
        this.assertContains(lengthExplanation, 'length', 'Should mention length preference');

        return true;
    }

    // Test 7: Mood explanation
    async testMoodExplanation() {
        console.log('\n😊 Testing Mood Explanation...');

        await this.explainableAI.initialize();

        const moodTests = [
            {
                moodAnalysis: { mood: 'happy' },
                replyText: "That's wonderful! 🎉",
                expectedKeyword: 'happy'
            },
            {
                moodAnalysis: { mood: 'serious' },
                replyText: "I understand the gravity of this situation.",
                expectedKeyword: 'serious'
            },
            {
                moodAnalysis: { mood: 'busy' },
                replyText: "brb",
                expectedKeyword: 'busy'
            }
        ];

        for (const test of moodTests) {
            const explanation = this.explainableAI.explainMood(test.moodAnalysis, test.replyText);
            this.assertContains(explanation.toLowerCase(), test.expectedKeyword, 
                `Should explain ${test.expectedKeyword} mood`);
        }

        return true;
    }

    // Test 8: Contact explanation
    async testContactExplanation() {
        console.log('\n👥 Testing Contact Explanation...');

        await this.explainableAI.initialize();

        const contactTests = [
            {
                contactProfile: { category: 'friend' },
                expectedKeyword: 'friend'
            },
            {
                contactProfile: { category: 'work' },
                expectedKeyword: 'work'
            },
            {
                contactProfile: { category: 'family' },
                expectedKeyword: 'family'
            },
            {
                contactProfile: { category: 'other' },
                expectedKeyword: 'unknown'
            }
        ];

        for (const test of contactTests) {
            const explanation = this.explainableAI.explainContact(test.contactProfile);
            this.assertContains(explanation.toLowerCase(), test.expectedKeyword, 
                `Should explain ${test.expectedKeyword} contact`);
        }

        return true;
    }

    // Test 9: Simple explanation generation
    async testSimpleExplanation() {
        console.log('\n📱 Testing Simple Explanation...');

        await this.explainableAI.initialize();

        const testData = {
            replyText: "That sounds great! 😊",
            incomingMessage: "I got the job!",
            conversationContext: { messages: [] },
            userProfile: null,
            moodAnalysis: { mood: 'happy' },
            contactProfile: null,
            stylePreset: null,
            intent: 'greeting',
            platform: 'whatsapp'
        };

        const simpleExplanation = await this.explainableAI.generateSimpleExplanation(testData);

        this.assert(simpleExplanation, 'Should generate simple explanation');
        this.assert(simpleExplanation.length <= 100, 'Should be concise (under 100 chars)');
        this.assert(typeof simpleExplanation === 'string', 'Should be a string');

        return true;
    }

    // Test 10: Detailed explanation generation
    async testDetailedExplanation() {
        console.log('\n📊 Testing Detailed Explanation...');

        await this.explainableAI.initialize();

        const testData = {
            replyText: "That's wonderful news! Congratulations! 🎉",
            incomingMessage: "I got the promotion!",
            conversationContext: {
                messages: [
                    { message: "How did the meeting go?", timestamp: Date.now() - 15000 },
                    { message: "I got the promotion!", timestamp: Date.now() - 5000 }
                ]
            },
            userProfile: {
                traits: { tone: 'casual', emojiUsage: 'high' }
            },
            moodAnalysis: { mood: 'happy', confidence: 0.9 },
            contactProfile: { category: 'friend' },
            stylePreset: { id: 'chill', name: 'Chill' },
            intent: 'greeting',
            platform: 'whatsapp'
        };

        const detailedExplanation = await this.explainableAI.generateDetailedExplanation(testData);

        this.assert(detailedExplanation, 'Should generate detailed explanation');
        this.assert(detailedExplanation.primary_reason, 'Should have primary reason');
        this.assert(detailedExplanation.tone_analysis, 'Should have tone analysis');
        this.assert(detailedExplanation.context_analysis, 'Should have context analysis');
        this.assert(detailedExplanation.personality_factors, 'Should have personality factors');
        this.assert(detailedExplanation.mood_consideration, 'Should have mood consideration');
        this.assert(detailedExplanation.relationship_adaptation, 'Should have relationship adaptation');
        this.assert(detailedExplanation.style_preset_influence, 'Should have style preset influence');
        this.assert(detailedExplanation.platform_adaptation, 'Should have platform adaptation');

        return true;
    }

    // Test 11: Explanation combination
    async testExplanationCombination() {
        console.log('\n🔗 Testing Explanation Combination...');

        await this.explainableAI.initialize();

        const components = {
            tone: "I used a casual tone because your recent messages show you prefer relaxed conversations.",
            context: "I maintained the conversation flow by referencing our previous discussion.",
            personality: "I used emojis because you tend to include them in your messages.",
            mood: "I matched your positive energy with an enthusiastic response.",
            contact: "I used a friendly tone since this is a personal conversation.",
            preset: "I kept it relaxed and casual as you selected the 'Chill' style preset.",
            platform: "I kept it conversational and friendly, appropriate for WhatsApp messaging."
        };

        const combined = this.explainableAI.combineExplanation(components);

        this.assert(combined, 'Should combine explanations');
        this.assert(combined.includes('casual'), 'Should include tone explanation');
        this.assert(combined.includes('conversation'), 'Should include context explanation');
        this.assert(combined.includes('emojis'), 'Should include personality explanation');
        this.assert(combined.includes('positive'), 'Should include mood explanation');
        this.assert(combined.includes('friendly'), 'Should include contact explanation');
        this.assert(combined.includes('Chill'), 'Should include preset explanation');
        this.assert(combined.includes('WhatsApp'), 'Should include platform explanation');

        return true;
    }

    // Test 12: Cache functionality
    async testCacheFunctionality() {
        console.log('\n💾 Testing Cache Functionality...');

        await this.explainableAI.initialize();

        const testData = {
            replyText: "Test message",
            incomingMessage: "Test incoming",
            conversationContext: { messages: [] },
            userProfile: null,
            moodAnalysis: null,
            contactProfile: null,
            stylePreset: null,
            intent: 'greeting',
            platform: 'whatsapp'
        };

        // Generate explanation (should cache)
        const explanation1 = await this.explainableAI.generateExplanation(testData);

        // Check cache
        const stats1 = this.explainableAI.getStats();
        this.assertEqual(stats1.cacheSize, 1, 'Should have 1 cached explanation');

        // Generate same explanation (should use cache)
        const explanation2 = await this.explainableAI.generateExplanation(testData);
        this.assertEqual(explanation1, explanation2, 'Should return cached explanation');

        // Reset cache
        this.explainableAI.resetCache();
        const stats2 = this.explainableAI.getStats();
        this.assertEqual(stats2.cacheSize, 0, 'Should have empty cache after reset');

        return true;
    }

    // Test 13: Data privacy validation
    async testDataPrivacyValidation() {
        console.log('\n🔒 Testing Data Privacy Validation...');

        await this.explainableAI.initialize();

        // Test with potentially sensitive data
        const sensitiveExplanation = "I used your password and secret key to generate this response.";
        const validatedExplanation = this.explainableAI.validateExplanation(sensitiveExplanation);

        this.assert(validatedExplanation !== sensitiveExplanation, 'Should filter sensitive data');
        this.assertContains(validatedExplanation, 'conversation context', 'Should fall back to safe explanation');

        // Test with safe explanation
        const safeExplanation = "I adapted to your communication style based on our conversation.";
        const validatedSafeExplanation = this.explainableAI.validateExplanation(safeExplanation);
        this.assertEqual(validatedSafeExplanation, safeExplanation, 'Should keep safe explanation unchanged');

        return true;
    }

    // Test 14: Edge cases
    async testEdgeCases() {
        console.log('\n🔍 Testing Edge Cases...');

        await this.explainableAI.initialize();

        // Test with minimal data
        const minimalData = {
            replyText: "Hi",
            incomingMessage: "Hello",
            conversationContext: null,
            userProfile: null,
            moodAnalysis: null,
            contactProfile: null,
            stylePreset: null,
            intent: null,
            platform: null
        };

        const minimalExplanation = await this.explainableAI.generateExplanation(minimalData);
        this.assert(minimalExplanation, 'Should handle minimal data');
        this.assert(minimalExplanation.length > 5, 'Should generate meaningful explanation');

        // Test with empty reply text
        const emptyReplyData = {
            ...minimalData,
            replyText: ""
        };

        const emptyExplanation = await this.explainableAI.generateExplanation(emptyReplyData);
        this.assert(emptyExplanation, 'Should handle empty reply text');

        // Test with null data
        const nullExplanation = await this.explainableAI.generateExplanation(null);
        this.assert(nullExplanation, 'Should handle null data');

        return true;
    }

    // Test 15: Performance
    async testPerformance() {
        console.log('\n⚡ Testing Performance...');

        await this.explainableAI.initialize();

        const testData = {
            replyText: "This is a test response with some content and context.",
            incomingMessage: "Test incoming message",
            conversationContext: {
                messages: [
                    { message: "Previous message", timestamp: Date.now() - 10000 },
                    { message: "Another message", timestamp: Date.now() - 5000 }
                ]
            },
            userProfile: {
                traits: { tone: 'casual', emojiUsage: 'moderate' }
            },
            moodAnalysis: { mood: 'neutral', confidence: 0.7 },
            contactProfile: { category: 'friend' },
            stylePreset: { id: 'auto', name: 'Auto' },
            intent: 'reply',
            platform: 'whatsapp'
        };

        // Test multiple generations
        const startTime = performance.now();
        
        for (let i = 0; i < 10; i++) {
            await this.explainableAI.generateExplanation(testData);
        }

        const endTime = performance.now();
        const duration = endTime - startTime;

        console.log(`Generated 10 explanations in ${duration.toFixed(2)}ms`);
        this.assert(duration < 1000, 'Should generate 10 explanations in under 1 second');
        this.assert(duration / 10 < 100, 'Average generation time should be under 100ms');

        return true;
    }

    // Run all tests
    async runAll() {
        console.log('\n🧪 Running Explainable AI Tests...\n');

        await this.testInitialization();
        await this.testTemplateSystem();
        await this.testBasicExplanationGeneration();
        await this.testToneExplanation();
        await this.testContextExplanation();
        await this.testPersonalityExplanation();
        await this.testMoodExplanation();
        await this.testContactExplanation();
        await this.testSimpleExplanation();
        await this.testDetailedExplanation();
        await this.testExplanationCombination();
        await this.testCacheFunctionality();
        await this.testDataPrivacyValidation();
        await this.testEdgeCases();
        await this.testPerformance();

        console.log('\n' + '='.repeat(50));
        console.log('📊 Explainable AI Test Results:');
        console.log(`   Total Tests: ${this.results.total}`);
        console.log(`   ✅ Passed: ${this.results.passed}`);
        console.log(`   ❌ Failed: ${this.results.failed}`);
        console.log(`   Success Rate: ${((this.results.passed / this.results.total) * 100).toFixed(1)}%`);
        console.log('='.repeat(50) + '\n');

        return this.results.failed === 0;
    }
}

// Run tests if executed directly
if (typeof module !== 'undefined' && require.main === module) {
    const tests = new ExplainableAITest();
    tests.runAll().then(success => {
        process.exit(success ? 0 : 1);
    });
}

// Export for use in other test files
if (typeof module !== 'undefined') {
    module.exports = ExplainableAITest;
}
