/**
 * Typing Simulator
 */
(function () {
    'use strict';

    // Robust global scope detection for both window and service worker contexts
    const getGlobalScope = () => {
        if (typeof self !== 'undefined') return self;
        if (typeof window !== 'undefined') return window;
        if (typeof globalThis !== 'undefined') return globalThis;
        return {};
    };

    const globalScope = getGlobalScope();

    const TypingSimulator = {
        defaults: {
            wpm: 60,
            mistakeRate: 0.05,
            correctionSpeed: 1.5,
            punctuationPause: 300,
            initialDelay: 1000,
            thinkingPauseRate: 0.02
        },

        async getSimulationOptionsFromProfile(profile) {
            const opts = {};
            const uiPrefs = await new Promise(resolve => {
                chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {}));
            });
            const speedFactor = (uiPrefs.responseSpeed || 50) / 100;

            if (profile && profile.timing) {
                opts.wpm = profile.timing.estimatedWPM || 60;
                if (profile.timing.avgResponseTimeMs) {
                    const baseDelay = profile.timing.avgResponseTimeMs * 0.4;
                    opts.initialDelay = Math.min(5000, baseDelay * (1.5 - speedFactor));
                }
            }

            if (!opts.initialDelay) opts.initialDelay = 2000 * (1.5 - speedFactor);
            if (profile && profile.linguisticFeatures && profile.linguisticFeatures.formalityScore) {
                opts.mistakeRate = profile.linguisticFeatures.formalityScore > 0.8 ? 0.01 : 0.05;
            }
            return opts;
        },

        async type(element, text, options = {}) {
            const config = { ...this.defaults, ...options };
            if (config.instant) {
                if (globalScope.PersonaSyncDOMSimulator) {
                    globalScope.PersonaSyncDOMSimulator.insertText(element, text);
                } else {
                    if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') element.value = text;
                    else element.textContent = text;
                    element.dispatchEvent(new Event('input', { bubbles: true }));
                }
                return;
            }
            const sessionWpm = config.wpm * (0.9 + Math.random() * 0.2);
            const msPerChar = 60000 / (sessionWpm * 5);
            const isInput = element.tagName === 'INPUT' || element.tagName === 'TEXTAREA';

            if (!isInput && !element.isContentEditable) return;

            if (config.initialDelay > 0 && !options.instant) {
                const variance = config.initialDelay * 0.3;
                await this.wait(Math.max(200, config.initialDelay + (Math.random() * variance * 2 - variance)));
            }

            let buffer = '';
            for (let i = 0; i < text.length; i++) {
                const char = text[i];

                // Random Distraction Delay (Human getting sidetracked)
                if (Math.random() < 0.01) { // 1% chance per char
                    console.log('PersonaSync AI: [Typing] Simulating human distraction...');
                    await this.wait(1500 + Math.random() * 3000);
                }

                // Enhanced Mistake: Type wrong character and backspace
                if (Math.random() < config.mistakeRate && i > 0 && /[a-zA-Z]/.test(char)) {
                    const typo = this.getNearbyKey(char);
                    buffer += typo;
                    this.updateElement(element, buffer, typo);

                    // Pause on the mistake
                    await this.wait(msPerChar * (1 + Math.random()));

                    // Backspace simulation
                    buffer = buffer.slice(0, -1);
                    this.updateElement(element, buffer, 'Backspace');

                    // Short pause before retrying
                    await this.wait(msPerChar * 0.5);
                }

                if (i > 5 && char === ' ' && Math.random() < config.thinkingPauseRate) {
                    // Thinking pause
                    await this.wait(Math.random() * 1000 + 400);
                }

                buffer += char;
                this.updateElement(element, buffer, char);

                // Non-uniform delay between chars
                let delay = msPerChar + (Math.random() - 0.5) * (msPerChar * 0.8);
                if (/[!?.((,:;]/.test(char)) delay += (config.punctuationPause * (0.8 + Math.random() * 0.4));
                if (char === '\n') delay += config.punctuationPause * 4;

                await this.wait(Math.max(15, delay));
            }
        },

        updateElement(element, text, char) {
            if (globalScope.PersonaSyncDOMSimulator) {
                if (char === 'Backspace') {
                    globalScope.PersonaSyncDOMSimulator.deleteCharacter(element);
                } else if (char) {
                    globalScope.PersonaSyncDOMSimulator.typeCharacter(element, char);
                } else {
                    // Fallback for bulk insertions
                    globalScope.PersonaSyncDOMSimulator.insertText(element, text);
                }
            } else {
                if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') element.value = text;
                else element.textContent = text;
                element.dispatchEvent(new Event('input', { bubbles: true }));
            }
        },

        wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); },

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

    // Export the simulator
    if (globalScope) {
        globalScope.PersonaSyncTypingSimulator = TypingSimulator;
    }
})();
