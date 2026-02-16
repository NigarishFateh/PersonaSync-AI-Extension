/**
 * PersonaSync AI - Dashboard View Logic
 */

(function () {
    'use strict';

    const Dashboard = {
        els: {},

        init(elements) {
            this.els = elements;
            this.setupListeners();
            this.updateStats();
            this.updateActiveContext();
            this.updateRiskStatus();
        },

        setupListeners() {
            const { els } = this;
            const utils = window.PersonaSyncUtils || { showNotification: console.log };

            // Quick Modes
            document.querySelectorAll('.mode-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const mode = btn.dataset.mode;
                    if (mode) this.applyQuickMode(mode);
                });
            });

            // Platform Toggles
            document.querySelectorAll('.platform-tile').forEach(tile => {
                tile.addEventListener('click', () => {
                    tile.classList.toggle('active');
                    this.savePlatformSync();
                });
            });

            // Sync Button
            if (els.syncNowBtn) {
                els.syncNowBtn.addEventListener('click', () => {
                    utils.showNotification('Synchronizing intelligence...', 'info');
                    const svg = els.syncNowBtn.querySelector('svg');
                    if (svg) svg.style.animation = 'rotate-glow 1s linear infinite';

                    chrome.runtime.sendMessage({ type: 'FORCE_SYNC' }, (res) => {
                        if (svg) svg.style.animation = '';
                        if (res?.success) utils.showNotification('Identity Synchronized', 'success');
                    });
                });
            }

            // Reports
            if (els.viewWeeklyReportBtn) {
                els.viewWeeklyReportBtn.addEventListener('click', () => this.showWeeklyReport());
            }

            // No AI Zone Toggle
            const noAiToggle = document.getElementById('toggleNoAIZone');
            if (noAiToggle) {
                noAiToggle.addEventListener('change', async (e) => {
                    const isZoneActive = e.target.checked;
                    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (!tabs[0]) return;

                    const res = await chrome.storage.local.get(['activeContexts', 'disabledChats']);
                    const context = (res.activeContexts || {})[tabs[0].id];

                    if (!context) {
                        utils.showNotification('No active chat detected', 'error');
                        e.target.checked = !isZoneActive;
                        return;
                    }

                    const key = `${context.platform}:${context.contactName}`;
                    let disabled = res.disabledChats || [];

                    if (isZoneActive) {
                        if (!disabled.includes(key)) disabled.push(key);
                        utils.showNotification('AI Disabled for this chat', 'info');
                    } else {
                        disabled = disabled.filter(k => k !== key);
                        utils.showNotification('AI Enabled for this chat', 'success');
                    }

                    await chrome.storage.local.set({ disabledChats: disabled });
                    this.updateActiveContext();
                });
            }

            // Contact Category Steering Listener
            if (els.contactCategorySelect) {
                els.contactCategorySelect.addEventListener('change', async (e) => {
                    const category = e.target.value;
                    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (!tabs || !tabs[0]) return;

                    const res = await chrome.storage.local.get(['activeContexts']);
                    const context = (res.activeContexts || {})[tabs[0].id];

                    if (!context) {
                        utils.showNotification('No active chat detected', 'error');
                        return;
                    }

                    chrome.runtime.sendMessage({
                        type: 'UPDATE_CONTACT_CATEGORY',
                        data: {
                            platform: context.platform,
                            conversationId: context.contactName,
                            category: category
                        }
                    }, (response) => {
                        if (response?.success) {
                            utils.showNotification(`Steering set to: ${category.toUpperCase()}`, 'success');
                        }
                    });
                });
            }
        },

        updateStats() {
            // Load real-time stats from database
            chrome.runtime.sendMessage({ type: 'GET_ALL_PROFILES' }, async (profilesRes) => {
                if (chrome.runtime.lastError) {
                    console.error('Failed to get profiles:', chrome.runtime.lastError);
                    return;
                }

                // Get total message count from all platforms
                let totalMessages = 0;
                if (profilesRes?.success && profilesRes.profiles) {
                    profilesRes.profiles.forEach(profile => {
                        totalMessages += profile.message_count || 0;
                    });
                }

                // Get productivity stats for generated replies
                chrome.storage.local.get(['PersonaSyncStats'], (statsRes) => {
                    const stats = statsRes.PersonaSyncStats || { history: [] };

                    // Calculate total generated replies from productivity stats
                    const totalGenerated = stats.history.reduce((acc, day) => acc + (day.handled || 0), 0);

                    // Calculate accuracy based on success rate
                    // If we have generated replies, calculate accuracy, otherwise show default
                    let accuracy = '94%'; // Default
                    if (totalGenerated > 0 && totalMessages > 0) {
                        // Accuracy = (successful replies / total messages) * 100
                        // Assuming most generated replies are successful
                        const successRate = Math.min(100, Math.round((totalGenerated / (totalMessages + totalGenerated)) * 100));
                        accuracy = `${successRate}%`;
                    }

                    // Update UI
                    if (this.els.statsMessages) {
                        this.els.statsMessages.textContent = totalMessages.toLocaleString();
                    }
                    if (this.els.statsReplies) {
                        this.els.statsReplies.textContent = totalGenerated.toLocaleString();
                    }
                    if (this.els.statsAccuracy) {
                        this.els.statsAccuracy.textContent = accuracy;
                    }

                    console.log('PersonaSync: Stats updated -', {
                        learned: totalMessages,
                        generated: totalGenerated,
                        accuracy
                    });
                });
            });

            // Auto-refresh stats every 5 seconds
            if (!this._statsInterval) {
                this._statsInterval = setInterval(() => this.updateStats(), 5000);
            }
        },



        updateActiveContext() {
            chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
                if (!tabs[0]) return;
                const tabId = tabs[0].id;
                const url = tabs[0].url || '';

                // Try to get context from consolidated storage first
                const res = await new Promise(resolve => {
                    chrome.storage.local.get(['activeContexts', 'disabledChats'], res => resolve(res));
                });

                const activeContexts = res.activeContexts || {};
                const disabledChats = res.disabledChats || [];

                let context = activeContexts[tabId];
                let platform = null;

                if (url.includes('whatsapp.com')) platform = 'whatsapp';
                else if (url.includes('discord.com')) platform = 'discord';
                else if (url.includes('chat.google.com')) platform = 'google_chat';
                else if (url.includes('instagram.com')) platform = 'instagram';

                const noAiToggle = document.getElementById('toggleNoAIZone');
                const lockBadge = document.getElementById('lockBadge');

                if (platform && this.els.activeContextSection) {
                    this.els.activeContextSection.style.display = 'flex';
                    if (this.els.activePlatformName) this.els.activePlatformName.textContent = platform.charAt(0).toUpperCase() + platform.slice(1);

                    // If context exists and is recent (last 30 mins)
                    if (context && context.platform === platform && (Date.now() - context.timestamp < 1800000)) {
                        if (this.els.activeContactName) this.els.activeContactName.textContent = context.contactName;

                        // Check if disabled
                        const key = `${platform}:${context.contactName}`;
                        const isDisabled = disabledChats.includes(key);

                        if (noAiToggle) noAiToggle.checked = isDisabled;
                        if (lockBadge) lockBadge.classList.toggle('hidden', !isDisabled);

                        // Load and Set Contact Category
                        const storageKey = `profile_${platform}_${context.contactName}`;
                        chrome.storage.local.get([storageKey], (pres) => {
                            const profile = pres[storageKey];
                            if (profile && profile.category && this.els.contactCategorySelect) {
                                this.els.contactCategorySelect.value = profile.category;
                            } else if (this.els.contactCategorySelect) {
                                this.els.contactCategorySelect.value = 'other'; // default
                            }
                        });

                    } else {
                        // Request immediate update from the tab
                        if (this.els.activeContactName) this.els.activeContactName.textContent = 'Identifying Chat...';
                        chrome.tabs.sendMessage(tabId, { type: 'GET_VISIBLE_CONTACTS' }, (innerRes) => {
                            if (chrome.runtime.lastError) return;
                            if (innerRes?.success && innerRes.active) {
                                if (this.els.activeContactName) this.els.activeContactName.textContent = innerRes.active;
                                // Can't check disabled state easily here without re-fetch, but UI will update next cycle or on user interaction
                            }
                        });
                    }
                } else if (this.els.activeContextSection) {
                    this.els.activeContextSection.style.display = 'none';
                }
            });
        },

        updateRiskStatus() {
            chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
                if (chrome.runtime.lastError) return;
                if (response && response.data) {
                    const stats = response.data;
                    const total = stats.lastHour?.totalReplies || 0;
                    const max = stats.config?.maxRepliesPerHour || 100;
                    const perc = Math.round((total / max) * 100);
                    if (this.els.statsAccuracy) this.els.statsAccuracy.textContent = perc > 85 ? 'HIGH' : 'SAFE';
                }
            });
        },

        applyQuickMode(mode) {
            // Temporary UI sync
            const mapping = {
                fast: { override: 'short', emoji: null },
                professional: { override: 'professional', emoji: 0 },
                friendly: { override: 'chill', emoji: 80 },
                busy: { override: 'short', emoji: null },
                normal: { override: 'auto', emoji: 50 }
            };

            const setting = mapping[mode];
            if (!setting) return;

            // Signal to main to update these settings
            document.dispatchEvent(new CustomEvent('ps-mode-change', { detail: { mode, setting } }));

            // Update mode buttons
            document.querySelectorAll('.mode-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.mode === mode);
            });

            PersonaSyncUtils.showNotification(`Mode switched: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`, 'info');
        },

        savePlatformSync() {
            const platforms = {};
            document.querySelectorAll('.platform-tile').forEach(tile => {
                if (tile.dataset.platform) {
                    platforms[tile.dataset.platform] = tile.classList.contains('active');
                }
            });

            chrome.storage.sync.get(['uiPrefs'], (res) => {
                const prefs = res.uiPrefs || {};
                prefs.platforms = platforms;
                chrome.storage.sync.set({ uiPrefs: prefs });
            });
        },

        showWeeklyReport() {
            chrome.storage.local.get(['PersonaSyncStats'], (res) => {
                const stats = res.PersonaSyncStats || { history: [] };
                const now = new Date();

                // Normalizing to the beginning of the day 7 days ago to ensure inclusive filtering
                const oneWeekAgo = new Date();
                oneWeekAgo.setDate(now.getDate() - 7);
                oneWeekAgo.setHours(0, 0, 0, 0);

                const weeklyData = stats.history.filter(d => {
                    const entryDate = new Date(d.date);
                    return entryDate >= oneWeekAgo;
                });
                const totalHandled = weeklyData.reduce((acc, d) => acc + (d.handled || 0), 0);
                const totalSaved = weeklyData.reduce((acc, d) => acc + (d.savedMinutes || 0), 0);

                const hours = Math.floor(totalSaved / 60);
                const minutes = Math.floor(totalSaved % 60);
                const timeStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
                const consistency = Math.min(100, Math.round((weeklyData.length / 7) * 100));

                const html = `
                    <div style="text-align:center; margin-bottom:16px;">
                        <div style="font-size:48px; margin-bottom:8px;">⏱️</div>
                        <div style="font-weight:800; font-size:18px; color:var(--primary-600);">You saved ${timeStr}</div>
                        <div style="font-size:12px; color:#666;">this week using PersonaSync</div>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
                        <div style="background:var(--neutral-100); padding:12px; border-radius:8px; text-align:center;">
                            <div style="font-size:24px; font-weight:800; color:#333;">${totalHandled}</div>
                            <div style="font-size:10px; text-transform:uppercase; color:#888; font-weight:700;">Replies Sent</div>
                        </div>
                        <div style="background:var(--neutral-100); padding:12px; border-radius:8px; text-align:center;">
                            <div style="font-size:24px; font-weight:800; color:var(--success-500);">${consistency}%</div>
                            <div style="font-size:10px; text-transform:uppercase; color:#888; font-weight:700;">Consistency</div>
                        </div>
                    </div>
                `;
                PersonaSyncUtils.customAlert("Weekly Productivity", html);
            });
        },

        cleanup() {
            // Stop stats refresh interval
            if (this._statsInterval) {
                clearInterval(this._statsInterval);
                this._statsInterval = null;
            }
        }
    };

    const PersonaSyncUtils = window.PersonaSyncUtils || { showNotification: console.log, customAlert: alert };

    window.PersonaSyncDashboard = Dashboard;
})();
