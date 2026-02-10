/**
 * PersonaSync AI - Chat Import Integration Tests
 * Tests the full pipeline: Parse -> Language Detect -> Personality Learn -> Merge
 */

// Mock performance and other browser APIs for Node.js
if (typeof performance === 'undefined') {
    global.performance = { now: () => Date.now() };
}

// Mock chrome.storage.local
global.chrome = {
    storage: {
        local: {
            get: (keys, cb) => cb({}),
            set: (data, cb) => cb && cb()
        }
    }
};

// Load components
const WhatsAppTxtParser = require('../src/core/importers/WhatsAppTxtParser.js');
const LanguageDetector = require('../src/core/importers/LanguageDetector.js');
const PersonalityEngine = require('../src/core/personality/PersonalityEngine.js');

class ChatImportIntegrationTests {
    constructor() {
        this.parser = new WhatsAppTxtParser();
        this.detector = new LanguageDetector();
        this.engine = new PersonalityEngine();

        this.results = {
            passed: 0,
            failed: 0,
            total: 0,
            benchmarks: []
        };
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

    generateMockChat(count, language = 'mixed') {
        let chat = '';
        const user = 'Ali';
        const contact = 'Sara';

        const urduWords = ['kaise', 'theek', 'hai', 'yaar', 'kal', 'aaj', 'bilkul', 'sahi', 'ji', 'haan'];
        const englishWords = ['How', 'are', 'you', 'fine', 'thanks', 'cool', 'great', 'wow', 'yes', 'no'];

        for (let i = 0; i < count; i++) {
            const sender = i % 2 === 0 ? user : contact;
            let text = '';

            if (language === 'roman_urdu') {
                text = Array(5).fill(0).map(() => urduWords[Math.floor(Math.random() * urduWords.length)]).join(' ');
            } else if (language === 'english') {
                text = Array(5).fill(0).map(() => englishWords[Math.floor(Math.random() * englishWords.length)]).join(' ');
            } else {
                const words = [...urduWords, ...englishWords];
                text = Array(5).fill(0).map(() => words[Math.floor(Math.random() * words.length)]).join(' ');
            }

            chat += `[10/02/2026, 10:${(i % 60).toString().padStart(2, '0')}:00] ${sender}: ${text}\n`;
        }
        return chat;
    }

    async runWorkflowTest(name, chatContent, userName) {
        console.log(`\n🧪 Testing Workflow: ${name}`);
        const start = performance.now();

        // 1. Parse
        const messages = this.parser.parse(chatContent, userName);
        this.assert(messages.length > 0, `${name}: Parsing extracted messages`);

        // 2. Language Detection
        const langProfile = this.detector.analyzeLanguageProfile(messages);
        this.assert(langProfile.dominant !== 'unknown', `${name}: Language detected as ${langProfile.dominant}`);

        // 3. Personality Learning
        const profile = await this.engine.learnFromImportedMessages(
            messages,
            langProfile,
            { source: 'test_import', platform: 'whatsapp' }
        );

        this.assert(profile !== null, `${name}: Personality profile generated`);
        this.assert(profile.summary.length > 0, `${name}: Style summary exists`);
        this.assert(profile.vector.length === 7, `${name}: Personality vector (7 dimensions) generated`);

        const duration = performance.now() - start;
        console.log(` ⏱️ Duration: ${duration.toFixed(2)}ms`);
        return { duration, messages: messages.length, profile };
    }

    async runPerformanceBenchmarks() {
        console.log('\n🚀 Running Performance Benchmarks (Parse + Detect + Learn)...');

        const counts = [1000, 5000, 10000];

        for (const count of counts) {
            const chat = this.generateMockChat(count);
            const start = performance.now();

            const messages = this.parser.parse(chat, 'Ali');
            const lang = this.detector.analyzeLanguageProfile(messages);
            await this.engine.learnFromImportedMessages(messages, lang);

            const end = performance.now();
            const duration = end - start;

            this.results.benchmarks.push({ count, duration });
            console.log(` 📈 ${count} messages: ${duration.toFixed(2)}ms (${(count / (duration / 1000)).toFixed(0)} msgs/sec)`);

            this.assert(duration < (count === 10000 ? 5000 : 3000), `Performance: ${count} msgs handled within time limits`);
        }
    }

    async testScenarios() {
        // Scenario 1: Pure Roman Urdu
        const urduChat = this.generateMockChat(100, 'roman_urdu');
        const urduResult = await this.runWorkflowTest('Roman Urdu Scenario', urduChat, 'Ali');
        this.assert(urduResult.profile.language.dominant === 'roman_urdu', 'Scenario: Correctly identified Roman Urdu dominant');

        // Scenario 2: Pure English
        const engChat = this.generateMockChat(100, 'english');
        const engResult = await this.runWorkflowTest('English Scenario', engChat, 'Ali');
        this.assert(engResult.profile.language.dominant === 'english', 'Scenario: Correctly identified English dominant');

        // Scenario 3: Mixed language
        const mixedChat = this.generateMockChat(100, 'mixed');
        const mixedResult = await this.runWorkflowTest('Mixed Language Scenario', mixedChat, 'Ali');
        this.assert(['mixed', 'roman_urdu', 'english'].includes(mixedResult.profile.language.dominant), 'Scenario: Handled mixed language');

        // Scenario 4: Group Chat Metadata
        const groupChat = `[10/02/2026, 10:00:00] Ali: Hi
[10/02/2026, 10:01:00] Sara: Hello
[10/02/2026, 10:02:00] John: Hey`;
        const metadata = this.parser.extractMetadata(groupChat);
        this.assert(metadata.isGroupChat === true, 'Scenario: Group chat detected');
        this.assert(metadata.participantCount === 3, 'Scenario: Participant count correct');
    }

    run() {
        console.log('PersonaSync AI: Starting QA & Integration Suite\n');

        (async () => {
            try {
                await this.testScenarios();
                await this.runPerformanceBenchmarks();

                console.log('\n' + '='.repeat(50));
                console.log(`🏁 QA Summary:`);
                console.log(`   Total Tests: ${this.results.total}`);
                console.log(`   ✅ Passed: ${this.results.passed}`);
                console.log(`   ❌ Failed: ${this.results.failed}`);
                console.log(`   Success Rate: ${((this.results.passed / this.results.total) * 100).toFixed(1)}%`);
                console.log('='.repeat(50) + '\n');

                if (this.results.failed > 0) process.exit(1);
            } catch (error) {
                console.error('QA Suite Failed with error:', error);
                process.exit(1);
            }
        })();
    }
}

const suite = new ChatImportIntegrationTests();
suite.run();
