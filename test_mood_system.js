/**
 * Test Mood-Based Reply System
 * Validates mood detection and response mapping
 */

// Load ReplyService
const fs = require('fs');
const path = require('path');

// Mock PersonaSync components
global.personaSyncDB = {
    getMessages: async (platform, conversationId, limit) => {
        // Mock conversation history for testing different moods
        const testCases = {
            happy: [
                { message: "Hey! That's awesome! 😊", isOutgoing: true, timestamp: Date.now() - 100000 },
                { message: "Great to hear from you!", isOutgoing: false, timestamp: Date.now() - 80000 },
                { message: "This is fantastic news! 🎉", isOutgoing: true, timestamp: Date.now() - 60000 },
                { message: "How are you doing?", isOutgoing: false, timestamp: Date.now() - 40000 },
                { message: "Love this! 😂", isOutgoing: true, timestamp: Date.now() - 20000 }
            ],
            busy: [
                { message: "in meeting", isOutgoing: true, timestamp: Date.now() - 100000 },
                { message: "can't talk now", isOutgoing: true, timestamp: Date.now() - 80000 },
                { message: "busy with work", isOutgoing: true, timestamp: Date.now() - 60000 },
                { message: "call you later", isOutgoing: false, timestamp: Date.now() - 40000 },
                { message: "ok", isOutgoing: true, timestamp: Date.now() - 20000 }
            ],
            serious: [
                { message: "We need to discuss the project deadline", isOutgoing: true, timestamp: Date.now() - 100000 },
                { message: "This is urgent", isOutgoing: false, timestamp: Date.now() - 80000 },
                { message: "Let's schedule a meeting", isOutgoing: true, timestamp: Date.now() - 60000 },
                { message: "Professional approach required", isOutgoing: false, timestamp: Date.now() - 40000 },
                { message: "Important documentation needed", isOutgoing: true, timestamp: Date.now() - 20000 }
            ],
            neutral: [
                { message: "ok", isOutgoing: true, timestamp: Date.now() - 100000 },
                { message: "thanks", isOutgoing: false, timestamp: Date.now() - 80000 },
                { message: "got it", isOutgoing: true, timestamp: Date.now() - 60000 },
                { message: "sure", isOutgoing: false, timestamp: Date.now() - 40000 },
                { message: "alright", isOutgoing: true, timestamp: Date.now() - 20000 }
            ]
        };
        
        return testCases.happy; // Default to happy case
    }
};

global.ConversationHelpers = {
    dedupeMessages: (messages) => messages,
    analyzeEmotion: (text) => ({ emotion: 'neutral', score: 0, scores: { joy: 0, sadness: 0, anger: 0, fear: 0, surprise: 0, neutral: 1 } }),
    aggregateEmotion: (messages) => ({ dominant: 'neutral', scores: { joy: 0, sadness: 0, anger: 0, fear: 0, surprise: 0, neutral: 1 } })
};

// Load ReplyService
const replyServiceCode = fs.readFileSync(path.join(__dirname, 'src/core/ai/ReplyService.js'), 'utf8');
eval(replyServiceCode);

class MoodSystemTests {
    constructor() {
        this.replyService = new ReplyService();
        this.testResults = [];
    }

    async runAllTests() {
        console.log('🎭 Starting Mood-Based Reply System Tests...\n');

        await this.testMoodDetection();
        await this.testMoodInstructionMapping();
        await this.testPromptGeneration();
        await this.testEndToEndFlow();

        this.printResults();
    }

    async testMoodDetection() {
        console.log('📊 Testing Mood Detection...');
        
        const testCases = [
            {
                name: 'Happy Mood Detection',
                messages: [
                    { message: "That's great! 😊", isOutgoing: true, timestamp: Date.now() - 100000 },
                    { message: "Awesome news! 🎉", isOutgoing: false, timestamp: Date.now() - 50000 },
                    { message: "Love this! 😂", isOutgoing: true, timestamp: Date.now() - 10000 }
                ],
                expectedMood: 'happy',
                expectedSignals: ['positive_emoji_or_word', 'quick_responses']
            },
            {
                name: 'Busy Mood Detection',
                messages: [
                    { message: "in meeting", isOutgoing: true, timestamp: Date.now() - 100000 },
                    { message: "can't talk now", isOutgoing: true, timestamp: Date.now() - 50000 },
                    { message: "call you later", isOutgoing: false, timestamp: Date.now() - 10000 }
                ],
                expectedMood: 'busy',
                expectedSignals: ['busy_indicator', 'short_messages', 'slow_responses']
            },
            {
                name: 'Serious Mood Detection',
                messages: [
                    { message: "We need to discuss the project deadline", isOutgoing: true, timestamp: Date.now() - 100000 },
                    { message: "This is urgent", isOutgoing: false, timestamp: Date.now() - 50000 },
                    { message: "Professional approach required", isOutgoing: true, timestamp: Date.now() - 10000 }
                ],
                expectedMood: 'serious',
                expectedSignals: ['serious_tone', 'long_messages']
            }
        ];

        for (const testCase of testCases) {
            try {
                const tone = { dominant: 'neutral' }; // Mock tone
                const result = this.replyService.detectMood(testCase.messages, tone);
                
                const moodMatch = result.mood === testCase.expectedMood;
                const confidenceOk = result.confidence >= 0.6;
                const hasExpectedSignals = testCase.expectedSignals.every(signal => result.signals.includes(signal));
                
                this.testResults.push({
                    test: testCase.name,
                    status: moodMatch && confidenceOk && hasExpectedSignals ? 'PASS' : 'FAIL',
                    details: {
                        detectedMood: result.mood,
                        expectedMood: testCase.expectedMood,
                        confidence: result.confidence,
                        signals: result.signals,
                        expectedSignals: testCase.expectedSignals
                    }
                });
                
                console.log(`${moodMatch ? '✅' : '❌'} ${testCase.name}: ${result.mood} (${Math.round(result.confidence * 100)}%)`);
            } catch (error) {
                console.error(`❌ ${testCase.name}: Error - ${error.message}`);
                this.testResults.push({
                    test: testCase.name,
                    status: 'ERROR',
                    details: { error: error.message }
                });
            }
        }
    }

    async testMoodInstructionMapping() {
        console.log('\n🎯 Testing Mood Instruction Mapping...');
        
        const moods = ['happy', 'busy', 'serious', 'neutral'];
        
        for (const mood of moods) {
            try {
                const instructions = this.replyService.getMoodBasedInstructions(mood);
                
                const hasRequiredFields = instructions && 
                    instructions.emojiPolicy && 
                    instructions.tone && 
                    instructions.length && 
                    instructions.style;
                
                this.testResults.push({
                    test: `Mood Instructions - ${mood}`,
                    status: hasRequiredFields ? 'PASS' : 'FAIL',
                    details: {
                        mood,
                        instructions,
                        hasRequiredFields
                    }
                });
                
                console.log(`${hasRequiredFields ? '✅' : '❌'} Mood Instructions - ${mood}: ${hasRequiredFields ? 'Complete' : 'Incomplete'}`);
            } catch (error) {
                console.error(`❌ Mood Instructions - ${mood}: Error - ${error.message}`);
                this.testResults.push({
                    test: `Mood Instructions - ${mood}`,
                    status: 'ERROR',
                    details: { error: error.message }
                });
            }
        }
    }

    async testPromptGeneration() {
        console.log('\n📝 Testing Prompt Generation...');
        
        const testCases = [
            {
                name: 'Happy Mood Prompt',
                params: {
                    mood: 'happy',
                    moodConfidence: 0.8,
                    moodInstructions: {
                        emojiPolicy: "Use more emojis and positive expressions.",
                        tone: "Be enthusiastic, warm, and engaging.",
                        length: "Can be slightly longer (up to 50 words).",
                        style: "Use positive language and friendly expressions."
                    },
                    inputMessage: "How are you?",
                    context: "Responding to Friend"
                },
                expectedKeywords: ['enthusiastic', 'warm', 'engaging', 'positive', 'emojis']
            },
            {
                name: 'Busy Mood Prompt',
                params: {
                    mood: 'busy',
                    moodConfidence: 0.7,
                    moodInstructions: {
                        emojiPolicy: "Use minimal or no emojis.",
                        tone: "Be direct and concise.",
                        length: "Keep replies short (under 20 words).",
                        style: "Use efficient, no-fluff communication."
                    },
                    inputMessage: "Can we talk?",
                    context: "Responding to Colleague"
                },
                expectedKeywords: ['direct', 'concise', 'short', 'efficient', 'minimal']
            },
            {
                name: 'Serious Mood Prompt',
                params: {
                    mood: 'serious',
                    moodConfidence: 0.9,
                    moodInstructions: {
                        emojiPolicy: "Use formal or no emojis.",
                        tone: "Be formal, respectful, and thoughtful.",
                        length: "Be concise but thorough (30-40 words).",
                        style: "Use professional language and complete sentences."
                    },
                    inputMessage: "Project status?",
                    context: "Responding to Manager"
                },
                expectedKeywords: ['formal', 'respectful', 'thoughtful', 'professional', 'thorough']
            }
        ];

        for (const testCase of testCases) {
            try {
                const prompt = this.replyService.buildPrompt(testCase.params);
                
                const hasAllKeywords = testCase.expectedKeywords.every(keyword => 
                    prompt.toLowerCase().includes(keyword.toLowerCase())
                );
                
                const hasMoodSection = prompt.includes('MOOD-AWARE RESPONSE');
                const hasConfidence = prompt.includes(`${Math.round(testCase.params.moodConfidence * 100)}%`);
                
                this.testResults.push({
                    test: testCase.name,
                    status: hasAllKeywords && hasMoodSection && hasConfidence ? 'PASS' : 'FAIL',
                    details: {
                        hasAllKeywords,
                        hasMoodSection,
                        hasConfidence,
                        promptLength: prompt.length
                    }
                });
                
                console.log(`${hasAllKeywords && hasMoodSection && hasConfidence ? '✅' : '❌'} ${testCase.name}: ${hasAllKeywords ? 'Complete' : 'Missing keywords'}`);
            } catch (error) {
                console.error(`❌ ${testCase.name}: Error - ${error.message}`);
                this.testResults.push({
                    test: testCase.name,
                    status: 'ERROR',
                    details: { error: error.message }
                });
            }
        }
    }

    async testEndToEndFlow() {
        console.log('\n🔄 Testing End-to-End Flow...');
        
        try {
            // Test the complete flow with mood detection
            const mockData = {
                platform: 'whatsapp',
                conversationId: 'test-chat',
                incomingMessage: 'How are you doing?',
                sender: 'TestFriend'
            };
            
            // This would normally call generateReply, but we'll test the components
            const contextData = await this.replyService.getContextData('whatsapp', 'test-chat');
            const moodAnalysis = this.replyService.detectMood(contextData.messages, contextData.tone);
            const moodInstructions = this.replyService.getMoodBasedInstructions(moodAnalysis.mood);
            
            const flowComplete = contextData && moodAnalysis && moodInstructions;
            
            this.testResults.push({
                test: 'End-to-End Flow',
                status: flowComplete ? 'PASS' : 'FAIL',
                details: {
                    hasContextData: !!contextData,
                    hasMoodAnalysis: !!moodAnalysis,
                    hasMoodInstructions: !!moodInstructions,
                    detectedMood: moodAnalysis.mood
                }
            });
            
            console.log(`${flowComplete ? '✅' : '❌'} End-to-End Flow: ${flowComplete ? 'Complete' : 'Incomplete'}`);
        } catch (error) {
            console.error(`❌ End-to-End Flow: Error - ${error.message}`);
            this.testResults.push({
                test: 'End-to-End Flow',
                status: 'ERROR',
                details: { error: error.message }
            });
        }
    }

    printResults() {
        console.log('\n📊 TEST RESULTS SUMMARY');
        console.log('='.repeat(50));
        
        const passed = this.testResults.filter(r => r.status === 'PASS').length;
        const failed = this.testResults.filter(r => r.status === 'FAIL').length;
        const errors = this.testResults.filter(r => r.status === 'ERROR').length;
        const total = this.testResults.length;
        
        console.log(`Total Tests: ${total}`);
        console.log(`✅ Passed: ${passed}`);
        console.log(`❌ Failed: ${failed}`);
        console.log(`💥 Errors: ${errors}`);
        console.log(`Success Rate: ${Math.round((passed / total) * 100)}%`);
        
        if (failed > 0 || errors > 0) {
            console.log('\n🔍 FAILED TESTS:');
            this.testResults
                .filter(r => r.status === 'FAIL' || r.status === 'ERROR')
                .forEach(test => {
                    console.log(`\n❌ ${test.test}`);
                    if (test.details.error) {
                        console.log(`   Error: ${test.details.error}`);
                    } else {
                        Object.entries(test.details).forEach(([key, value]) => {
                            console.log(`   ${key}: ${JSON.stringify(value)}`);
                        });
                    }
                });
        }
        
        console.log('\n' + '='.repeat(50));
        
        if (passed === total) {
            console.log('🎉 ALL TESTS PASSED! Mood-based reply system is working correctly.');
        } else {
            console.log('⚠️  Some tests failed. Review the implementation.');
        }
    }
}

// Run tests
async function runMoodTests() {
    const tests = new MoodSystemTests();
    await tests.runAllTests();
}

// Export for running
if (require.main === module) {
    runMoodTests();
}

module.exports = { MoodSystemTests, runMoodTests };
