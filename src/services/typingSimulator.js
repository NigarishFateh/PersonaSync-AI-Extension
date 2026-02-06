export const TypingSimulator = {
    defaults: {
        wpm: 60,                // Words Per Minute (Standard avg)
        mistakeRate: 0.05,      // 5% chance of making a typo
        correctionSpeed: 1.5,   // Backspacing is faster than typing
        punctuationPause: 300,  // Pause after . ! ?
        initialDelay: 1000,     // Time before starting to type (thinking time)
        thinkingPauseRate: 0.02 // Chance to pause mid-sentence (searching for words)
    },

    /**
     * Generate typing configuration based on a personality profile
     * @param {Object} profile - The personality profile from storage
     * @returns {Object} Config object for type()
     */
    async getSimulationOptionsFromProfile(profile) {
        if (!profile) return {};

        const opts = {};

        // Adjust based on UI Speed Preference
        const uiPrefs = await new Promise(resolve => {
            chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {}));
        });
        const speedFactor = (uiPrefs.responseSpeed || 50) / 100; // 0.0 to 1.0 (Higher speed = lower delay)

        // Use timing stats if available
        if (profile.timing) {
            opts.wpm = profile.timing.estimatedWPM || 60;
            // Use a portion of the average response time as the initial delay
            if (profile.timing.avgResponseTimeMs) {
                // Apply speed factor: 0.2x to 1.5x of the average timing
                const baseDelay = profile.timing.avgResponseTimeMs * 0.5;
                opts.initialDelay = Math.min(10000, baseDelay * (2 - speedFactor * 1.5));
            }
        }

        // Ensure some delay even if no profile
        if (!opts.initialDelay) {
            opts.initialDelay = 5000 * (2 - speedFactor * 1.5);
        }

        // Adjust mistakes based on formality
        if (profile.linguisticFeatures && profile.linguisticFeatures.formalityScore) {
            const formality = profile.linguisticFeatures.formalityScore;
            // Formal writers make fewer typos (or correct them before sending, which we simulate as no typos)
            opts.mistakeRate = formality > 0.8 ? 0.01 : 0.05;
        }

        return opts;
    },

    /**
     * Simulates human-like typing into a DOM element
     * @param {HTMLElement} element - The target input/textarea/div
     * @param {string} text - The text to type
     * @param {Object} options - Configuration overrides
     */
    async type(element, text, options = {}) {
        const config = { ...this.defaults, ...options };

        // Calculate base delay from WPM
        // 5 chars per word average -> CPM = WPM * 5 -> ms per char = 60000 / CPM
        // We add randomness to WPM per session to simulate energy levels
        const sessionWpm = config.wpm * (0.9 + Math.random() * 0.2);
        const msPerChar = 60000 / (sessionWpm * 5);

        const isInput = element.tagName === 'INPUT' || element.tagName === 'TEXTAREA';

        // Clear element if not input (for divs) or if we are starting fresh
        if (!isInput) element.innerHTML = '';

        // Initial "Thinking" Delay
        if (config.initialDelay > 0) {
            const variance = config.initialDelay * 0.3; // 30% variance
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
                this.updateElement(element, buffer, isInput);

                // Realization pause (longer than normal keypress)
                await this.wait(msPerChar * 2 + Math.random() * 200);

                // Backspace
                buffer = buffer.slice(0, -1);
                this.updateElement(element, buffer, isInput);
                await this.wait(msPerChar / config.correctionSpeed);
            }

            // 2. Random Thinking Pause (mid-sentence)
            if (i > 5 && char === ' ' && Math.random() < config.thinkingPauseRate) {
                await this.wait(Math.random() * 600 + 200);
            }

            // 3. Type correct character
            buffer += char;
            this.updateElement(element, buffer, isInput);

            // 4. Human Latency Calculation
            let delay = msPerChar;

            // Variance (Gaussian-ish)
            delay += (Math.random() - 0.5) * (msPerChar * 0.6);

            // Punctuation pauses
            if (/[!?.((,:;]/.test(char)) delay += config.punctuationPause;

            // Newline pauses (paragraph thinking)
            if (char === '\n') delay += config.punctuationPause * 3;

            await this.wait(Math.max(10, delay));
        }
    },

    updateElement(element, text, isInput) {
        if (isInput) {
            element.value = text;
            element.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
            // Use textContent for safety, or innerHTML if we need formatting (we generally don't for typing sim)
            // But for the popup "Response Box", preserving line breaks is nice.
            // We'll use innerText or textContent with CSS white-space: pre-wrap
            element.textContent = text;
        }
    },

    wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },

    getNearbyKey(char) {
        // QWERTY neighbor map (simplified)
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
        return char; // No neighbor mapped? Just return self (no typo) or maybe random?
    }
};
