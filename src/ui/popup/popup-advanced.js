/**
 * PersonaSync AI - Advanced Settings & Playground
 */

(function () {
    'use strict';

    const Advanced = {
        els: {},

        init(elements) {
            this.els = elements;
            this.setupListeners();
            this.initAI();
        },

        setupListeners() {
            const { els } = this;
            const utils = window.PersonaSyncUtils;

            if (els.testGenerateBtn) {
                els.testGenerateBtn.addEventListener('click', async () => {
                    const input = els.testInput?.value;
                    if (!input) {
                        utils.showNotification('Please enter a test message', 'error');
                        return;
                    }

                    utils.triggerPulse('info');
                    els.testGenerateBtn.disabled = true;
                    if (els.testOutput) {
                        els.testOutput.style.display = 'block';
                        els.testOutput.textContent = 'Simulating neural response...';
                    }

                    try {
                        const AIClient = window.PersonaSyncAIClient ? new window.PersonaSyncAIClient() : null;
                        const PromptEngine = window.PersonaSyncPromptManager;

                        if (!AIClient || !PromptEngine) throw new Error("AI Services not loaded");

                        const model = els.modelSelect?.value || 'smart';
                        const fullPrompt = PromptEngine.buildPrompt({
                            personality: els.styleOverrideSelect?.value === 'auto' ? "mixed" : els.styleOverrideSelect?.value,
                            context: "Lab Simulation",
                            platformTone: "neutral",
                            inputMessage: input
                        });

                        const reply = await AIClient.generateResponse(model, fullPrompt, {}, "Fallback...");
                        if (els.testOutput) els.testOutput.textContent = reply;
                    } catch (e) {
                        console.error(e);
                        if (els.testOutput) els.testOutput.textContent = 'Error: ' + e.message;
                    } finally {
                        els.testGenerateBtn.disabled = false;
                    }
                });
            }

            // Stealth Settings
            ['maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax'].forEach(id => {
                const el = els[id];
                if (el) {
                    el.addEventListener('change', () => {
                        chrome.runtime.sendMessage({
                            type: 'UPDATE_RISK_CONFIG',
                            data: { key: id, value: parseInt(el.value) }
                        }, (res) => {
                            if (res?.success) utils.showNotification('Safety limits updated', 'info');
                        });
                    });
                }
            });

            if (els.clearDataBtn) {
                els.clearDataBtn.addEventListener('click', async () => {
                    const confirmed = await utils.customConfirm('Factory Reset', 'This will wipe all learned patterns and history. Confirm wipe?');
                    if (confirmed) {
                        chrome.runtime.sendMessage({ type: 'CLEAR_ALL_DATA' }, (res) => {
                            if (res?.success) {
                                utils.showNotification('Data purged', 'success');
                                setTimeout(() => location.reload(), 500);
                            }
                        });
                    }
                });
            }
        },

        async initAI() {
            const { els } = this;
            try {
                const AIClient = window.PersonaSyncAIClient ? new window.PersonaSyncAIClient() : null;
                if (!AIClient) return;

                const isConnected = await AIClient.checkConnection();
                if (isConnected && els.aiStatus) {
                    els.aiStatus.textContent = 'Active';
                    const dot = els.aiStatus.previousElementSibling;
                    if (dot) dot.classList.add('active');

                    const models = await AIClient.getModels();
                    if (models && models.length > 0 && els.modelSelect) {
                        els.modelSelect.innerHTML = '<option value="smart">✨ Smart (Auto-Switch)</option>';
                        models.forEach(m => {
                            const opt = document.createElement('option');
                            opt.value = m.value;
                            opt.textContent = m.name;
                            els.modelSelect.appendChild(opt);
                        });

                        chrome.storage.sync.get(['uiPrefs'], res => {
                            if (res.uiPrefs?.selectedModel) els.modelSelect.value = res.uiPrefs.selectedModel;
                        });
                    }
                }
            } catch (e) {
                console.warn('AI init failed', e);
            }
        }
    };

    window.PersonaSyncAdvanced = Advanced;
})();
