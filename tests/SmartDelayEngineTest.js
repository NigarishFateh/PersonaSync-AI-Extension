/**
 * Smart Delay Engine Tests
 * Tests delay learning, calculation, and adaptation
 */

// Mock chrome APIs
global.chrome = {
    storage: {
        local: { 
            get: (keys, cb) => cb({}), 
            set: (data, cb) => cb && cb() 
        },
        sync: { get: (keys, cb) => cb({}), set: (data, cb) => cb && cb() }
    }
};

// Load SmartDelayEngine
const EngineCode = require('fs').readFileSync(require('path').join(__dirname, '../src/core/humanization/SmartDelayEngine.js'), 'utf8');
eval(EngineCode);

class SmartDelayEngineTest {
    constructor() {
        this.delayEngine = new PersonaSyncSmartDelayEngine();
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

    assertApproximatelyEqual(actual, expected, tolerance, message) {
        this.assert(Math.abs(actual - expected) <= tolerance, 
            `${message} - Expected: ${expected}±${tolerance}, Got: ${actual}`);
    }

    // Test 1: Engine initialization
    async testEngineInitialization() {
        console.log('\n⚙️ Testing Engine Initialization...');

        await this.delayEngine.initialize();

        this.assert(this.delayEngine.isInitialized, 'Engine should be initialized');
        this.assert(this.delayEngine.learningEnabled, 'Learning should be enabled by default');
        this.assertEqual(this.delayEngine.minSamplesForLearning, 5, 'Should require 5 samples for learning');
        this.assert(this.delayEngine.globalPatterns, 'Should have global patterns');
        this.assert(this.delayEngine.timePatterns, 'Should have time patterns');
        this.assert(this.delayEngine.platformPatterns, 'Should have platform patterns');

        return true;
    }

    // Test 2: Recording responses
    async testRecordingResponses() {
        console.log('\n📊 Testing Response Recording...');

        await this.delayEngine.initialize();

        const contactId = 'test-contact-1';
        const platform = 'whatsapp';
        const incomingTimestamp = Date.now() - 5000; // 5 seconds ago
        const outgoingTimestamp = Date.now();

        // Record a response
        await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);

        // Check that data was recorded
        const stats = this.delayEngine.getContactStats(contactId);
        this.assert(stats !== null, 'Should have stats for contact');
        this.assertEqual(stats.sampleCount, 1, 'Should have 1 sample recorded');
        this.assert(stats.patterns, 'Should have patterns calculated');
        this.assert(stats.lastUpdated, 'Should have last updated timestamp');

        return true;
    }

    // Test 3: Delay calculation for new contacts
    async testDelayCalculationNewContact() {
        console.log('\n🕐 Testing Delay Calculation for New Contacts...');

        await this.delayEngine.initialize();

        const contactId = 'new-contact';
        const platform = 'whatsapp';
        const context = {
            messageLength: 50,
            urgency: 'medium',
            userActive: true,
            userIdle: false,
            isFirstMessage: false,
            isQuickReply: false
        };

        const delay = await this.delayEngine.calculateDelay(contactId, platform, context);

        // Should use global patterns for new contacts
        this.assert(delay > 0, 'Should calculate positive delay');
        this.assert(delay < 30000, 'Should be less than 30 seconds');
        this.assert(delay > 1000, 'Should be more than 1 second');

        // Check that delay is reasonable (around global average)
        this.assertApproximatelyEqual(delay, this.delayEngine.globalPatterns.averageDelay, 10000, 
            'Should be close to global average');

        return true;
    }

    // Test 4: Delay calculation with learning
    async testDelayCalculationWithLearning() {
        console.log('\n🧠 Testing Delay Calculation with Learning...');

        await this.delayEngine.initialize();

        const contactId = 'learning-contact';
        const platform = 'whatsapp';

        // Record several responses to establish a pattern
        const baseDelay = 3000; // 3 seconds
        for (let i = 0; i < 10; i++) {
            const incomingTimestamp = Date.now() - baseDelay - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        // Calculate delay for this contact
        const context = {
            messageLength: 50,
            urgency: 'medium',
            userActive: true,
            userIdle: false,
            isFirstMessage: false,
            isQuickReply: false
        };

        const delay = await this.delayEngine.calculateDelay(contactId, platform, context);

        // Should be close to learned pattern
        this.assert(delay > 0, 'Should calculate positive delay');
        this.assertApproximatelyEqual(delay, baseDelay, 2000, 
            'Should be close to learned pattern (3s ± 2s)');

        return true;
    }

    // Test 5: Time-based patterns
    async testTimeBasedPatterns() {
        console.log('\n🕰️ Testing Time-Based Patterns...');

        await this.delayEngine.initialize();

        const contactId = 'time-pattern-contact';
        const platform = 'whatsapp';

        // Record responses at different times of day
        const now = Date.now();
        const dayInMs = 24 * 60 * 60 * 1000;

        // Morning responses (8am)
        const morningTime = new Date(now);
        morningTime.setHours(8, 0, 0, 0);
        for (let i = 0; i < 5; i++) {
            const incomingTimestamp = morningTime.getTime() + (i * dayInMs) - 8000;
            const outgoingTimestamp = morningTime.getTime() + (i * dayInMs);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        // Test morning delay calculation
        const morningContext = { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false };
        const morningDelay = await this.delayEngine.calculateDelay(contactId, platform, morningContext);

        // Should reflect morning pattern (slower)
        this.assert(morningDelay > 5000, 'Morning delay should be slower than 5s');

        return true;
    }

    // Test 6: Platform-specific patterns
    async testPlatformSpecificPatterns() {
        console.log('\n📱 Testing Platform-Specific Patterns...');

        await this.delayEngine.initialize();

        const contactId = 'platform-contact';
        const platforms = ['whatsapp', 'discord', 'google_chat', 'instagram'];

        // Record different response times for each platform
        const platformDelays = {
            whatsapp: 4000,
            discord: 3000,
            google_chat: 5000,
            instagram: 3500
        };

        for (const platform of platforms) {
            const delay = platformDelays[platform];
            for (let i = 0; i < 5; i++) {
                const incomingTimestamp = Date.now() - delay - (i * 1000);
                const outgoingTimestamp = Date.now() - (i * 1000);
                await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
            }
        }

        // Test each platform
        const context = { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false };

        for (const platform of platforms) {
            const calculatedDelay = await this.delayEngine.calculateDelay(contactId, platform, context);
            this.assertApproximatelyEqual(calculatedDelay, platformDelays[platform], 3000,
                `${platform} delay should reflect platform pattern`);
        }

        return true;
    }

    // Test 7: Context-based adjustments
    async testContextAdjustments() {
        console.log('\n🎯 Testing Context-Based Adjustments...');

        await this.delayEngine.initialize();

        const contactId = 'context-contact';
        const platform = 'whatsapp';

        // Establish baseline pattern
        for (let i = 0; i < 5; i++) {
            const incomingTimestamp = Date.now() - 4000 - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        // Test different contexts
        const contexts = [
            {
                name: 'Urgent message',
                context: { messageLength: 50, urgency: 'high', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false },
                expectedMultiplier: 0.5
            },
            {
                name: 'Long message',
                context: { messageLength: 200, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false },
                expectedMultiplier: 1.2
            },
            {
                name: 'First message',
                context: { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: true, isQuickReply: false },
                expectedMultiplier: 1.5
            },
            {
                name: 'Quick reply',
                context: { messageLength: 20, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: true },
                expectedMultiplier: 0.6
            }
        ];

        const baseContext = { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false };
        const baseDelay = await this.delayEngine.calculateDelay(contactId, platform, baseContext);

        for (const testCase of contexts) {
            const adjustedDelay = await this.delayEngine.calculateDelay(contactId, platform, testCase.context);
            const actualMultiplier = adjustedDelay / baseDelay;
            
            this.assertApproximatelyEqual(actualMultiplier, testCase.expectedMultiplier, 0.3,
                `${testCase.name} should apply correct multiplier`);
        }

        return true;
    }

    // Test 8: Variability and randomness
    async testVariabilityAndRandomness() {
        console.log('\n🎲 Testing Variability and Randomness...');

        await this.delayEngine.initialize();

        const contactId = 'variability-contact';
        const platform = 'whatsapp';

        // Establish consistent pattern
        for (let i = 0; i < 10; i++) {
            const incomingTimestamp = Date.now() - 5000 - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        // Calculate multiple delays to test variability
        const context = { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false };
        const delays = [];

        for (let i = 0; i < 10; i++) {
            const delay = await this.delayEngine.calculateDelay(contactId, platform, context);
            delays.push(delay);
        }

        // Check that delays vary (not all the same)
        const uniqueDelays = new Set(delays);
        this.assert(uniqueDelays.size > 1, 'Delays should vary between calculations');

        // Check that delays are reasonable (within expected range)
        const avgDelay = delays.reduce((sum, d) => sum + d, 0) / delays.length;
        this.assertApproximatelyEqual(avgDelay, 5000, 3000, 'Average delay should be close to pattern');

        // Check variance
        const variance = this.calculateVariance(delays, avgDelay);
        this.assert(variance > 0, 'Should have positive variance');

        return true;
    }

    // Test 9: Data persistence
    async testDataPersistence() {
        console.log('\n💾 Testing Data Persistence...');

        await this.delayEngine.initialize();

        const contactId = 'persistence-contact';
        const platform = 'whatsapp';

        // Record some data
        for (let i = 0; i < 5; i++) {
            const incomingTimestamp = Date.now() - 3000 - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        // Export data
        const exportedData = await this.delayEngine.exportData();
        this.assert(exportedData.responseData, 'Should export response data');
        this.assert(exportedData.globalPatterns, 'Should export global patterns');
        this.assert(exportedData.exportedAt, 'Should include export timestamp');

        // Create new instance and import data
        const newEngine = new PersonaSyncSmartDelayEngine();
        await newEngine.initialize();
        await newEngine.importData(exportedData);

        // Verify data was imported
        const importedStats = newEngine.getContactStats(contactId);
        this.assert(importedStats !== null, 'Should have imported contact stats');
        this.assertEqual(importedStats.sampleCount, 5, 'Should import correct sample count');

        return true;
    }

    // Test 10: Learning adaptation
    async testLearningAdaptation() {
        console.log('\n🔄 Testing Learning Adaptation...');

        await this.delayEngine.initialize();

        const contactId = 'adaptation-contact';
        const platform = 'whatsapp';

        // Record initial pattern (fast responses)
        for (let i = 0; i < 5; i++) {
            const incomingTimestamp = Date.now() - 2000 - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        const context = { messageLength: 50, urgency: 'medium', userActive: true, userIdle: false, isFirstMessage: false, isQuickReply: false };
        const initialDelay = await this.delayEngine.calculateDelay(contactId, platform, context);

        // Record slower responses (pattern change)
        for (let i = 0; i < 10; i++) {
            const incomingTimestamp = Date.now() - 8000 - (i * 1000);
            const outgoingTimestamp = Date.now() - (i * 1000);
            await this.delayEngine.recordResponse(contactId, platform, incomingTimestamp, outgoingTimestamp);
        }

        const adaptedDelay = await this.delayEngine.calculateDelay(contactId, platform, context);

        // Should adapt to new pattern
        this.assert(adaptedDelay > initialDelay, 'Should adapt to slower response pattern');
        this.assertApproximatelyEqual(adaptedDelay, 8000, 3000, 'Should be close to new pattern');

        return true;
    }

    // Test 11: Edge cases
    async testEdgeCases() {
        console.log('\n🔍 Testing Edge Cases...');

        await this.delayEngine.initialize();

        // Test unreasonable delays (should be ignored)
        await this.delayEngine.recordResponse('edge-contact', 'whatsapp', Date.now() - 100, Date.now()); // Too fast
        await this.delayEngine.recordResponse('edge-contact', 'whatsapp', Date.now() - 600000, Date.now()); // Too slow

        const stats = this.delayEngine.getContactStats('edge-contact');
        this.assertEqual(stats?.sampleCount || 0, 0, 'Should ignore unreasonable delays');

        // Test zero/negative delays
        try {
            await this.delayEngine.recordResponse('edge-contact', 'whatsapp', Date.now(), Date.now() - 1000);
            const stats2 = this.delayEngine.getContactStats('edge-contact');
            this.assertEqual(stats2?.sampleCount || 0, 0, 'Should ignore negative delays');
        } catch (error) {
            this.assert(true, 'Should handle negative delays gracefully');
        }

        // Test empty context
        const delay = await this.delayEngine.calculateDelay('unknown-contact', 'whatsapp', {});
        this.assert(delay > 0, 'Should handle empty context');
        this.assert(delay < 30000, 'Should be reasonable delay with empty context');

        return true;
    }

    // Test 12: Statistics and monitoring
    async testStatisticsAndMonitoring() {
        console.log('\n📈 Testing Statistics and Monitoring...');

        await this.delayEngine.initialize();

        // Record data for multiple contacts
        const contacts = ['stats-contact-1', 'stats-contact-2', 'stats-contact-3'];
        for (const contactId of contacts) {
            for (let i = 0; i < 5; i++) {
                const incomingTimestamp = Date.now() - 4000 - (i * 1000);
                const outgoingTimestamp = Date.now() - (i * 1000);
                await this.delayEngine.recordResponse(contactId, 'whatsapp', incomingTimestamp, outgoingTimestamp);
            }
        }

        // Test global stats
        const globalStats = this.delayEngine.getGlobalStats();
        this.assertEqual(globalStats.totalContacts, 3, 'Should track 3 contacts');
        this.assertEqual(globalStats.totalSamples, 15, 'Should track 15 total samples');
        this.assert(globalStats.globalPatterns, 'Should have global patterns');
        this.assert(globalStats.learningEnabled, 'Should show learning enabled');

        // Test contact stats
        for (const contactId of contacts) {
            const contactStats = this.delayEngine.getContactStats(contactId);
            this.assert(contactStats !== null, `Should have stats for ${contactId}`);
            this.assertEqual(contactStats.sampleCount, 5, `Should have 5 samples for ${contactId}`);
            this.assert(contactStats.patterns, `Should have patterns for ${contactId}`);
        }

        return true;
    }

    // Helper method to calculate variance
    calculateVariance(values, mean) {
        if (values.length === 0) return 0;
        const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
        return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;
    }

    // Run all tests
    async runAll() {
        console.log('\n🧪 Running Smart Delay Engine Tests...\n');

        await this.testEngineInitialization();
        await this.testRecordingResponses();
        await this.testDelayCalculationNewContact();
        await this.testDelayCalculationWithLearning();
        await this.testTimeBasedPatterns();
        await this.testPlatformSpecificPatterns();
        await this.testContextAdjustments();
        await this.testVariabilityAndRandomness();
        await this.testDataPersistence();
        await this.testLearningAdaptation();
        await this.testEdgeCases();
        await this.testStatisticsAndMonitoring();

        console.log('\n' + '='.repeat(50));
        console.log('📊 Smart Delay Engine Test Results:');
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
    const tests = new SmartDelayEngineTest();
    tests.runAll().then(success => {
        process.exit(success ? 0 : 1);
    });
}

// Export for use in other test files
if (typeof module !== 'undefined') {
    module.exports = SmartDelayEngineTest;
}
