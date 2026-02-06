/**
 * Typing Simulator
 * Simulates human-like typing with randomized speed, pauses, and corrections.
 */
(function () {
    'use strict';

    const TypingSimulator = {
        defaults: {
            wpm: 60,                // Words Per Minute (Standard avg)
            mistakeRate: 0.05,      // 5% chance of making a typo
            correctionSpeed: 1.5,   // Backspacing is faster than typing
            punctuationPause: 300,  // Pause after . ! ?
            initialDelay: 1000,     // Time before starting to type (thinking time)
            thinkingPauseRate: 0.02 // Chance to pause mid-sentence
        },

        /**
         * Generate typing configuration based on a personality profile
         */
        async getSimulationOptionsFromProfile(profile) {
            const opts = {};

            // Adjust based on UI Speed Preference
            const uiPrefs = await new Promise(resolve => {
                chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {}));
            });
            const speedFactor = (uiPrefs.responseSpeed || 50) / 100;

            if (profile && profile.timing) {
                opts.wpm = profile.timing.estimatedWPM || 60;
                if (profile.timing.avgResponseTimeMs) {
                    const baseDelay = profile.timing.avgResponseTimeMs * 0.5;
                    opts.initialDelay = Math.min(10000, baseDelay * (2 - speedFactor * 1.5));
                }
            }

            if (!opts.initialDelay) {
                opts.initialDelay = 5000 * (2 - speedFactor * 1.5);
            }

            if (profile && profile.linguisticFeatures && profile.linguisticFeatures.formalityScore) {
                const formality = profile.linguisticFeatures.formalityScore;
                opts.mistakeRate = formality > 0.8 ? 0.01 : 0.05;
            }
            return opts;
        },

        /**
         * Simulates human-like typing into a DOM element
         */
        async type(element, text, options = {}) {
            const config = { ...this.defaults, ...options };
            const sessionWpm = config.wpm * (0.9 + Math.random() * 0.2);
            const msPerChar = 60000 / (sessionWpm * 5);
            const isInput = element.tagName === 'INPUT' || element.tagName === 'TEXTAREA';

            if (!isInput && !element.isContentEditable) return;

            // Initial "Thinking" Delay
            if (config.initialDelay > 0) {
                const variance = config.initialDelay * 0.3;
                const startDelay = config.initialDelay + (Math.random() * variance * 2 - variance);
                await this.wait(Math.max(200, startDelay));
            }

            let buffer = '';
            for (let i = 0; i < text.length; i++) {
                const char = text[i];

                // 1. Chance of Mistake
                if (Math.random() < config.mistakeRate && i > 0 && /[a-zA-Z]/.test(char)) {
                    const typo = this.getNearbyKey(char);
                    buffer += typo;
                    this.updateElement(element, buffer);

                    await this.wait(msPerChar * 2 + Math.random() * 200);

                    // Backspace
                    buffer = buffer.slice(0, -1);
                    this.updateElement(element, buffer);
                    await this.wait(msPerChar / config.correctionSpeed);
                }

                // 2. Random Thinking Pause
                if (i > 5 && char === ' ' && Math.random() < config.thinkingPauseRate) {
                    await this.wait(Math.random() * 600 + 200);
                }

                // 3. Type correct character
                buffer += char;
                this.updateElement(element, buffer);

                // 4. Latency
                let delay = msPerChar;
                delay += (Math.random() - 0.5) * (msPerChar * 0.6);
                if (/[!?.((,:;]/.test(char)) delay += config.punctuationPause;
                if (char === '\n') delay += config.punctuationPause * 3;

                await this.wait(Math.max(10, delay));
            }
        },

        updateElement(element, text) {
            if (window.PersonaSyncDOMSimulator) {
                window.PersonaSyncDOMSimulator.insertText(element, text);
            } else {
                if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                    element.value = text;
                } else {
                    element.textContent = text;
                }
                element.dispatchEvent(new Event('input', { bubbles: true }));
            }
        },

        wait(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        },

        getNearbyKey(char) {
            const map = {
                'q': 'w', 'w': 'qe', 'e': 'wr', 'r': 'et', 't': 'ry', 'y': 'tu', 'u': 'yi', 'i': 'uo', 'o': 'ip', 'p': 'o',
                'a': 's', 's': 'ad', 'd': 'sf', 'f': 'dg', 'g': 'fh', 'h': 'gj', 'j': 'hk', 'k': 'jl', 'l': 'k',
                'z': 'x', 'x': 'zc', 'c': 'xv', 'v': 'cb', 'b': 'vn', 'n': 'bm', 'm': 'n'
            };
            const lower = char.toLowerCase();
            if (map[lower]) {
                const neighbors = map[lower];
                const typo = neighbors[Math.floor(Math.random() * neighbors.length)];
                return char === lower ? typo : typo.toUpperCase();
            }
            return char;
        }
    };

    window.PersonaSyncTypingSimulator = TypingSimulator;
})();
