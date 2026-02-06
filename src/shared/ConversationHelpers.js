/**
 * Conversation Helpers
 * Deduplication and emotion analysis
 */
(function () {
    'use strict';

    const EMOTION_KEYWORDS = {
        joy: ['happy', 'joy', 'glad', 'pleased', 'delighted', 'love', 'awesome', 'great', 'yay', 'excellent', 'fantastic', 'wonderful', 'blessed', 'excited', 'ha ha', 'lol', 'lmao', 'rofl', 'hehe', ':)', ':-)', '😂', '😊', '🥳', '❤️'],
        sadness: ['sad', 'unhappy', 'depressed', 'down', 'sorrow', 'miss', 'sorry', 'disappointed', 'lonely', 'hurt', 'pain', 'tear', 'crying', 'sigh', 'ugh', ':(', ':-(', '😢', '😭', '💔'],
        anger: ['angry', 'mad', 'furious', 'irritat', 'annoy', 'hate', 'frustrated', 'outraged', 'pissed', 'stupid', 'ridiculous', 'sucks', 'wtf', 'stop', 'damn', 'hell', '😠', '😡', '🤬'],
        fear: ['scared', 'afraid', 'fear', 'worried', 'anxious', 'nervous', 'terrified', 'panic', 'shaking', 'help', 'danger', 'creepy', '😨', '😱', '😰'],
        surprise: ['wow', 'surprise', 'surprised', 'oh', 'shock', 'unbelievable', 'incredible', 'actually', 'really', 'wait', 'omg', 'holy', 'no way', '😲', '😮', '🤯'],
        neutral: []
    };

    function tokenize(text) {
        return (text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    }

    function analyzeEmotion(text) {
        const tokens = tokenize(text);
        const scores = { joy: 0, sadness: 0, anger: 0, fear: 0, surprise: 0, neutral: 0 };

        for (const t of tokens) {
            for (const [emotion, keys] of Object.entries(EMOTION_KEYWORDS)) {
                for (const k of keys) {
                    if (t.indexOf(k) === 0 || t === k) scores[emotion] += 1;
                }
            }
        }

        let dominant = 'neutral';
        let max = 0;
        for (const [e, s] of Object.entries(scores)) {
            if (s > max) {
                max = s;
                dominant = e;
            }
        }

        return { emotion: dominant, score: max, scores };
    }

    function dedupeMessages(messages) {
        const out = [];
        let lastText = null;

        for (const msg of messages) {
            const text = (msg.message || '').trim();
            if (!text) {
                out.push(msg);
                lastText = null;
                continue;
            }

            const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
            if (normalized === lastText) continue;

            const tokens = normalized.split(' ');
            if (tokens.length > 1) {
                const unique = Array.from(new Set(tokens));
                if (unique.length === 1 && tokens.length > 1) {
                    msg.message = unique[0];
                }
            }

            out.push(msg);
            lastText = normalized;
        }

        return out;
    }

    function aggregateEmotion(messages) {
        const agg = { joy: 0, sadness: 0, anger: 0, fear: 0, surprise: 0, neutral: 0 };
        for (const m of messages) {
            const a = analyzeEmotion(m.message || '');
            for (const k of Object.keys(agg)) agg[k] += a.scores[k] || 0;
        }

        let dominant = 'neutral';
        let max = 0;
        for (const [k, v] of Object.entries(agg)) {
            if (v > max) { max = v; dominant = k; }
        }

        return { dominant, scores: agg };
    }

    self.ConversationHelpers = {
        analyzeEmotion,
        dedupeMessages,
        aggregateEmotion
    };

})();
