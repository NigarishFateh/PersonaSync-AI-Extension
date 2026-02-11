/**
 * Reply Style Presets Component
 * Provides UI for selecting reply style presets with persistent preferences
 */

class ReplyStylePresets {
    constructor() {
        this.presets = this.initializePresets();
        this.selectedPreset = 'auto';
        this.storageKey = 'personaSync_replyStylePreset';
        this.isEnabled = true;
        this.callbacks = new Map();
        this.initialized = false;
    }

    /**
     * Initialize preset definitions
     */
    initializePresets() {
        return {
            auto: {
                id: 'auto',
                name: 'Auto',
                emoji: '🤖',
                description: 'Automatically adapt based on context and mood',
                promptRules: {
                    tone: 'Match the conversation tone naturally',
                    emojiPolicy: 'Use emojis occasionally and appropriately',
                    lengthHint: 'Keep reply balanced and conversational',
                    styleHint: 'Follow user\'s personal writing style'
                },
                overrides: {
                    style: 'auto',
                    emoji: 50
                }
            },
            chill: {
                id: 'chill',
                name: 'Chill',
                emoji: '😌',
                description: 'Relaxed and laid-back conversations',
                promptRules: {
                    tone: 'Keep it very Chill & Relaxed. Use lowercase where natural and casual slang.',
                    emojiPolicy: 'Use relaxed emojis like 😌, 🌴, 🎵',
                    lengthHint: 'Be conversational and easy-going',
                    styleHint: 'Use casual language, abbreviations, and informal tone'
                },
                overrides: {
                    style: 'chill',
                    emoji: 60
                }
            },
            professional: {
                id: 'professional',
                name: 'Professional',
                emoji: '💼',
                description: 'Formal and respectful business communication',
                promptRules: {
                    tone: 'Maintain a Polished & Professional tone. Avoid slang. Use proper punctuation.',
                    emojiPolicy: 'Use professional emojis sparingly (📋, 👍, ✅, 📊)',
                    lengthHint: 'Be concise and to the point',
                    styleHint: 'Use formal language, proper grammar, and business etiquette'
                },
                overrides: {
                    style: 'professional',
                    emoji: 20
                }
            },
            funny: {
                id: 'funny',
                name: 'Funny',
                emoji: '😂',
                description: 'Humorous and lighthearted responses',
                promptRules: {
                    tone: 'Be Funny & Witty. Add a touch of humor or lightheartedness to the response.',
                    emojiPolicy: 'Use fun emojis like 😂, 🤪, 😎, 🎭',
                    lengthHint: 'Be engaging and entertaining',
                    styleHint: 'Use playful language, puns, and light humor when appropriate'
                },
                overrides: {
                    style: 'funny',
                    emoji: 70
                }
            },
            short: {
                id: 'short',
                name: 'Short & Sweet',
                emoji: '✍️',
                description: 'Brief and to-the-point messages',
                promptRules: {
                    tone: 'Be extremely Short & Sweet. Use minimum words to convey the message.',
                    emojiPolicy: 'Use minimal or no emojis',
                    lengthHint: 'Keep reply ultra-short (under 15 words)',
                    styleHint: 'Be direct and concise'
                },
                overrides: {
                    style: 'short',
                    emoji: 10
                }
            }
        };
    }

    /**
     * Initialize the component
     */
    async initialize() {
        if (this.initialized) return;

        try {
            // Load saved preference
            await this.loadSavedPreference();
            
            // Create UI
            this.createUI();
            
            // Bind events
            this.bindEvents();
            
            this.initialized = true;
            console.log('ReplyStylePresets: Initialized successfully');
        } catch (error) {
            console.error('ReplyStylePresets: Initialization failed:', error);
        }
    }

    /**
     * Load saved preference from storage
     */
    async loadSavedPreference() {
        return new Promise((resolve) => {
            chrome.storage.sync.get([this.storageKey], (data) => {
                if (data[this.storageKey]) {
                    this.selectedPreset = data[this.storageKey];
                    console.log(`ReplyStylePresets: Loaded saved preset: ${this.selectedPreset}`);
                }
                resolve();
            });
        });
    }

    /**
     * Save preference to storage
     */
    async savePreference(presetId) {
        return new Promise((resolve) => {
            chrome.storage.sync.set({
                [this.storageKey]: presetId
            }, () => {
                console.log(`ReplyStylePresets: Saved preset: ${presetId}`);
                resolve();
            });
        });
    }

    /**
     * Create UI component
     */
    createUI() {
        // Check if container already exists
        let container = document.getElementById('persona-sync-style-presets');
        if (container) {
            container.remove();
        }

        // Create main container
        container = document.createElement('div');
        container.id = 'persona-sync-style-presets';
        container.className = 'persona-sync-style-presets';

        // Create header
        const header = document.createElement('div');
        header.className = 'presets-header';
        header.innerHTML = `
            <div class="presets-title">
                <span class="presets-icon">🎨</span>
                <span class="presets-label">Reply Style</span>
            </div>
            <div class="presets-toggle">
                <label class="toggle-switch">
                    <input type="checkbox" id="presets-enabled" checked>
                    <span class="toggle-slider"></span>
                </label>
            </div>
        `;

        // Create presets container
        const presetsContainer = document.createElement('div');
        presetsContainer.className = 'presets-container';

        // Create preset buttons
        Object.values(this.presets).forEach(preset => {
            const presetButton = this.createPresetButton(preset);
            presetsContainer.appendChild(presetButton);
        });

        // Create custom settings section
        const customSection = document.createElement('div');
        customSection.className = 'presets-custom';
        customSection.innerHTML = `
            <div class="custom-header">
                <span class="custom-title">Custom Settings</span>
                <button class="custom-toggle" id="custom-settings-toggle">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                    </svg>
                </button>
            </div>
            <div class="custom-content" id="custom-settings-content" style="display: none;">
                <div class="custom-row">
                    <label class="custom-label">
                        <span>Emoji Intensity</span>
                        <input type="range" id="emoji-intensity" min="0" max="100" value="50" class="custom-slider">
                        <span class="custom-value" id="emoji-value">50%</span>
                    </label>
                </div>
                <div class="custom-row">
                    <label class="custom-label">
                        <span>Reply Length</span>
                        <select id="reply-length" class="custom-select">
                            <option value="short">Short</option>
                            <option value="medium" selected>Medium</option>
                            <option value="long">Long</option>
                        </select>
                    </label>
                </div>
                <div class="custom-row">
                    <label class="custom-label">
                        <span>Formality</span>
                        <select id="formality-level" class="custom-select">
                            <option value="casual">Casual</option>
                            <option value="balanced" selected>Balanced</option>
                            <option value="formal">Formal</option>
                        </select>
                    </label>
                </div>
            </div>
        `;

        // Assemble component
        container.appendChild(header);
        container.appendChild(presetsContainer);
        container.appendChild(customSection);

        // Add styles
        this.addStyles();

        // Insert into page
        this.insertIntoPage(container);

        // Update UI to reflect current selection
        this.updateUI();
    }

    /**
     * Create individual preset button
     */
    createPresetButton(preset) {
        const button = document.createElement('button');
        button.className = 'preset-button';
        button.dataset.presetId = preset.id;
        button.innerHTML = `
            <div class="preset-emoji">${preset.emoji}</div>
            <div class="preset-info">
                <div class="preset-name">${preset.name}</div>
                <div class="preset-description">${preset.description}</div>
            </div>
            <div class="preset-indicator">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 6L9 17l-5-5"/>
                </svg>
            </div>
        `;

        return button;
    }

    /**
     * Add CSS styles
     */
    addStyles() {
        const styleId = 'persona-sync-presets-styles';
        if (document.getElementById(styleId)) return;

        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .persona-sync-style-presets {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 320px;
                background: white;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
                z-index: 10000;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
                border: 1px solid #e1e5e9;
            }

            .presets-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px;
                border-bottom: 1px solid #e1e5e9;
                background: #f8f9fa;
                border-radius: 12px 12px 0 0;
            }

            .presets-title {
                display: flex;
                align-items: center;
                gap: 8px;
                font-weight: 600;
                color: #2c3e50;
            }

            .presets-icon {
                font-size: 16px;
            }

            .presets-label {
                font-size: 14px;
            }

            .toggle-switch {
                position: relative;
                display: inline-block;
                width: 44px;
                height: 24px;
            }

            .toggle-switch input {
                opacity: 0;
                width: 0;
                height: 0;
            }

            .toggle-slider {
                position: absolute;
                cursor: pointer;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background-color: #ccc;
                transition: .4s;
                border-radius: 24px;
            }

            .toggle-slider:before {
                position: absolute;
                content: "";
                height: 18px;
                width: 18px;
                left: 3px;
                bottom: 3px;
                background-color: white;
                transition: .4s;
                border-radius: 50%;
            }

            input:checked + .toggle-slider {
                background-color: #4CAF50;
            }

            input:checked + .toggle-slider:before {
                transform: translateX(20px);
            }

            .presets-container {
                padding: 8px;
                max-height: 300px;
                overflow-y: auto;
            }

            .preset-button {
                display: flex;
                align-items: center;
                gap: 12px;
                width: 100%;
                padding: 12px;
                border: 1px solid #e1e5e9;
                border-radius: 8px;
                background: white;
                cursor: pointer;
                transition: all 0.2s ease;
                margin-bottom: 4px;
            }

            .preset-button:hover {
                background: #f8f9fa;
                border-color: #007bff;
                transform: translateY(-1px);
                box-shadow: 0 2px 8px rgba(0, 123, 255, 0.1);
            }

            .preset-button.active {
                background: #e3f2fd;
                border-color: #007bff;
                box-shadow: 0 2px 8px rgba(0, 123, 255, 0.2);
            }

            .preset-emoji {
                font-size: 24px;
                flex-shrink: 0;
            }

            .preset-info {
                flex: 1;
                text-align: left;
            }

            .preset-name {
                font-weight: 600;
                color: #2c3e50;
                margin-bottom: 2px;
            }

            .preset-description {
                font-size: 12px;
                color: #6c757d;
                line-height: 1.3;
            }

            .preset-indicator {
                flex-shrink: 0;
                color: #4CAF50;
                opacity: 0;
                transition: opacity 0.2s ease;
            }

            .preset-button.active .preset-indicator {
                opacity: 1;
            }

            .presets-custom {
                border-top: 1px solid #e1e5e9;
                padding: 16px;
                background: #f8f9fa;
                border-radius: 0 0 12px 12px;
            }

            .custom-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 12px;
            }

            .custom-title {
                font-weight: 600;
                color: #2c3e50;
                font-size: 13px;
            }

            .custom-toggle {
                background: none;
                border: none;
                color: #6c757d;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: all 0.2s ease;
            }

            .custom-toggle:hover {
                background: #e9ecef;
                color: #495057;
            }

            .custom-content {
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .custom-row {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .custom-label {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 12px;
                color: #495057;
            }

            .custom-slider {
                width: 100px;
                height: 4px;
                -webkit-appearance: none;
                appearance: none;
                background: #e9ecef;
                border-radius: 2px;
                outline: none;
            }

            .custom-slider::-webkit-slider-thumb {
                -webkit-appearance: none;
                appearance: none;
                width: 16px;
                height: 16px;
                background: #007bff;
                border-radius: 50%;
                cursor: pointer;
            }

            .custom-slider::-moz-range-thumb {
                width: 16px;
                height: 16px;
                background: #007bff;
                border-radius: 50%;
                cursor: pointer;
                border: none;
            }

            .custom-value {
                font-weight: 600;
                color: #007bff;
                min-width: 35px;
                text-align: right;
            }

            .custom-select {
                padding: 4px 8px;
                border: 1px solid #e1e5e9;
                border-radius: 4px;
                background: white;
                font-size: 12px;
                color: #495057;
                cursor: pointer;
            }

            .custom-select:focus {
                outline: none;
                border-color: #007bff;
                box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.25);
            }

            /* Mobile responsive */
            @media (max-width: 768px) {
                .persona-sync-style-presets {
                    position: fixed;
                    top: auto;
                    bottom: 20px;
                    right: 20px;
                    left: 20px;
                    width: auto;
                }
            }

            /* Dark mode support */
            @media (prefers-color-scheme: dark) {
                .persona-sync-style-presets {
                    background: #2c3e50;
                    border-color: #495057;
                    color: #ecf0f1;
                }

                .presets-header {
                    background: #34495e;
                    border-color: #495057;
                }

                .presets-title {
                    color: #ecf0f1;
                }

                .preset-button {
                    background: #34495e;
                    border-color: #495057;
                    color: #ecf0f1;
                }

                .preset-button:hover {
                    background: #495057;
                    border-color: #007bff;
                }

                .preset-button.active {
                    background: #1e3a5f;
                    border-color: #007bff;
                }

                .preset-name {
                    color: #ecf0f1;
                }

                .preset-description {
                    color: #bdc3c7;
                }

                .presets-custom {
                    background: #34495e;
                    border-color: #495057;
                }

                .custom-title {
                    color: #ecf0f1;
                }

                .custom-label {
                    color: #bdc3c7;
                }

                .custom-select {
                    background: #495057;
                    border-color: #6c757d;
                    color: #ecf0f1;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /**
     * Insert component into page
     */
    insertIntoPage(container) {
        // Try to insert into a suitable location
        const targetSelectors = [
            'body',
            '#app',
            '.app-container',
            '.main-content',
            '.chat-container'
        ];

        for (const selector of targetSelectors) {
            const target = document.querySelector(selector);
            if (target) {
                target.appendChild(container);
                return;
            }
        }

        // Fallback to body
        document.body.appendChild(container);
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Preset button clicks
        document.querySelectorAll('.preset-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const presetId = button.dataset.presetId;
                this.selectPreset(presetId);
            });
        });

        // Enable/disable toggle
        const enabledToggle = document.getElementById('presets-enabled');
        if (enabledToggle) {
            enabledToggle.addEventListener('change', (e) => {
                this.isEnabled = e.target.checked;
                this.updateUI();
                this.notifyChange();
            });
        }

        // Custom settings toggle
        const customToggle = document.getElementById('custom-settings-toggle');
        if (customToggle) {
            customToggle.addEventListener('click', () => {
                const content = document.getElementById('custom-settings-content');
                const isVisible = content.style.display !== 'none';
                content.style.display = isVisible ? 'none' : 'block';
            });
        }

        // Custom settings controls
        const emojiSlider = document.getElementById('emoji-intensity');
        if (emojiSlider) {
            emojiSlider.addEventListener('input', (e) => {
                const value = e.target.value;
                document.getElementById('emoji-value').textContent = `${value}%`;
                this.updateCustomSettings();
            });
        }

        const lengthSelect = document.getElementById('reply-length');
        if (lengthSelect) {
            lengthSelect.addEventListener('change', () => {
                this.updateCustomSettings();
            });
        }

        const formalitySelect = document.getElementById('formality-level');
        if (formalitySelect) {
            formalitySelect.addEventListener('change', () => {
                this.updateCustomSettings();
            });
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch (e.key) {
                    case '1':
                        this.selectPreset('auto');
                        break;
                    case '2':
                        this.selectPreset('chill');
                        break;
                    case '3':
                        this.selectPreset('professional');
                        break;
                    case '4':
                        this.selectPreset('funny');
                        break;
                    case '5':
                        this.selectPreset('short');
                        break;
                }
            }
        });
    }

    /**
     * Select a preset
     */
    async selectPreset(presetId) {
        if (!this.presets[presetId]) {
            console.warn(`ReplyStylePresets: Unknown preset: ${presetId}`);
            return;
        }

        this.selectedPreset = presetId;
        await this.savePreference(presetId);
        this.updateUI();
        this.notifyChange();

        console.log(`ReplyStylePresets: Selected preset: ${presetId}`);
    }

    /**
     * Update UI to reflect current state
     */
    updateUI() {
        // Update preset buttons
        document.querySelectorAll('.preset-button').forEach(button => {
            const isActive = button.dataset.presetId === this.selectedPreset;
            button.classList.toggle('active', isActive);
        });

        // Update enabled state
        const container = document.getElementById('persona-sync-style-presets');
        if (container) {
            container.style.opacity = this.isEnabled ? '1' : '0.6';
            container.style.pointerEvents = this.isEnabled ? 'auto' : 'none';
        }

        // Update toggle
        const enabledToggle = document.getElementById('presets-enabled');
        if (enabledToggle) {
            enabledToggle.checked = this.isEnabled;
        }
    }

    /**
     * Update custom settings
     */
    updateCustomSettings() {
        const emojiIntensity = document.getElementById('emoji-intensity')?.value || 50;
        const replyLength = document.getElementById('reply-length')?.value || 'medium';
        const formalityLevel = document.getElementById('formality-level')?.value || 'balanced';

        // Update current preset with custom settings
        if (this.selectedPreset !== 'auto') {
            const preset = this.presets[this.selectedPreset];
            preset.overrides.emoji = parseInt(emojiIntensity);
            preset.overrides.length = replyLength;
            preset.overrides.formality = formalityLevel;
        }

        this.notifyChange();
    }

    /**
     * Notify listeners of changes
     */
    notifyChange() {
        const changeData = {
            presetId: this.selectedPreset,
            preset: this.presets[this.selectedPreset],
            isEnabled: this.isEnabled,
            timestamp: Date.now()
        };

        this.callbacks.forEach((callback, id) => {
            try {
                callback(changeData);
            } catch (error) {
                console.error(`ReplyStylePresets: Error in callback ${id}:`, error);
            }
        });
    }

    /**
     * Get current preset data
     */
    getCurrentPreset() {
        return this.isEnabled ? this.presets[this.selectedPreset] : this.presets.auto;
    }

    /**
     * Get prompt rules for current preset
     */
    getPromptRules() {
        const preset = this.getCurrentPreset();
        return preset.promptRules;
    }

    /**
     * Get style overrides for current preset
     */
    getStyleOverrides() {
        const preset = this.getCurrentPreset();
        return preset.overrides;
    }

    /**
     * Register callback for preset changes
     */
    onChange(callback) {
        const id = Date.now().toString();
        this.callbacks.set(id, callback);
        return id;
    }

    /**
     * Unregister callback
     */
    offChange(id) {
        this.callbacks.delete(id);
    }

    /**
     * Show/hide the component
     */
    show() {
        const container = document.getElementById('persona-sync-style-presets');
        if (container) {
            container.style.display = 'block';
        }
    }

    hide() {
        const container = document.getElementById('persona-sync-style-presets');
        if (container) {
            container.style.display = 'none';
        }
    }

    /**
     * Toggle visibility
     */
    toggle() {
        const container = document.getElementById('persona-sync-style-presets');
        if (container) {
            const isVisible = container.style.display !== 'none';
            container.style.display = isVisible ? 'none' : 'block';
        }
    }

    /**
     * Reset to default settings
     */
    async reset() {
        this.selectedPreset = 'auto';
        this.isEnabled = true;
        await this.savePreference('auto');
        this.updateUI();
        this.notifyChange();
    }

    /**
     * Get component statistics
     */
    getStats() {
        return {
            selectedPreset: this.selectedPreset,
            isEnabled: this.isEnabled,
            totalPresets: Object.keys(this.presets).length,
            initialized: this.initialized,
            callbacksCount: this.callbacks.size
        };
    }

    /**
     * Destroy component
     */
    destroy() {
        const container = document.getElementById('persona-sync-style-presets');
        if (container) {
            container.remove();
        }

        const styles = document.getElementById('persona-sync-presets-styles');
        if (styles) {
            styles.remove();
        }

        this.callbacks.clear();
        this.initialized = false;
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncReplyStylePresets = ReplyStylePresets;
        console.log('PersonaSync AI: Reply Style Presets loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ReplyStylePresets;
    }
})();
