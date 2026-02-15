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

            if (els.viewRiskStatsBtn) {
                els.viewRiskStatsBtn.addEventListener('click', () => {
                    chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (res) => {
                        if (res?.success && res.data) {
                            const stats = res.data;
                            const html = `
                                <div style="text-align:left; font-size:12px;">
                                    <div style="margin-bottom:12px; padding:10px; background:var(--neutral-50); border-radius:8px;">
                                        <div style="font-weight:700; margin-bottom:4px; color:var(--primary-600);">Neural Performance</div>
                                        <div>Last Hour: ${stats.lastHour?.totalReplies || 0} / ${stats.config?.maxRepliesPerHour || 100} replies</div>
                                        <div>Cooldown State: ${stats.cooldownActive ? '🔴 ACTIVE' : '🟢 CLEAR'}</div>
                                    </div>
                                    <div style="padding:10px; background:var(--neutral-50); border-radius:8px;">
                                        <div style="font-weight:700; margin-bottom:4px; color:var(--secondary-600);">Anti-Detection Signal</div>
                                        <div>Typing Variance: ${stats.config?.randomDelayMin}ms - ${stats.config?.randomDelayMax}ms</div>
                                        <div>Detection Risk: ${stats.lastHour?.totalReplies > (stats.config?.maxRepliesPerHour * 0.8) ? 'MODERATE' : 'LOW'}</div>
                                    </div>
                                </div>
                            `;
                            utils.customAlert("Neural Risk Report", html);
                        }
                    });
                });
            }

            if (els.resetRiskMetricsBtn) {
                els.resetRiskMetricsBtn.addEventListener('click', async () => {
                    const confirmed = await utils.customConfirm('Reset Sensors?', 'Clear all current performance counters and anti-detection history?');
                    if (confirmed) {
                        chrome.runtime.sendMessage({ type: 'RESET_RISK_METRICS' }, (res) => {
                            if (res?.success) {
                                utils.showNotification('Sensors recalibrated', 'success');
                                utils.triggerPulse('success');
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
