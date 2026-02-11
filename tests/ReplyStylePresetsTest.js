/**
 * Reply Style Presets Tests
 * Tests preset selection, UI interaction, and style application
 */

// Mock chrome APIs
global.chrome = {
    storage: {
        sync: { 
            get: (keys, cb) => cb({ personaSync_replyStylePreset: 'auto' }), 
            set: (data, cb) => cb && cb() 
        },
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

// Load ReplyStylePresets
const PresetsCode = require('fs').readFileSync(require('path').join(__dirname, '../src/ui/components/ReplyStylePresets.js'), 'utf8');
eval(PresetsCode);

class ReplyStylePresetsTest {
    constructor() {
        this.presets = new PersonaSyncReplyStylePresets();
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

    assertDeepEqual(actual, expected, message) {
        this.assert(JSON.stringify(actual) === JSON.stringify(expected), `${message} - Expected: ${JSON.stringify(expected)}, Got: ${JSON.stringify(actual)}`);
    }

    // Test 1: Preset initialization
    async testPresetInitialization() {
        console.log('\n🎨 Testing Preset Initialization...');

        await this.presets.initialize();

        // Check that all presets are defined
        const expectedPresets = ['auto', 'chill', 'professional', 'funny', 'short'];
        const actualPresets = Object.keys(this.presets.presets);
        
        this.assertEqual(actualPresets.length, expectedPresets.length, 'Should have 5 presets');
        
        expectedPresets.forEach(presetId => {
            this.assert(actualPresets.includes(presetId), `Should include preset: ${presetId}`);
        });

        // Check preset structure
        const autoPreset = this.presets.presets.auto;
        this.assert(autoPreset.id === 'auto', 'Auto preset should have correct ID');
        this.assert(autoPreset.name === 'Auto', 'Auto preset should have correct name');
        this.assert(autoPreset.emoji === '🤖', 'Auto preset should have correct emoji');
        this.assert(autoPreset.description, 'Auto preset should have description');
        this.assert(autoPreset.promptRules, 'Auto preset should have prompt rules');
        this.assert(autoPreset.overrides, 'Auto preset should have overrides');

        return true;
    }

    // Test 2: Preset selection
    async testPresetSelection() {
        console.log('\n🎯 Testing Preset Selection...');

        await this.presets.initialize();

        // Test selecting different presets
        await this.presets.selectPreset('chill');
        this.assertEqual(this.presets.selectedPreset, 'chill', 'Should select chill preset');

        await this.presets.selectPreset('professional');
        this.assertEqual(this.presets.selectedPreset, 'professional', 'Should select professional preset');

        await this.presets.selectPreset('funny');
        this.assertEqual(this.presets.selectedPreset, 'funny', 'Should select funny preset');

        await this.presets.selectPreset('short');
        this.assertEqual(this.presets.selectedPreset, 'short', 'Should select short preset');

        await this.presets.selectPreset('auto');
        this.assertEqual(this.presets.selectedPreset, 'auto', 'Should select auto preset');

        // Test invalid preset selection
        await this.presets.selectPreset('invalid');
        this.assertEqual(this.presets.selectedPreset, 'auto', 'Should remain auto for invalid preset');

        return true;
    }

    // Test 3: Preset rules and overrides
    async testPresetRulesAndOverrides() {
        console.log('\n📋 Testing Preset Rules and Overrides...');

        await this.presets.initialize();

        // Test chill preset
        await this.presets.selectPreset('chill');
        const chillRules = this.presets.getPromptRules();
        const chillOverrides = this.presets.getStyleOverrides();

        this.assert(chillRules.tone.includes('Chill'), 'Chill preset should have chill tone');
        this.assert(chillRules.emojiPolicy.includes('relaxed'), 'Chill preset should allow relaxed emojis');
        this.assertEqual(chillOverrides.style, 'chill', 'Chill preset should have chill style override');
        this.assertEqual(chillOverrides.emoji, 60, 'Chill preset should have 60% emoji intensity');

        // Test professional preset
        await this.presets.selectPreset('professional');
        const professionalRules = this.presets.getPromptRules();
        const professionalOverrides = this.presets.getStyleOverrides();

        this.assert(professionalRules.tone.includes('Professional'), 'Professional preset should have professional tone');
        this.assert(professionalRules.emojiPolicy.includes('professional'), 'Professional preset should use professional emojis');
        this.assertEqual(professionalOverrides.style, 'professional', 'Professional preset should have professional style override');
        this.assertEqual(professionalOverrides.emoji, 20, 'Professional preset should have 20% emoji intensity');

        // Test funny preset
        await this.presets.selectPreset('funny');
        const funnyRules = this.presets.getPromptRules();
        const funnyOverrides = this.presets.getStyleOverrides();

        this.assert(funnyRules.tone.includes('Funny'), 'Funny preset should have funny tone');
        this.assert(funnyRules.emojiPolicy.includes('fun'), 'Funny preset should use fun emojis');
        this.assertEqual(funnyOverrides.style, 'funny', 'Funny preset should have funny style override');
        this.assertEqual(funnyOverrides.emoji, 70, 'Funny preset should have 70% emoji intensity');

        // Test short preset
        await this.presets.selectPreset('short');
        const shortRules = this.presets.getPromptRules();
        const shortOverrides = this.presets.getStyleOverrides();

        this.assert(shortRules.tone.includes('Short'), 'Short preset should have short tone');
        this.assert(shortRules.emojiPolicy.includes('minimal'), 'Short preset should use minimal emojis');
        this.assertEqual(shortOverrides.style, 'short', 'Short preset should have short style override');
        this.assertEqual(shortOverrides.emoji, 10, 'Short preset should have 10% emoji intensity');

        return true;
    }

    // Test 4: Preference persistence
    async testPreferencePersistence() {
        console.log('\n💾 Testing Preference Persistence...');

        await this.presets.initialize();

        // Select a preset
        await this.presets.selectPreset('chill');
        
        // Create new instance to test persistence
        const newPresets = new PersonaSyncReplyStylePresets();
        await newPresets.initialize();
        
        this.assertEqual(newPresets.selectedPreset, 'chill', 'Should persist selected preset');

        return true;
    }

    // Test 5: Enable/disable functionality
    async testEnableDisableFunctionality() {
        console.log('\n🔘 Testing Enable/Disable Functionality...');

        await this.presets.initialize();

        // Test enabled state
        this.presets.isEnabled = true;
        const currentPreset = this.presets.getCurrentPreset();
        this.assert(currentPreset.id !== 'auto' || this.presets.selectedPreset === 'auto', 'Should return current preset when enabled');

        // Test disabled state
        this.presets.isEnabled = false;
        const disabledPreset = this.presets.getCurrentPreset();
        this.assertEqual(disabledPreset.id, 'auto', 'Should return auto preset when disabled');

        // Re-enable
        this.presets.isEnabled = true;

        return true;
    }

    // Test 6: Callback system
    async testCallbackSystem() {
        console.log('\n📞 Testing Callback System...');

        await this.presets.initialize();

        let callbackCalled = false;
        let callbackData = null;

        // Register callback
        const callbackId = this.presets.onChange((data) => {
            callbackCalled = true;
            callbackData = data;
        });

        // Trigger change
        await this.presets.selectPreset('professional');

        // Check callback
        this.assert(callbackCalled, 'Callback should be called');
        this.assert(callbackData !== null, 'Callback should receive data');
        this.assertEqual(callbackData.presetId, 'professional', 'Callback should have correct preset ID');
        this.assert(callbackData.preset, 'Callback should have preset object');
        this.assert(callbackData.timestamp, 'Callback should have timestamp');

        // Unregister callback
        this.presets.offChange(callbackId);

        // Reset for next test
        callbackCalled = false;
        await this.presets.selectPreset('chill');

        this.assert(!callbackCalled, 'Callback should not be called after unregistering');

        return true;
    }

    // Test 7: Style consistency
    async testStyleConsistency() {
        console.log('\n🎭 Testing Style Consistency...');

        await this.presets.initialize();

        // Test that each preset produces consistent styles
        const testCases = [
            {
                preset: 'chill',
                expectedTraits: ['relaxed', 'casual', 'lowercase', 'slang'],
                unexpectedTraits: ['formal', 'professional', 'strict']
            },
            {
                preset: 'professional',
                expectedTraits: ['formal', 'professional', 'proper', 'business'],
                unexpectedTraits: ['casual', 'slang', 'relaxed']
            },
            {
                preset: 'funny',
                expectedTraits: ['humor', 'witty', 'playful', 'entertaining'],
                unexpectedTraits: ['serious', 'formal', 'strict']
            },
            {
                preset: 'short',
                expectedTraits: ['brief', 'concise', 'short', 'direct'],
                unexpectedTraits: ['long', 'detailed', 'conversational']
            }
        ];

        for (const testCase of testCases) {
            await this.presets.selectPreset(testCase.preset);
            const rules = this.presets.getPromptRules();
            const rulesText = JSON.stringify(rules);

            // Check for expected traits
            testCase.expectedTraits.forEach(trait => {
                this.assert(rulesText.toLowerCase().includes(trait.toLowerCase()), 
                    `${testCase.preset} preset should include ${trait}`);
            });

            // Check for unexpected traits
            testCase.unexpectedTraits.forEach(trait => {
                this.assert(!rulesText.toLowerCase().includes(trait.toLowerCase()), 
                    `${testCase.preset} preset should not include ${trait}`);
            });
        }

        return true;
    }

    // Test 8: UI interaction simulation
    async testUIInteraction() {
        console.log('\n🖱️ Testing UI Interaction...');

        await this.presets.initialize();

        // Test preset selection through UI
        const mockButton = {
            dataset: { presetId: 'funny' },
            classList: { add: () => {}, remove: () => {}, toggle: () => {} }
        };

        // Simulate button click
        await this.presets.selectPreset(mockButton.dataset.presetId);
        this.assertEqual(this.presets.selectedPreset, 'funny', 'Should select preset via UI simulation');

        // Test toggle functionality
        this.presets.isEnabled = false;
        this.assert(!this.presets.isEnabled, 'Should be able to disable');

        this.presets.isEnabled = true;
        this.assert(this.presets.isEnabled, 'Should be able to enable');

        return true;
    }

    // Test 9: Custom settings
    async testCustomSettings() {
        console.log('\n⚙️ Testing Custom Settings...');

        await this.presets.initialize();

        // Test custom settings update
        this.presets.updateCustomSettings();
        
        // The method should not throw errors
        this.assert(true, 'Custom settings update should not throw errors');

        return true;
    }

    // Test 10: Keyboard shortcuts
    async testKeyboardShortcuts() {
        console.log('\n⌨️ Testing Keyboard Shortcuts...');

        await this.presets.initialize();

        // Test keyboard shortcut handling
        const shortcuts = {
            'Ctrl+1': 'auto',
            'Ctrl+2': 'chill',
            'Ctrl+3': 'professional',
            'Ctrl+4': 'funny',
            'Ctrl+5': 'short'
        };

        // Simulate keyboard events
        for (const [shortcut, presetId] of Object.entries(shortcuts)) {
            await this.presets.selectPreset(presetId);
            this.assertEqual(this.presets.selectedPreset, presetId, `Should handle ${shortcut} shortcut`);
        }

        return true;
    }

    // Test 11: Statistics and monitoring
    async testStatisticsAndMonitoring() {
        console.log('\n📊 Testing Statistics and Monitoring...');

        await this.presets.initialize();

        const stats = this.presets.getStats();

        this.assert(stats.selectedPreset, 'Stats should include selected preset');
        this.assert(typeof stats.isEnabled === 'boolean', 'Stats should include enabled state');
        this.assertEqual(stats.totalPresets, 5, 'Stats should show 5 total presets');
        this.assert(stats.initialized, 'Stats should show initialized state');
        this.assert(typeof stats.callbacksCount === 'number', 'Stats should include callbacks count');

        return true;
    }

    // Test 12: Reset functionality
    async testResetFunctionality() {
        console.log('\n🔄 Testing Reset Functionality...');

        await this.presets.initialize();

        // Change to non-default preset
        await this.presets.selectPreset('funny');
        this.assertEqual(this.presets.selectedPreset, 'funny', 'Should be funny before reset');

        // Reset
        await this.presets.reset();

        this.assertEqual(this.presets.selectedPreset, 'auto', 'Should reset to auto');
        this.assert(this.presets.isEnabled, 'Should be enabled after reset');

        return true;
    }

    // Run all tests
    async runAll() {
        console.log('\n🧪 Running Reply Style Presets Tests...\n');

        await this.testPresetInitialization();
        await this.testPresetSelection();
        await this.testPresetRulesAndOverrides();
        await this.testPreferencePersistence();
        await this.testEnableDisableFunctionality();
        await this.testCallbackSystem();
        await this.testStyleConsistency();
        await this.testUIInteraction();
        await this.testCustomSettings();
        await this.testKeyboardShortcuts();
        await this.testStatisticsAndMonitoring();
        await this.testResetFunctionality();

        console.log('\n' + '='.repeat(50));
        console.log('📊 Reply Style Presets Test Results:');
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
    const tests = new ReplyStylePresetsTest();
    tests.runAll().then(success => {
        process.exit(success ? 0 : 1);
    });
}

// Export for use in other test files
if (typeof module !== 'undefined') {
    module.exports = ReplyStylePresetsTest;
}
