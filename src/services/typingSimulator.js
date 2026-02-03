export const TypingSimulator = {
    defaults: {
        wpm: 60,                // Words Per Minute (Standard avg)
        mistakeRate: 0.05,      // 5% chance of making a typo
        correctionSpeed: 1.5,   // Backspacing is faster than typing
        punctuationPause: 300,  // Pause after . ! ?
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
        // 5 chars per word average
        // CPM = WPM * 5
        // ms per char = 60000 / CPM
        const msPerChar = 60000 / (config.wpm * 5);

        const isInput = element.tagName === 'INPUT' || element.tagName === 'TEXTAREA';
        let currentContent = isInput ? element.value : element.textContent;
        // If we are "replying", usually we start fresh or append? 
        // For the popup test, we'll clear and type. 
        // For real use, usually we type into an empty box.
        // Let's assume we start from what's passed, or clear if handled by caller.
        // We will just manage the 'text' string relative to the element.
        // Actually, easiest is to track local buffer and set element content.

        // We'll clear the element for the simulation to be clean if it's the test output
        if (!isInput) element.innerHTML = '';
        let buffer = '';

        for (let i = 0; i < text.length; i++) {
            const char = text[i];

            // 1. Chance of Mistake
            if (Math.random() < config.mistakeRate && i > 0 && /[a-zA-Z]/.test(char)) {
                const typo = this.getNearbyKey(char);
                buffer += typo;
                this.updateElement(element, buffer, isInput);

                // Realization pause
                await this.wait(msPerChar * 2 + Math.random() * 100);

                // Backspace
                buffer = buffer.slice(0, -1);
                this.updateElement(element, buffer, isInput);
                await this.wait(msPerChar / config.correctionSpeed);
            }

            // 2. Type correct character
            buffer += char;
            this.updateElement(element, buffer, isInput);

            // 3. Human Latency
            let delay = msPerChar;

            // Variance (Gaussian-ish)
            delay += (Math.random() - 0.5) * (msPerChar * 0.5);

            // Punctuation pauses
            if (/[!?.((,:;]/.test(char)) delay += config.punctuationPause;

            // Newline pauses (paragraph thinking)
            if (char === '\n') delay += config.punctuationPause * 2;

            await this.wait(Math.max(20, delay)); // Minimum 20ms constraint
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
