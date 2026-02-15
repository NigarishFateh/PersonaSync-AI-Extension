/**
 * PersonaSync AI - Identity Tuning View Logic
 */

(function () {
    'use strict';

    const Identity = {
        els: {},

        init(elements) {
            this.els = elements;
            this.setupListeners();
            this.updateMemoryHighlights();
            this.updateSocialMetrics();
        },

        setupListeners() {
            const { els } = this;
            const utils = window.PersonaSyncUtils;

            if (els.calibratePersonalityBtn) {
                els.calibratePersonalityBtn.addEventListener('click', async () => {
                    const confirmed = await utils.customConfirm('Calibrate Identity', 'Recalculate your behavioral baseline from all stored history?');
                    if (confirmed) {
                        utils.showNotification('Neural calibration in progress...', 'info');
                        chrome.runtime.sendMessage({ type: 'CALIBRATE_PERSONALITY' }, (res) => {
                            if (res?.success) {
                                utils.showNotification('Identity calibrated', 'success');
                                this.updateDashStats();
                            }
                        });
                    }
                });
            }

            if (els.togglePersonalityLock) {
                els.togglePersonalityLock.addEventListener('change', () => {
                    const locked = els.togglePersonalityLock.checked;
                    chrome.runtime.sendMessage({ type: 'TOGGLE_PERSONALITY_LOCK', data: { locked } }, (res) => {
                        if (res?.success) {
                            utils.showNotification(locked ? "Personality Locked" : "Personality Unlocked", locked ? "error" : "success");
                            utils.triggerPulse(locked ? 'error' : 'success');
                        }
                    });
                });
            }

            if (els.resetPersonalityBtn) {
                els.resetPersonalityBtn.addEventListener('click', async () => {
                    const confirmed = await utils.customConfirm("Purge Personality Intelligence?", `
                        This will permanently delete all learned linguistic fingerprints and behavioral profiles.
                        <br><br><b style="color:var(--error-600)">Warning: This action cannot be undone.</b>
                    `);
                    if (confirmed) {
                        chrome.runtime.sendMessage({ type: 'RESET_PERSONALITY' }, (res) => {
                            if (res?.success) {
                                utils.showNotification("Personality Reset Successful", "success");
                                utils.triggerPulse('success');
                                document.dispatchEvent(new CustomEvent('ps-refresh-settings'));
                            }
                        });
                    }
                });
            }

            // Voice Modes
            if (els.modePersonalBtn) {
                els.modePersonalBtn.addEventListener('click', () => {
                    this.updateVoiceState(false);
                    chrome.storage.sync.get(['uiPrefs'], (res) => {
                        const prefs = res.uiPrefs || {};
                        prefs.activeVoice = 'personal';
                        chrome.storage.sync.set({ uiPrefs: prefs });
                        utils.showNotification("Switched to Personal Voice", "info");
                    });
                });
            }

            if (els.modeTeamBtn) {
                els.modeTeamBtn.addEventListener('click', () => {
                    const currentRole = els.teamRoleSelect?.value || 'support';
                    this.updateVoiceState(true, currentRole);
                    chrome.storage.sync.get(['uiPrefs'], (res) => {
                        const prefs = res.uiPrefs || {};
                        prefs.activeVoice = `team:${currentRole}`;
                        chrome.storage.sync.set({ uiPrefs: prefs });
                        utils.showNotification(`Switched to Team Voice: ${currentRole}`, "info");
                    });
                });
            }

            // Phrases/Emojis Editors
            this.initMemoryEditors();
        },

        updateMemoryHighlights() {
            const { els } = this;
            chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
                const profile = res.PersonaSyncGlobalBaseline;

                const createPill = (val, type) => {
                    const span = document.createElement('span');
                    span.className = `${type}-pill interactive`;
                    span.dataset.val = val;
                    span.dataset.type = type;
                    span.style.cssText = 'padding-right: 22px; position: relative; margin-right: 4px; margin-bottom: 4px; display: inline-block;';
                    if (type === 'emoji') span.style.fontSize = '18px';

                    const textSpan = document.createElement('span');
                    textSpan.className = 'pill-text';
                    textSpan.textContent = val;

                    const removeBtn = document.createElement('span');
                    removeBtn.className = 'remove-mem-btn';
                    removeBtn.dataset.val = val;
                    removeBtn.dataset.type = type;
                    removeBtn.style.cssText = 'position: absolute; right: 4px; top: 50%; transform: translateY(-50%); cursor: pointer; font-size: 14px; line-height: 1; color: var(--error-500); font-weight: bold;';
                    removeBtn.textContent = '×';
                    removeBtn.onclick = (e) => {
                        e.stopPropagation();
                        this.removeFromMemory(type, val);
                    };

                    span.appendChild(textSpan);
                    span.appendChild(removeBtn);
                    return span;
                };

                if (els.frequentPhrasesList) {
                    els.frequentPhrasesList.innerHTML = '';
                    const phrases = profile?.commonPhrases || [];
                    if (phrases.length > 0) {
                        phrases.slice(0, 25).forEach(p => els.frequentPhrasesList.appendChild(createPill(p, 'phrase')));
                    } else {
                        const empty = document.createElement('span');
                        empty.className = 'empty-msg';
                        empty.textContent = 'No phrases in neural cortex.';
                        els.frequentPhrasesList.appendChild(empty);
                    }
                }

                if (els.commonEmojisList) {
                    els.commonEmojisList.innerHTML = '';
                    const emojis = profile?.traits?.preferredEmojis || [];
                    if (emojis.length > 0) {
                        emojis.slice(0, 20).forEach(e => els.commonEmojisList.appendChild(createPill(e, 'emoji')));
                    } else {
                        const empty = document.createElement('span');
                        empty.className = 'empty-msg';
                        empty.textContent = '😊 👍 ...';
                        els.commonEmojisList.appendChild(empty);
                    }
                }
            });
        },

        removeFromMemory(type, val) {
            chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
                const profile = res.PersonaSyncGlobalBaseline;
                if (!profile) return;
                if (type === 'phrase') profile.commonPhrases = (profile.commonPhrases || []).filter(p => p !== val);
                else if (profile.traits) profile.traits.preferredEmojis = (profile.traits.preferredEmojis || []).filter(e => e !== val);
                chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
                    this.updateMemoryHighlights();
                    window.PersonaSyncUtils.showNotification('Node purged', 'info');
                });
            });
        },

        initMemoryEditors() {
            const { els } = this;
            const phraseEntry = document.getElementById('phraseEntryRow');
            const emojiEntry = document.getElementById('emojiEntryRow');
            if (els.addPhraseBtn) els.addPhraseBtn.onclick = () => phraseEntry?.classList.toggle('hidden');
            if (els.addEmojiBtn) els.addEmojiBtn.onclick = () => emojiEntry?.classList.toggle('hidden');
        },

        updateSocialMetrics() {
            chrome.runtime.sendMessage({ type: 'GET_SOCIAL_METRICS' }, (res) => {
                if (chrome.runtime.lastError) return;
                if (res?.success && res.data) {
                    const { consistencyScore, badges, insufficientData } = res.data;
                    if (insufficientData) {
                        if (this.els.consistencyScoreVal) this.els.consistencyScoreVal.textContent = '--%';
                        return;
                    }
                    if (this.els.consistencyScoreVal) window.PersonaSyncUtils.animateValue(this.els.consistencyScoreVal, 0, consistencyScore, 1000, '%');
                    if (this.els.consistencyBar) this.els.consistencyBar.style.width = `${consistencyScore}%`;
                }
            });
        },

        updateVoiceState(isTeam, role = '') {
            const { els } = this;
            if (isTeam) {
                if (els.modeTeamBtn) els.modeTeamBtn.classList.add('active');
                if (els.modePersonalBtn) els.modePersonalBtn.classList.remove('active');
                if (els.teamRoleSection) els.teamRoleSection.classList.remove('hidden');
            } else {
                if (els.modePersonalBtn) els.modePersonalBtn.classList.add('active');
                if (els.modeTeamBtn) els.modeTeamBtn.classList.remove('active');
                if (els.teamRoleSection) els.teamRoleSection.classList.add('hidden');
            }
        },

        updateDashStats() {
            document.dispatchEvent(new CustomEvent('ps-refresh-stats'));
        }
    };

    // --- Export / Import Handlers ---
    setTimeout(() => {
        const shareBtn = document.getElementById('shareProfileBtn');
        const loadBtn = document.getElementById('importProfileBtn');

        if (shareBtn) {
            shareBtn.addEventListener('click', () => {
                chrome.runtime.sendMessage({ type: 'EXPORT_PERSONA' }, (res) => {
                    if (res && res.success) {
                        const blob = new Blob([res.data], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        const now = new Date();
                        const ts = now.toISOString().slice(0, 19).replace(/[:-]/g, '').replace('T', '-');
                        a.download = `personasync-export-${ts}.json`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        window.PersonaSyncUtils.showNotification('Style exported successfully', 'success');
                    } else {
                        window.PersonaSyncUtils.showNotification('Export failed: ' + (res?.error || 'Unknown'), 'error');
                    }
                });
            });
        }

        if (loadBtn) {
            loadBtn.addEventListener('click', () => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json';
                input.onchange = (e) => {
                    const file = e.target.files[0];
                    if (!file) return;

                    const reader = new FileReader();
                    reader.onload = (entry) => {
                        try {
                            const json = entry.target.result;
                            chrome.runtime.sendMessage({ type: 'IMPORT_PERSONA', data: { json } }, (res) => {
                                if (res && res.success) {
                                    window.PersonaSyncUtils.showNotification('Persona style loaded!', 'success');
                                    // Refresh UI
                                    document.dispatchEvent(new CustomEvent('ps-refresh-settings'));
                                } else {
                                    window.PersonaSyncUtils.showNotification('Import failed: ' + (res?.error || 'Invalid file'), 'error');
                                }
                            });
                        } catch (err) {
                            console.error(err);
                            window.PersonaSyncUtils.showNotification('File error', 'error');
                        }
                    };
                    reader.readAsText(file);
                };
                input.click();
            });
        }
    }, 500);

    window.PersonaSyncIdentity = Identity;
})();
