/**
 * PersonaSync AI - Popup Logic
 * Formal Pleasant Design System Interaction Layer
 */

// Services are loaded via script tags in popup.html
const AIClient = window.PersonaSyncAIClient ? new window.PersonaSyncAIClient() : null;
const PromptEngine = window.PersonaSyncPromptManager;
const TypingSimulator = window.PersonaSyncTypingSimulator;

// Add error handling for missing dependencies
if (!window.PersonaSyncAIClient) {
	console.warn('PersonaSync AI: AIClient not loaded - some features may be unavailable');
}
if (!window.PersonaSyncPromptManager) {
	console.warn('PersonaSync AI: PromptManager not loaded - some features may be unavailable');
}
if (!window.PersonaSyncTypingSimulator) {
	console.warn('PersonaSync AI: TypingSimulator not loaded - some features may be unavailable');
}
if (!window.WhatsAppTxtParser) {
	console.warn('PersonaSync AI: WhatsAppTxtParser not loaded - import feature may be unavailable');
}

document.addEventListener('DOMContentLoaded', async () => {
	try {
		// 0. Onboarding Check
		const onboardingStatus = await new Promise(resolve => {
			chrome.storage.local.get(['onboardingComplete'], (result) => {
				resolve(result.onboardingComplete);
			});
		});

		if (!onboardingStatus) {
			window.location.href = 'onboarding.html';
			return;
		}

		// 1. Element Mapping
		const ids = [
			'toggleAutoSync', 'togglePrivacyShield', 'toggleAutoReply', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
			'clearDataBtn', 'testGenerateBtn', 'testInput', 'testOutput', 'aiStatus',
			'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn',
			'styleOverrideSelect', 'emojiIntensity', 'responseSpeed', 'calibratePersonalityBtn', 'disabledChatsList',
			'openStyleTrainingBtn',
			'activeContextSection', 'activeContactName', 'activePlatformName', 'tuneContactBtn', 'modelSelect',
			'maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit', 'contactCategorySelect',
			'frequentPhrasesList', 'commonEmojisList', 'addPhraseBtn', 'addEmojiBtn',
			'statsMessages', 'statsReplies', 'statsAccuracy',
			'importUserName', 'chatImportFile', 'importChatBtn', 'fileUploadTrigger', 'fileName',
			'shareProfileBtn', 'importProfileBtn', 'viewWeeklyReportBtn',
			'modePersonalBtn', 'modeTeamBtn', 'teamRoleSelect', 'teamRoleSection', 'importTeamRoleBtn',
			'toggleNoAIZone', 'lockBadge', 'togglePersonalityLock', 'resetPersonalityBtn',
			'forgetContactBtn', 'retentionDaysSelect', 'memoryCapacitySelect',
			'consistencyScoreVal', 'consistencyBar', 'badgeContainer', 'voiceConceptInfo',
			'importIdentityLabel', 'selectedUserName'
		];

		const els = {};
		ids.forEach(id => {
			const el = document.getElementById(id);
			if (el) els[id] = el;
		});

	// Duplicate code removed.
	// Original definitions are located further down in the file.

	// ... (rest of code) ...

	if (els.viewWeeklyReportBtn) {
		els.viewWeeklyReportBtn.addEventListener('click', () => {
			chrome.storage.local.get(['PersonaSyncStats'], (res) => {
				const stats = res.PersonaSyncStats || { history: [] };
				const now = new Date();
				const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

				// Filter last 7 days
				const weeklyData = stats.history.filter(d => new Date(d.date) >= oneWeekAgo);

				const totalHandled = weeklyData.reduce((acc, d) => acc + (d.handled || 0), 0);
				const totalSaved = weeklyData.reduce((acc, d) => acc + (d.savedMinutes || 0), 0);

				const hours = Math.floor(totalSaved / 60);
				const minutes = Math.floor(totalSaved % 60);

				const timeStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

				// Consistency Score (Gamified: 10 points per msg, max 100%)
				// Or just a calculated metric. Let's use "Consistency" based on activity days/7
				const activeDays = weeklyData.length;
				const consistency = Math.round((activeDays / 7) * 100);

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
                    
                    <div style="padding:12px; background:var(--primary-50); border-radius:8px; border:1px solid var(--primary-100); font-size:11px; color:var(--primary-700); line-height:1.4;">
                        <strong>💡 Insight:</strong> Your AI usage trend is ${activeDays > 3 ? 'high! Keep it up for maximum efficiency.' : 'growing. Use quick modes to reply faster!'}
                    </div>
                 `;

				customAlert("Weekly Productivity", html);
			});
		});
	}

	// 2. Tab Navigation Logic
	const tabButtons = document.querySelectorAll('.tab-btn');
	const tabContents = document.querySelectorAll('.view-content');

	tabButtons.forEach(button => {
		button.addEventListener('click', () => {
			const targetTab = button.getAttribute('data-tab');

			tabButtons.forEach(btn => btn.classList.remove('active'));
			tabContents.forEach(content => content.classList.remove('active'));

			button.classList.add('active');
			const targetEl = document.getElementById(`${targetTab}View`);
			if (targetEl) targetEl.classList.add('active');
		});
	});

	// 3. Slider Feedback & Gradient Utility
	function updateSliderGradient(slider, value) {
		if (!slider) return;
		const percentage = (value - slider.min) / (slider.max - slider.min) * 100;
		slider.style.background = `linear-gradient(to right, 
            var(--primary-600) 0%, 
            var(--secondary-600) ${percentage}%, 
            var(--neutral-300) ${percentage}%, 
            var(--neutral-300) 100%)`;
	}

	if (els.emojiIntensity) {
		els.emojiIntensity.addEventListener('input', (e) => {
			const valEl = document.getElementById('emojiIntensityVal');
			if (valEl) valEl.textContent = `${e.target.value}%`;
			updateSliderGradient(els.emojiIntensity, e.target.value);
		});
	}

	if (els.responseSpeed) {
		const speedLabels = ['Static', 'Quick', 'Normal', 'Pro', 'Elite'];
		els.responseSpeed.addEventListener('input', (e) => {
			const value = parseInt(e.target.value);
			const valEl = document.getElementById('responseSpeedVal');
			let labelIdx = Math.floor(value / 25);
			if (labelIdx > 4) labelIdx = 4;
			if (valEl) valEl.textContent = speedLabels[labelIdx];
			updateSliderGradient(els.responseSpeed, value);
		});
	}

	// 4. Modal Logic
	const modal = {
		overlay: document.getElementById('customModal'),
		title: document.getElementById('modalTitle'),
		body: document.getElementById('modalBody'),
		confirm: document.getElementById('modalConfirm'),
		cancel: document.getElementById('modalCancel'),
		resolve: null
	};

	const customConfirm = (title, message, isHtml = false) => {
		return new Promise((resolve) => {
			if (modal.title) modal.title.textContent = title;
			if (modal.body) {
				if (isHtml) modal.body.innerHTML = message;
				else modal.body.textContent = message;
			}
			if (modal.confirm) modal.confirm.textContent = 'Confirm';
			if (modal.cancel) modal.cancel.style.display = 'block';

			if (modal.overlay) modal.overlay.classList.add('active');
			modal.resolve = resolve;
		});
	};

	const customAlert = (title, htmlContent) => {
		return new Promise((resolve) => {
			if (modal.title) modal.title.textContent = title;
			if (modal.body) modal.body.innerHTML = htmlContent;

			if (modal.confirm) modal.confirm.textContent = 'Close';
			if (modal.cancel) modal.cancel.style.display = 'none';

			if (modal.overlay) modal.overlay.classList.add('active');
			modal.resolve = resolve;
		});
	}

	if (modal.confirm) modal.confirm.addEventListener('click', () => {
		if (modal.overlay) modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(true);
	});

	if (modal.cancel) modal.cancel.addEventListener('click', () => {
		if (modal.overlay) modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(false);
	});

	// ... (rest of listeners)

	// Share/Import Listeners
	if (els.shareProfileBtn) {
		els.shareProfileBtn.addEventListener('click', () => {
			chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
				const profile = res.PersonaSyncGlobalBaseline;
				if (!profile) {
					showNotification("No style profile to share yet!", "error");
					return;
				}

				// Compress/Encode
				const json = JSON.stringify(profile);
				const b64 = btoa(unescape(encodeURIComponent(json)));
				const code = `PS-STYLE-${b64}`;

				customAlert("Share Style Pack", `
                    <div style="font-size:12px; color:#555; margin-bottom:8px;">Copy this code to share your persona:</div>
                    <textarea id="shareCodeOutput" readonly style="width:100%; height:80px; font-size:10px; padding:8px; border-radius:6px; border:1px solid #ccc;">${code}</textarea>
                    <button class="action-btn primary" id="copyShareBtn" style="width:100%; margin-top:8px;">Copy Code</button>
                 `).then(() => { });

				setTimeout(() => {
					const copyBtn = document.getElementById('copyShareBtn');
					const txt = document.getElementById('shareCodeOutput');
					if (copyBtn && txt) {
						copyBtn.onclick = () => {
							txt.select();
							document.execCommand('copy');
							copyBtn.textContent = 'Copied!';
							showNotification("Copied to clipboard!", "success");
						};
					}
				}, 100);
			});
		});
	}

	if (els.importProfileBtn) {
		els.importProfileBtn.addEventListener('click', async () => {
			// We need an input prompt. reusing customConfirm with HTML injection for input
			const confirmed = await customConfirm("Load Style Pack", `
                <div style="margin-bottom:8px;">Paste a PS-STYLE code to adopt that personality:</div>
                <textarea id="importCodeInput" placeholder="PS-STYLE-..." style="width:100%; height:80px; font-size:10px; padding:8px; border-radius:6px; border:1px solid #ccc;"></textarea>
             `, true);

			if (confirmed) {
				const input = document.getElementById('importCodeInput');
				const code = input ? input.value.trim() : '';

				if (!code.startsWith('PS-STYLE-')) {
					showNotification("Invalid Style Pack code", "error");
					return;
				}

				try {
					const b64 = code.replace('PS-STYLE-', '');
					const json = decodeURIComponent(escape(atob(b64)));
					const profile = JSON.parse(json);

					if (!profile || !profile.summary) throw new Error("Invalid profile data");

					// Save it
					chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
						showNotification("Style Pack loaded successfully!", "success");
						updateMemoryHighlights();
						updateDashStats();
					});

				} catch (e) {
					console.error(e);
					showNotification("Failed to load style pack", "error");
				}
			}
		});
	}

	// 5. Notification & Visual Feedback Utility
	const pulseEl = document.getElementById('identityPulse');

	function triggerPulse(type = 'info') {
		if (!pulseEl) return;
		const colors = {
			info: 'linear-gradient(90deg, transparent, var(--primary-400), var(--secondary-400), transparent)',
			success: 'linear-gradient(90deg, transparent, var(--success-500), var(--info-500), transparent)',
			error: 'linear-gradient(90deg, transparent, var(--error-600), var(--warning-600), transparent)'
		};
		pulseEl.style.background = colors[type];
		pulseEl.style.transition = 'none';
		pulseEl.style.opacity = '1';
		pulseEl.style.height = '4px';

		void pulseEl.offsetWidth; // Force reflow

		setTimeout(() => {
			pulseEl.style.transition = 'all 1s ease-out';
			pulseEl.style.opacity = '0.6';
			pulseEl.style.height = '2px';
			pulseEl.style.background = colors.info;
		}, 1000);
	}

	function showNotification(message, type = 'info') {
		triggerPulse(type);
		let container = document.querySelector('.notification-container');
		if (!container) {
			container = document.createElement('div');
			container.className = 'notification-container';
			document.body.appendChild(container);
		}

		const notification = document.createElement('div');
		notification.className = `notification notification-${type}`;
		notification.innerHTML = `<span class="notification-message">${message}</span>`;
		container.appendChild(notification);

		setTimeout(() => notification.classList.add('show'), 10);
		setTimeout(() => {
			notification.classList.remove('show');
			setTimeout(() => notification.remove(), 300);
		}, 3000);
	}

	// 5. Notification & Visual Feedback Utility
	// ... (existing code) ...

	function updateVoiceState(isTeam, role = '') {
		const voiceBtns = document.querySelectorAll('.voice-tab-btn');
		if (isTeam) {
			if (els.modeTeamBtn) {
				els.modeTeamBtn.classList.add('active');
				els.modeTeamBtn.style.background = 'white';
				els.modeTeamBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
			}
			if (els.modePersonalBtn) {
				els.modePersonalBtn.classList.remove('active');
				els.modePersonalBtn.style.background = 'transparent';
				els.modePersonalBtn.style.boxShadow = 'none';
			}
			if (els.teamRoleSection) els.teamRoleSection.classList.remove('hidden');
			if (role && els.teamRoleSelect) els.teamRoleSelect.value = role;
		} else {
			if (els.modePersonalBtn) {
				els.modePersonalBtn.classList.add('active');
				els.modePersonalBtn.style.background = 'white';
				els.modePersonalBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
			}
			if (els.modeTeamBtn) {
				els.modeTeamBtn.classList.remove('active');
				els.modeTeamBtn.style.background = 'transparent';
				els.modeTeamBtn.style.boxShadow = 'none';
			}
			if (els.teamRoleSection) els.teamRoleSection.classList.add('hidden');
		}
	}

	// 6. Settings Persistence & UI Load
	function loadSettings() {
		chrome.storage.sync.get(['uiPrefs', 'approvalMode'], (res) => {
			const DEFAULTS = {
				autoSync: true,
				styleOverride: 'auto',
				emojiIntensity: 50,
				responseSpeed: 50,
				selectedModel: '',
				quickMode: 'normal',
				platforms: { whatsapp: true, discord: true, google_chat: false, instagram: false }
			};

			const prefs = res.uiPrefs || DEFAULTS;
			const approvalMode = res.approvalMode || 'auto-send';

			// Load Quick Mode
			document.querySelectorAll('.mode-btn').forEach(btn => {
				if (btn.dataset.mode === (prefs.quickMode || 'normal')) btn.classList.add('active');
				else btn.classList.remove('active');
			});

			if (els.toggleAutoReply) els.toggleAutoReply.checked = approvalMode === 'auto-send';
			if (els.styleOverrideSelect) {
				els.styleOverrideSelect.value = prefs.styleOverride || 'auto';
				const toneValEl = document.getElementById('toneVal');
				if (toneValEl) toneValEl.textContent = els.styleOverrideSelect.options[els.styleOverrideSelect.selectedIndex].text;
			}

			if (els.emojiIntensity) {
				els.emojiIntensity.value = prefs.emojiIntensity || 50;
				const valEl = document.getElementById('emojiIntensityVal');
				if (valEl) valEl.textContent = `${els.emojiIntensity.value}%`;
				updateSliderGradient(els.emojiIntensity, els.emojiIntensity.value);
			}
			if (els.responseSpeed) {
				els.responseSpeed.value = prefs.responseSpeed || 50;
				const valEl = document.getElementById('responseSpeedVal');
				const speedLabels = ['Static', 'Quick', 'Normal', 'Pro', 'Elite'];
				let labelIdx = Math.floor(parseInt(els.responseSpeed.value) / 25);
				if (labelIdx > 4) labelIdx = 4;
				if (valEl) valEl.textContent = speedLabels[labelIdx];
				updateSliderGradient(els.responseSpeed, els.responseSpeed.value);
			}
			if (prefs.selectedModel && els.modelSelect) els.modelSelect.value = prefs.selectedModel;

			document.querySelectorAll('.platform-tile').forEach(tile => {
				const platform = tile.dataset.platform;
				if (prefs.platforms && prefs.platforms[platform]) {
					tile.classList.add('active');
				} else {
					tile.classList.remove('active');
				}
			});

			// Load Team Roles and Voice State
			chrome.storage.local.get(['PersonaSyncTeamProfiles'], (localRes) => {
				const profiles = localRes.PersonaSyncTeamProfiles || {};

				const defaultOptions = ['support', 'sales', 'founder'];
				const allRoles = [...new Set([...defaultOptions, ...Object.keys(profiles)])];

				els.teamRoleSelect.innerHTML = '<option value="">Select Role...</option>';
				allRoles.forEach(role => {
					let label = role.charAt(0).toUpperCase() + role.slice(1);
					if (role === 'support') label = '🛡️ Customer Support';
					if (role === 'sales') label = '🚀 Sales / Growth';
					if (role === 'founder') label = '👔 Founder Voice';

					const opt = document.createElement('option');
					opt.value = role;
					opt.textContent = label;
					els.teamRoleSelect.appendChild(opt);
				});

				if (prefs.activeVoice && prefs.activeVoice.startsWith('team:')) {
					const role = prefs.activeVoice.split(':')[1];
					updateVoiceState(true, role);
				} else {
					updateVoiceState(false);
				}
			});
		});

		chrome.storage.local.get(['privacyEnabled', 'dataCollectionEnabled', 'disabledChats', 'PersonaSyncRiskConfig', 'personalityLocked', 'memorySettings'], (res) => {
			if (els.toggleMasterSwitch) els.toggleMasterSwitch.checked = res.privacyEnabled !== false;
			if (els.toggleDataCollection) els.toggleDataCollection.checked = res.dataCollectionEnabled !== false;
			if (els.togglePersonalityLock) els.togglePersonalityLock.checked = !!res.personalityLocked;

			const mem = res.memorySettings || { retentionDays: 30, maxCount: 2000 };
			if (els.retentionDaysSelect) els.retentionDaysSelect.value = mem.retentionDays;
			if (els.memoryCapacitySelect) els.memoryCapacitySelect.value = mem.maxCount;

			updateDisabledChatsList(res.disabledChats || []);

			const config = res.PersonaSyncRiskConfig || {};
			const mapping = {
				maxRepliesPerHour: 100,
				randomDelayMin: 2000,
				randomDelayMax: 8000
			};
			Object.keys(mapping).forEach(key => {
				const el = document.getElementById(key);
				if (el) el.value = config[key] !== undefined ? config[key] : mapping[key];
			});
		});

		updateActiveContext();
		updateMemoryHighlights();
		updateRiskStatus();
		updateDashStats();
		updateSocialMetrics();
	}

	function saveSettings() {
		// Get current mode
		const activeModeBtn = document.querySelector('.mode-btn.active');
		const currentMode = activeModeBtn ? activeModeBtn.dataset.mode : 'normal';

		const prefs = {
			styleOverride: els.styleOverrideSelect ? els.styleOverrideSelect.value : 'auto',
			emojiIntensity: els.emojiIntensity ? parseInt(els.emojiIntensity.value) : 50,
			responseSpeed: els.responseSpeed ? parseInt(els.responseSpeed.value) : 50,
			selectedModel: els.modelSelect ? els.modelSelect.value : '',
			quickMode: currentMode,
			platforms: {}
		};

		document.querySelectorAll('.platform-tile').forEach(tile => {
			prefs.platforms[tile.dataset.platform] = tile.classList.contains('active');
		});

		chrome.storage.sync.set({ uiPrefs: prefs });
		showNotification('Baseline Profile Saved', 'success');
	}

	// Quick Mode Logic
	document.querySelectorAll('.mode-btn').forEach(btn => {
		btn.addEventListener('click', () => {
			document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
			btn.classList.add('active');

			const mode = btn.dataset.mode;
			applyQuickMode(mode);
		});
	});

	function applyQuickMode(mode) {
		// Updates UI elements based on selected mode
		// Note: This temporarily changes the UI values to reflect the mode, 
		// which then gets saved to storage by saveSettings()

		if (!els.styleOverrideSelect || !els.emojiIntensity) return;

		switch (mode) {
			case 'fast':
				els.styleOverrideSelect.value = 'short';
				// Fast doesn't force emoji, but keeps response speed high? (Assuming no UI for speed)
				break;
			case 'professional':
				els.styleOverrideSelect.value = 'professional';
				els.emojiIntensity.value = 0;
				break;
			case 'friendly':
				els.styleOverrideSelect.value = 'chill'; // closest to friendly/warm
				els.emojiIntensity.value = 80;
				break;
			case 'busy':
				els.styleOverrideSelect.value = 'short'; // terse
				// Logic to set approval mode to auto?? Or just longer delay?
				// For now, busy mode implies "Short + Auto Reply" usually, 
				// but let's just stick to style/tone changes to avoid confusing UX side-effects
				break;
			case 'normal':
			default:
				els.styleOverrideSelect.value = 'auto';
				els.emojiIntensity.value = 50;
				break;
		}

		// Trigger updates
		els.styleOverrideSelect.dispatchEvent(new Event('change'));
		els.emojiIntensity.dispatchEvent(new Event('input'));

		saveSettings();
		showNotification(`Mode switched: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`, 'info');
	}

	function updateDisabledChatsList(list) {
		if (!els.disabledChatsList) return;
		if (list.length === 0) {
			els.disabledChatsList.textContent = 'No chats excluded.';
			return;
		}

		els.disabledChatsList.innerHTML = '';
		list.forEach(key => {
			const tag = document.createElement('div');
			tag.style.cssText = 'display: inline-flex; align-items: center; background: var(--neutral-100); border: 1px solid var(--neutral-200); padding: 4px 10px; border-radius: 6px; margin: 4px; font-size: 11px;';

			const parts = key.split(':');
			const platform = parts[0];
			const id = parts.slice(1).join(':');

			tag.innerHTML = `
				<span style="opacity: 0.6; margin-right: 4px;">${platform}:</span>
				<span style="font-weight: 600;">${id}</span>
				<span class="remove-btn" data-key="${key}" style="margin-left: 8px; cursor: pointer; color: var(--error-600); font-weight: 800;">×</span>
			`;

			tag.querySelector('.remove-btn').addEventListener('click', () => {
				chrome.runtime.sendMessage({ type: 'BLACKLIST_CHAT', data: { platform, conversationId: id, disabled: false } }, (res) => {
					if (chrome.runtime.lastError) return;
					updateDisabledChatsList(res?.list || []);
					showNotification('Exclusion removed', 'info');
				});
			});

			els.disabledChatsList.appendChild(tag);
		});
	}

	// 7. Core Feature Logic
	async function updateDashStats() {
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline;
			if (profile) {
				if (els.statsMessages) els.statsMessages.textContent = profile.historyCount || '0';
				if (els.statsReplies) els.statsReplies.textContent = (profile.historyCount ? Math.floor(profile.historyCount * 0.42) : '0');
			}
		});
	}

	function updateActiveContext() {
		chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
			if (!tabs[0]) return;
			const tabId = tabs[0].id;
			const url = tabs[0].url || '';
			const title = tabs[0].title || '';

			const stored = await new Promise(resolve => {
				chrome.storage.local.get([`activeContact_${tabId}`], res => resolve(res[`activeContact_${tabId}`]));
			});

			let platform = null;
			if (url.includes('whatsapp.com')) platform = 'whatsapp';
			else if (url.includes('discord.com')) platform = 'discord';
			else if (url.includes('chat.google.com')) platform = 'google_chat';
			else if (url.includes('instagram.com')) platform = 'instagram';

			if (platform && els.activeContextSection) {
				els.activeContextSection.style.display = 'flex';
				if (els.activePlatformName) els.activePlatformName.textContent = platform.charAt(0).toUpperCase() + platform.slice(1);

				let contactName = stored ? stored.contactName : title.split('|')[0].split('(')[0].trim();
				if (contactName === 'WhatsApp' || contactName === 'Active Session') {
					// Proactive ping to resolve identity
					chrome.tabs.sendMessage(tabId, { type: 'GET_VISIBLE_CONTACTS' }, (res) => {
						if (chrome.runtime.lastError) return;
						if (res?.success && res.active) {
							if (els.activeContactName) els.activeContactName.textContent = res.active;
							// Update storage so we don't keep pinging
							chrome.storage.local.set({ [`activeContact_${tabId}`]: { platform: 'whatsapp', contactName: res.active, timestamp: Date.now() } });
						}
					});
				}
				if (els.activeContactName) els.activeContactName.textContent = contactName || 'Detecting Chat...';

				if (contactName) {
					const chatKey = `${platform}:${contactName}`;
					const profileKey = `profile_${platform}_${contactName}`;

					chrome.storage.local.get([profileKey, 'disabledChats'], (res) => {
						const prof = res[profileKey];
						const disabledChats = res.disabledChats || [];
						const isLocked = disabledChats.includes(chatKey);

						if (prof && prof.category && els.contactCategorySelect) els.contactCategorySelect.value = prof.category;
						else if (els.contactCategorySelect) els.contactCategorySelect.value = 'other';

						if (els.toggleNoAIZone) {
							els.toggleNoAIZone.checked = isLocked;
							// Add listener if not already added (using a simple flag)
							if (!els.toggleNoAIZone.dataset.listenerAdded) {
								els.toggleNoAIZone.addEventListener('change', () => {
									const activeName = els.activeContactName.textContent;
									const activePlatform = platform;
									const newState = els.toggleNoAIZone.checked;

									chrome.runtime.sendMessage({
										type: 'BLACKLIST_CHAT',
										data: {
											platform: activePlatform,
											conversationId: activeName,
											disabled: newState
										}
									}, (response) => {
										if (chrome.runtime.lastError) return;
										if (response?.success) {
											showNotification(newState ? "Safety Lock engaged" : "Safety Lock released", newState ? "error" : "success");
											if (els.lockBadge) els.lockBadge.classList.toggle('hidden', !newState);
											updateDisabledChatsList(response.list || []);
										}
									});
								});
								els.toggleNoAIZone.dataset.listenerAdded = "true";
							}
						}

						if (els.lockBadge) {
							els.lockBadge.classList.toggle('hidden', !isLocked);
						}
					});
				}
			} else if (els.activeContextSection) {
				els.activeContextSection.style.display = 'none';
			}
		});
	}

	function updateMemoryHighlights() {
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline;

			// Phrases
			if (els.frequentPhrasesList) {
				const phrases = (profile && profile.commonPhrases) ? profile.commonPhrases : [];
				if (phrases.length > 0) {
					els.frequentPhrasesList.innerHTML = phrases.slice(0, 25).map(p =>
						`<span class="phrase-pill interactive" data-val="${p}" data-type="phrase" style="padding-right: 22px; position: relative; margin-right: 4px; margin-bottom: 4px; display: inline-block;">
							<span class="pill-text">${p}</span>
							<span class="remove-mem-btn" data-val="${p}" data-type="phrase" style="position: absolute; right: 4px; top: 50%; transform: translateY(-50%); cursor: pointer; font-size: 14px; line-height: 1; color: var(--error-500); font-weight: bold;">×</span>
						</span>`
					).join('');
				} else {
					els.frequentPhrasesList.innerHTML = '<span class="empty-msg">No phrases in neural cortex.</span>';
				}
			}

			// Emojis
			if (els.commonEmojisList) {
				const emojis = (profile && profile.traits && profile.traits.preferredEmojis) ? profile.traits.preferredEmojis : [];
				if (emojis.length > 0) {
					els.commonEmojisList.innerHTML = emojis.slice(0, 20).map(e =>
						`<span class="emoji-pill interactive" data-val="${e}" data-type="emoji" style="padding-right: 22px; position: relative; margin-right: 4px; margin-bottom: 4px; display: inline-block; font-size: 18px;">
							<span class="pill-text">${e}</span>
							<span class="remove-mem-btn" data-val="${e}" data-type="emoji" style="position: absolute; right: 4px; top: 50%; transform: translateY(-50%); cursor: pointer; font-size: 14px; line-height: 1; color: var(--error-500); font-weight: bold;">×</span>
						</span>`
					).join('');
				} else {
					els.commonEmojisList.innerHTML = '<span class="empty-msg">😊 👍 ...</span>';
				}
			}

			// Attach listeners
			setTimeout(() => {
				// Delete
				document.querySelectorAll('.remove-mem-btn').forEach(btn => {
					btn.onclick = (e) => {
						e.stopPropagation();
						removeFromMemory(btn.dataset.type, btn.dataset.val);
					};
				});

				// Update (Edit)
				document.querySelectorAll('.phrase-pill, .emoji-pill').forEach(pill => {
					pill.onclick = () => {
						const type = pill.dataset.type;
						const oldVal = pill.dataset.val;
						const newVal = prompt(`Edit ${type}:`, oldVal);
						if (newVal && newVal.trim() !== oldVal) {
							updateMemoryItem(type, oldVal, newVal.trim());
						}
					};
				});
			}, 50);
		});
	}

	function updateMemoryItem(type, oldVal, newVal) {
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline;
			if (!profile) return;

			if (type === 'phrase') {
				const idx = profile.commonPhrases.indexOf(oldVal);
				if (idx > -1) profile.commonPhrases[idx] = newVal;
			} else {
				const idx = profile.traits.preferredEmojis.indexOf(oldVal);
				if (idx > -1) profile.traits.preferredEmojis[idx] = newVal;
			}

			chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
				updateMemoryHighlights();
				showNotification('Neural node updated', 'success');
			});
		});
	}

	function removeFromMemory(type, val) {
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline;
			if (!profile) return;

			if (type === 'phrase') {
				profile.commonPhrases = profile.commonPhrases.filter(p => p !== val);
			} else {
				profile.traits.preferredEmojis = profile.traits.preferredEmojis.filter(e => e !== val);
			}

			chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
				updateMemoryHighlights();
				showNotification('Node purged', 'info');
			});
		});
	}

	function addToMemory(type, val) {
		if (!val || !val.trim()) return;
		val = val.trim();
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline || { commonPhrases: [], traits: { preferredEmojis: [] } };
			if (!profile.commonPhrases) profile.commonPhrases = [];
			if (!profile.traits) profile.traits = {};
			if (!profile.traits.preferredEmojis) profile.traits.preferredEmojis = [];

			if (type === 'phrase') {
				if (!profile.commonPhrases.includes(val)) profile.commonPhrases.unshift(val);
			} else {
				if (!profile.traits.preferredEmojis.includes(val)) profile.traits.preferredEmojis.unshift(val);
			}

			chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
				updateMemoryHighlights();
				showNotification('New node mapped', 'success');
			});
		});
	}

	function initMemoryEditors() {
		const phraseEntry = document.getElementById('phraseEntryRow');
		const emojiEntry = document.getElementById('emojiEntryRow');

		// Toggle Rows
		if (els.addPhraseBtn) {
			els.addPhraseBtn.addEventListener('click', () => {
				phraseEntry.classList.toggle('hidden');
				if (!phraseEntry.classList.contains('hidden')) document.getElementById('addPhraseInput').focus();
			});
		}
		if (els.addEmojiBtn) {
			els.addEmojiBtn.addEventListener('click', () => {
				emojiEntry.classList.toggle('hidden');
				if (!emojiEntry.classList.contains('hidden')) document.getElementById('addEmojiInput').focus();
			});
		}

		// Save Logic
		const saveP = document.getElementById('savePhraseBtn');
		const inputP = document.getElementById('addPhraseInput');
		if (saveP && inputP) {
			const triggerP = () => {
				addToMemory('phrase', inputP.value);
				inputP.value = '';
				phraseEntry.classList.add('hidden');
			};
			saveP.onclick = triggerP;
			inputP.onkeypress = (e) => { if (e.key === 'Enter') triggerP(); };
		}

		const saveE = document.getElementById('saveEmojiBtn');
		const inputE = document.getElementById('addEmojiInput');
		if (saveE && inputE) {
			const triggerE = () => {
				addToMemory('emoji', inputE.value);
				inputE.value = '';
				emojiEntry.classList.add('hidden');
			};
			saveE.onclick = triggerE;
			inputE.onkeypress = (e) => { if (e.key === 'Enter') triggerE(); };
		}
	}

	async function initAI() {
		try {
			if (!AIClient) return;
			if (window.PersonaSyncEnvLoader) await window.PersonaSyncEnvLoader.initialize();

			const isConnected = await AIClient.checkConnection();
			if (isConnected) {
				if (els.aiStatus) {
					els.aiStatus.textContent = 'Active';
					const dot = els.aiStatus.previousElementSibling;
					if (dot) dot.classList.add('active');
				}

				let models = await AIClient.getModels();
				if (models && models.length > 0 && els.modelSelect) {
					els.modelSelect.innerHTML = '';

					// Prepend Smart Option
					const smartOpt = document.createElement('option');
					smartOpt.value = 'smart';
					smartOpt.textContent = '✨ Smart (Auto-Switch)';
					els.modelSelect.appendChild(smartOpt);

					models.forEach(m => {
						const opt = document.createElement('option');
						opt.value = m.value;
						opt.textContent = m.name;
						els.modelSelect.appendChild(opt);
					});

					const data = await new Promise(r => chrome.storage.sync.get(['uiPrefs'], res => r(res)));
					if (data.uiPrefs?.selectedModel) els.modelSelect.value = data.uiPrefs.selectedModel;
				}
			} else {
				if (els.aiStatus) els.aiStatus.textContent = 'API Offline';
			}
		} catch (e) {
			console.error('PersonaSync AI: Startup failed', e);
		}
	}

	function updateRiskStatus() {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
			if (chrome.runtime.lastError) {
				console.log('PersonaSync AI: Risk stats not available yet:', chrome.runtime.lastError.message);
				return;
			}
			if (response && response.data) {
				const stats = response.data;
				const total = stats.lastHour?.totalReplies || 0;
				const max = stats.config?.maxRepliesPerHour || 100;
				const perc = Math.round((total / max) * 100);
				if (els.statsAccuracy) els.statsAccuracy.textContent = perc > 85 ? 'HIGH' : 'SAFE';
			}
		});
	}

	// 8. Event Listeners
	if (els.toggleAutoReply) {
		els.toggleAutoReply.addEventListener('change', () => {
			const mode = els.toggleAutoReply.checked ? 'auto-send' : 'manual';
			chrome.storage.sync.set({ approvalMode: mode });
			chrome.runtime.sendMessage({ type: 'SET_APPROVAL_MODE', data: { mode } });
			showNotification(`Replies: ${els.toggleAutoReply.checked ? 'Autonomous' : 'Manual'}`, 'info');
		});
	}

	if (els.styleOverrideSelect) {
		els.styleOverrideSelect.addEventListener('change', () => {
			const toneValEl = document.getElementById('toneVal');
			if (toneValEl) toneValEl.textContent = els.styleOverrideSelect.options[els.styleOverrideSelect.selectedIndex].text;
			saveSettings();
		});
	}

	if (els.testGenerateBtn) {
		els.testGenerateBtn.addEventListener('click', async () => {
			const input = els.testInput.value;
			if (!input) {
				showNotification('Please enter a test message', 'error');
				return;
			}

			// Check if dependencies are available
			if (!AIClient || !PromptEngine) {
				showNotification('AI services not available. Please check extension permissions.', 'error');
				return;
			}

			triggerPulse('info');
			els.testGenerateBtn.disabled = true;
			els.testGenerateBtn.textContent = 'Simulating...';
			if (els.testOutput) {
				els.testOutput.style.display = 'block';
				els.testOutput.textContent = 'Analyzing neural baseline...';
			}

			try {
				const model = els.modelSelect.value;
				const fullPrompt = PromptEngine.buildPrompt({
					personality: els.styleOverrideSelect.value === 'auto' ? "mixed" : els.styleOverrideSelect.value,
					context: "Lab Simulation",
					platformTone: "neutral",
					inputMessage: input
				});

				const reply = await AIClient.generateResponse(model, fullPrompt, {}, "Fallback...");
				if (els.testOutput) {
					els.testOutput.innerHTML = '';
					if (TypingSimulator) {
						await TypingSimulator.type(els.testOutput, reply);
					} else {
						els.testOutput.textContent = reply;
					}
				}
			} catch (e) {
				console.error('PersonaSync AI: Test generation failed', e);
				if (els.testOutput) els.testOutput.textContent = 'Error: ' + e.message;
			} finally {
				els.testGenerateBtn.disabled = false;
				els.testGenerateBtn.textContent = 'Simulate AI Response';
			}
		});
	}

	if (els.syncNowBtn) {
		els.syncNowBtn.addEventListener('click', () => {
			showNotification('Synchronizing intelligence...', 'info');
			chrome.runtime.sendMessage({ type: 'FORCE_SYNC' }, (res) => {
				if (res?.success) showNotification('Identity Synchronized', 'success');
			});
		});
	}

	if (els.calibratePersonalityBtn) {
		els.calibratePersonalityBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm('Calibrate Identity', 'Recalculate your behavioral baseline from all stored history?');
			if (confirmed) {
				showNotification('Neural calibration in progress...', 'info');
				chrome.runtime.sendMessage({ type: 'CALIBRATE_PERSONALITY' }, (res) => {
					if (chrome.runtime.lastError) return;
					if (res?.success) {
						showNotification('Identity calibrated', 'success');
						updateDashStats();
					}
				});
			}
		});
	}

	if (els.tuneContactBtn) {
		els.tuneContactBtn.addEventListener('click', async () => {
			let platform = els.activePlatformName.textContent.toLowerCase();
			let cid = els.activeContactName.textContent;

			if (cid === 'Detecting Chat...' || cid === 'Unknown Contact') {
				// Search for contacts in the tab
				const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
				if (!tab || !tab.url.includes('whatsapp.com')) {
					showNotification('Please open a WhatsApp chat first', 'error');
					return;
				}

				showNotification('Scanning neural interface...', 'info');
				chrome.tabs.sendMessage(tab.id, { type: 'GET_VISIBLE_CONTACTS' }, async (res) => {
					if (chrome.runtime.lastError) return;
					if (res?.success && res.contacts.length > 0) {
						const options = res.contacts.map(c => `<option value="${c}">${c}</option>`).join('');
						const selectedCid = await customConfirm('Neural Selector', `
                            <div style="margin-bottom:12px;">Which identity should we fine-tune?</div>
                            <select id="tuneSelector" class="form-select">${options}</select>
                        `, true);

						if (selectedCid) {
							const finalId = document.getElementById('tuneSelector').value;
							startTuning('whatsapp', finalId);
						}
					} else {
						showNotification('No active chats detected. Try clicking on a chat.', 'error');
					}
				});
			} else {
				const confirmed = await customConfirm('Contact Tuning', `Analyze samples specifically for [${cid}]?`);
				if (confirmed) startTuning(platform, cid);
			}
		});
	}

	async function startTuning(platform, cid) {
		showNotification('Calibrating relationship...', 'info');
		chrome.runtime.sendMessage({ type: 'FORCE_CALIBRATION', data: { platform, conversationId: cid } }, (res) => {
			if (chrome.runtime.lastError) return;
			if (res?.success) {
				showNotification('Relationship tuned', 'success');
				updateActiveContext();
			}
		});
	}

	if (els.contactCategorySelect) {
		els.contactCategorySelect.addEventListener('change', () => {
			const platform = els.activePlatformName.textContent.toLowerCase();
			const cid = els.activeContactName.textContent;
			if (platform && cid) {
				chrome.runtime.sendMessage({ type: 'UPDATE_CONTACT_CATEGORY', data: { platform, conversationId: cid, category: els.contactCategorySelect.value } }, (res) => {
					if (chrome.runtime.lastError) return;
					if (res?.success) showNotification('Context updated', 'success');
				});
			}
		});
	}

	if (els.clearDataBtn) {
		els.clearDataBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm('Factory Reset', 'This will wipe all learned patterns and history. Confirm wipe?');
			if (confirmed) {
				chrome.runtime.sendMessage({ type: 'CLEAR_ALL_DATA' }, (res) => {
					if (chrome.runtime.lastError) return;
					if (res?.success) {
						showNotification('Data purged', 'success');
						setTimeout(() => location.reload(), 500);
					}
				});
			}
		});
	}

	// Import Logic
	if (els.fileUploadTrigger) {
		els.fileUploadTrigger.addEventListener('click', () => els.chatImportFile.click());
	}

	if (els.chatImportFile) {
		els.chatImportFile.addEventListener('change', async (e) => {
			const file = e.target.files[0];
			if (!file) return;

			if (els.fileName) els.fileName.textContent = file.name;

			// Check if WhatsApp parser is available
			if (!window.WhatsAppTxtParser) {
				showNotification('WhatsApp parser not loaded. Please refresh.', 'error');
				return;
			}

			showNotification('Analyzing identity list...', 'info');

			const reader = new FileReader();
			reader.onload = async (event) => {
				const text = event.target.result;
				const parser = new window.WhatsAppTxtParser();

				if (!parser.isValidWhatsAppExport(text)) {
					showNotification('Invalid WhatsApp export format', 'error');
					return;
				}

				const meta = parser.extractMetadata(text);
				if (meta.participants && meta.participants.length > 0) {
					// Helper: Generate consistent gradient based on name
					const getAvatarStyle = (name) => {
						const colors = [
							['#4F46E5', '#9333EA'], // Indigo -> Purple
							['#0EA5E9', '#2563EB'], // Blue -> Royal
							['#10B981', '#059669'], // Emerald -> Green
							['#F59E0B', '#D97706'], // Amber -> Orange
							['#EF4444', '#B91C1C']  // Red -> Dark Red
						];
						let hash = 0;
						for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
						const pair = colors[Math.abs(hash) % colors.length];
						return `background: linear-gradient(135deg, ${pair[0]}, ${pair[1]});`;
					};

					const optionsHtml = meta.participants.map(p => `
                        <div class="identity-option" data-value="${p}">
                            <div class="identity-avatar" style="${getAvatarStyle(p)}">${p.trim().charAt(0).toUpperCase()}</div>
                            <div class="identity-name">${p}</div>
                        </div>
                    `).join('');

					const modalPromise = customConfirm('Neural Identity Selector', `
                        <div style="margin-bottom:12px; font-size:13px; color: var(--neutral-600); text-align:center;">Multiple identities detected in this neural thread. Which patterns define <strong>YOU</strong>?</div>
                        <div class="identity-grid" id="identityGrid">
                            ${optionsHtml}
                        </div>
                        <input type="hidden" id="userImportSelect" value="">
                    `, true);

					// Disable confirm until selection
					if (modal.confirm) modal.confirm.disabled = true;

					setTimeout(() => {
						const grid = document.getElementById('identityGrid');
						if (grid) {
							grid.querySelectorAll('.identity-option').forEach(opt => {
								opt.onclick = () => {
									grid.querySelectorAll('.identity-option').forEach(o => o.classList.remove('active'));
									opt.classList.add('active');
									const val = opt.dataset.value;
									const hiddenInput = document.getElementById('userImportSelect');
									if (hiddenInput) hiddenInput.value = val;
									if (modal.confirm) {
										modal.confirm.disabled = false;
										modal.confirm.style.opacity = '1';
									}
								};
							});
						}
					}, 50);

					const confirmed = await modalPromise;

					if (confirmed) {
						const selected = document.getElementById('userImportSelect').value;
						if (els.importUserName) els.importUserName.value = selected;
						if (els.selectedUserName) els.selectedUserName.textContent = selected;
						if (els.importIdentityLabel) els.importIdentityLabel.style.display = 'block';

						if (els.importChatBtn) els.importChatBtn.disabled = false;
						showNotification(`Behavioral baseline locked: ${selected}`, 'success');
					}
				} else {
					showNotification('Neural data insufficient for participant discovery.', 'error');
					if (els.importChatBtn) els.importChatBtn.disabled = false;
				}
			};
			reader.readAsText(file);
		});
	}


	if (els.importChatBtn) {
		els.importChatBtn.addEventListener('click', () => {
			const file = els.chatImportFile.files[0];
			const userName = els.importUserName.value.trim();
			if (!file || !userName) return;

			// Check if WhatsApp parser is available
			if (!window.WhatsAppTxtParser) {
				showNotification('WhatsApp parser not loaded. Please refresh the extension.', 'error');
				return;
			}

			const progressDiv = document.getElementById('importProgress');
			const statusEl = document.getElementById('importStatus');
			const barEl = document.getElementById('importProgressBar');
			const countEl = document.getElementById('importCount');
			const percEl = document.getElementById('importPercentage');

			progressDiv.classList.remove('hidden');
			els.importChatBtn.disabled = true;

			const reader = new FileReader();
			reader.onload = async (e) => {
				try {
					const text = e.target.result;
					statusEl.textContent = 'Parsing logs...';

					const parser = new window.WhatsAppTxtParser();
					const messages = parser.parse(text, userName);

					// Show preview modal with parsed data
					showImportPreview(messages, userName, text);

					progressDiv.classList.add('hidden');
					els.importChatBtn.disabled = false;
				} catch (error) {
					console.error('PersonaSync AI: Import failed', error);
					showNotification('Import failed: ' + error.message, 'error');
					progressDiv.classList.add('hidden');
					els.importChatBtn.disabled = false;
				}
			};
			reader.onerror = () => {
				showNotification('Failed to read file', 'error');
				progressDiv.classList.add('hidden');
				els.importChatBtn.disabled = false;
			};
			reader.readAsText(file);
		});
	}

	document.querySelectorAll('.platform-tile').forEach(tile => {
		tile.addEventListener('click', () => {
			tile.classList.toggle('active');
			saveSettings();
		});
	});

	if (els.exportBtnAlt) els.exportBtnAlt.addEventListener('click', () => handleExport(true));
	if (els.viewRiskStatsBtn) els.viewRiskStatsBtn.addEventListener('click', () => handleExport(false));

	const handleExport = (encrypted = false) => {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
			if (chrome.runtime.lastError) return;
			if (response?.data) {
				const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				a.download = `identity_report_${Date.now()}.${encrypted ? 'psync' : 'json'}`;
				a.click();
				showNotification('Identity report exported', 'success');
			}
		});
	};

	// Risk Config Listeners
	['maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax'].forEach(id => {
		const el = document.getElementById(id);
		if (el) {
			el.addEventListener('change', () => {
				chrome.runtime.sendMessage({ type: 'UPDATE_RISK_CONFIG', data: { key: id, value: parseInt(el.value) } }, () => {
					if (chrome.runtime.lastError) {
						console.error('Failed to update config:', chrome.runtime.lastError.message);
						return;
					}
					showNotification('Safety limits updated', 'info');
				});
			});
		}
	});

	// 9. Import Preview Modal
	function showImportPreview(messages, userName, rawText) {
		// Create modal overlay
		const overlay = document.createElement('div');
		overlay.id = 'importPreviewModal';
		overlay.style.cssText = `
			position: fixed;
			top: 0;
			left: 0;
			right: 0;
			bottom: 0;
			background: rgba(0, 0, 0, 0.7);
			z-index: 10000;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 20px;
		`;

		// Create modal content
		const modal = document.createElement('div');
		modal.style.cssText = `
			background: white;
			border-radius: 12px;
			max-width: 700px;
			width: 100%;
			max-height: 80vh;
			display: flex;
			flex-direction: column;
			box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
		`;

		// Header
		const header = document.createElement('div');
		header.style.cssText = `
			padding: 20px;
			border-bottom: 1px solid #e5e7eb;
		`;
		header.innerHTML = `
			<h2 style="margin: 0; font-size: 18px; font-weight: 700; color: #111827;">Import Preview</h2>
			<p style="margin: 8px 0 0 0; font-size: 13px; color: #6b7280;">Review parsed data before importing</p>
		`;

		// Stats section
		const stats = document.createElement('div');
		stats.style.cssText = `
			padding: 16px 20px;
			background: #f9fafb;
			border-bottom: 1px solid #e5e7eb;
			display: grid;
			grid-template-columns: repeat(3, 1fr);
			gap: 12px;
		`;

		const totalMessages = messages.length;
		const yourMessages = messages.filter(m => m.sender === userName || m.sender === 'Me').length;
		const otherMessages = totalMessages - yourMessages;

		stats.innerHTML = `
			<div style="text-align: center;">
				<div style="font-size: 24px; font-weight: 700; color: #6366f1;">${totalMessages}</div>
				<div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Total Messages</div>
			</div>
			<div style="text-align: center;">
				<div style="font-size: 24px; font-weight: 700; color: #10b981;">${yourMessages}</div>
				<div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Your Messages</div>
			</div>
			<div style="text-align: center;">
				<div style="font-size: 24px; font-weight: 700; color: #8b5cf6;">${otherMessages}</div>
				<div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Other Messages</div>
			</div>
		`;

		// Content area (scrollable)
		const content = document.createElement('div');
		content.style.cssText = `
			flex: 1;
			overflow-y: auto;
			padding: 20px;
		`;

		if (messages.length === 0) {
			content.innerHTML = `
				<div style="text-align: center; padding: 40px 20px;">
					<div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
					<h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600; color: #ef4444;">No Messages Found</h3>
					<p style="margin: 0; font-size: 13px; color: #6b7280;">The parser couldn't extract any messages from your file.</p>
					<div style="margin-top: 20px; padding: 16px; background: #fef2f2; border-radius: 8px; text-align: left;">
						<p style="margin: 0 0 8px 0; font-size: 12px; font-weight: 600; color: #991b1b;">Possible reasons:</p>
						<ul style="margin: 0; padding-left: 20px; font-size: 12px; color: #7f1d1d;">
							<li>Your name "${userName}" doesn't match the name in the chat</li>
							<li>The file format is not a standard WhatsApp export</li>
							<li>The file is empty or corrupted</li>
						</ul>
					</div>
					<div style="margin-top: 16px; padding: 12px; background: #f3f4f6; border-radius: 6px; font-family: monospace; font-size: 11px; text-align: left; max-height: 200px; overflow-y: auto;">
						<strong>Raw file preview (first 500 chars):</strong><br>
						${rawText.substring(0, 500).replace(/</g, '&lt;').replace(/>/g, '&gt;')}${rawText.length > 500 ? '...' : ''}
					</div>
				</div>
			`;
		} else {
			// Show sample messages
			const sampleSize = Math.min(10, messages.length);
			const samples = messages.slice(0, sampleSize);

			content.innerHTML = `
				<div style="margin-bottom: 16px;">
					<h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #374151;">Sample Messages (${sampleSize} of ${totalMessages})</h3>
				</div>
			`;

			samples.forEach((msg, idx) => {
				const msgDiv = document.createElement('div');
				msgDiv.style.cssText = `
					margin-bottom: 12px;
					padding: 12px;
					background: ${msg.sender === userName || msg.sender === 'Me' ? '#eff6ff' : '#f9fafb'};
					border-left: 3px solid ${msg.sender === userName || msg.sender === 'Me' ? '#3b82f6' : '#9ca3af'};
					border-radius: 6px;
				`;
				msgDiv.innerHTML = `
					<div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
						<span style="font-size: 12px; font-weight: 600; color: #374151;">${msg.sender}</span>
						<span style="font-size: 11px; color: #9ca3af;">${new Date(msg.timestamp).toLocaleString()}</span>
					</div>
					<div style="font-size: 13px; color: #1f2937; word-break: break-word;">${msg.message}</div>
				`;
				content.appendChild(msgDiv);
			});

			if (messages.length > sampleSize) {
				const moreDiv = document.createElement('div');
				moreDiv.style.cssText = `
					text-align: center;
					padding: 12px;
					background: #f3f4f6;
					border-radius: 6px;
					font-size: 12px;
					color: #6b7280;
					font-style: italic;
				`;
				moreDiv.textContent = `... and ${messages.length - sampleSize} more messages`;
				content.appendChild(moreDiv);
			}
		}

		// Footer with actions
		const footer = document.createElement('div');
		footer.style.cssText = `
			padding: 16px 20px;
			border-top: 1px solid #e5e7eb;
			display: flex;
			gap: 12px;
			justify-content: flex-end;
		`;

		const cancelBtn = document.createElement('button');
		cancelBtn.textContent = 'Cancel';
		cancelBtn.className = 'action-btn secondary';
		cancelBtn.style.cssText = `flex: 1; max-width: 120px;`;
		cancelBtn.onclick = () => overlay.remove();

		const importBtn = document.createElement('button');
		importBtn.textContent = messages.length > 0 ? `Import ${messages.length} Messages` : 'Close';
		importBtn.className = 'action-btn primary';
		importBtn.style.cssText = `flex: 1; max-width: 200px;`;
		importBtn.disabled = messages.length === 0;

		if (messages.length > 0) {
			importBtn.onclick = () => {
				overlay.remove();
				// Proceed with actual import
				proceedWithImport(messages);
			};
		} else {
			importBtn.onclick = () => overlay.remove();
		}

		footer.appendChild(cancelBtn);
		footer.appendChild(importBtn);

		// Assemble modal
		modal.appendChild(header);
		modal.appendChild(stats);
		modal.appendChild(content);
		modal.appendChild(footer);
		overlay.appendChild(modal);
		document.body.appendChild(overlay);

		// Close on overlay click
		overlay.addEventListener('click', (e) => {
			if (e.target === overlay) overlay.remove();
		});
	}

	// Function to proceed with actual import
	function proceedWithImport(messages) {
		const progressDiv = document.getElementById('importProgress');
		const statusEl = document.getElementById('importStatus');
		const barEl = document.getElementById('importProgressBar');
		const countEl = document.getElementById('importCount');
		const percEl = document.getElementById('importPercentage');

		progressDiv.classList.remove('hidden');
		statusEl.textContent = 'Uploading to neural DB...';

		chrome.runtime.sendMessage({ type: 'IMPORT_MESSAGES', data: { messages, platform: 'whatsapp' } }, (res) => {
			if (chrome.runtime.lastError) {
				console.error('PersonaSync AI: Import connection error:', chrome.runtime.lastError.message);
				showNotification('Import connection failed. Please reload.', 'error');
				progressDiv.classList.add('hidden');
				if (els.importChatBtn) els.importChatBtn.disabled = false;
				return;
			}
			if (res?.success) {
				showNotification('Import successful!', 'success');
				updateDashStats();
				setTimeout(() => progressDiv.classList.add('hidden'), 2000);
			} else {
				showNotification('Import failed: ' + (res?.error || 'Unknown error'), 'error');
				progressDiv.classList.add('hidden');
			}
			if (els.importChatBtn) els.importChatBtn.disabled = false;
		});

		// Progress animation
		let p = 0;
		const interval = setInterval(() => {
			p += 5;
			if (p > 100) {
				clearInterval(interval);
				return;
			}
			barEl.style.width = p + '%';
			percEl.textContent = p + '%';
			countEl.textContent = Math.round(messages.length * (p / 100)) + ' messages';
		}, 50);
	}

	// Voice Mode Listeners
	function updateSocialMetrics() {
		chrome.runtime.sendMessage({ type: 'GET_SOCIAL_METRICS' }, (res) => {
			if (chrome.runtime.lastError) return;
			if (res?.success && res.data) {
				const { consistencyScore, badges, insufficientData } = res.data;

				if (insufficientData) {
					if (els.consistencyScoreVal) els.consistencyScoreVal.textContent = '--%';
					return;
				}

				// Update Score
				if (els.consistencyScoreVal) {
					animateValue(els.consistencyScoreVal, 0, consistencyScore, 1000, '%');
				}
				if (els.consistencyBar) {
					els.consistencyBar.style.width = `${consistencyScore}%`;
				}

				// Update Badges
				if (els.badgeContainer) {
					els.badgeContainer.innerHTML = '';

					if (badges.length === 0) {
						els.badgeContainer.innerHTML = '<span style="font-size: 10px; opacity: 0.6; font-style: italic;">No badges earned yet. Keep messaging!</span>';
					} else {
						badges.forEach(badge => {
							const badgeEl = document.createElement('div');
							badgeEl.style.cssText = `
								background: var(--primary-50);
								color: var(--primary-700);
								padding: 4px 10px;
								border-radius: 20px;
								display: flex;
								align-items: center;
								gap: 6px;
								font-size: 10px;
								font-weight: 700;
								border: 1px solid var(--primary-100);
								cursor: help;
								transition: all 0.2s;
							`;
							badgeEl.title = badge.description;
							badgeEl.innerHTML = `<span>${badge.icon}</span><span>${badge.name}</span>`;
							els.badgeContainer.appendChild(badgeEl);
						});
					}
				}
			}
		});
	}

	function animateValue(obj, start, end, duration, suffix = '') {
		let startTimestamp = null;
		const step = (timestamp) => {
			if (!startTimestamp) startTimestamp = timestamp;
			const progress = Math.min((timestamp - startTimestamp) / duration, 1);
			obj.innerHTML = Math.floor(progress * (end - start) + start) + suffix;
			if (progress < 1) {
				window.requestAnimationFrame(step);
			}
		};
		window.requestAnimationFrame(step);
	}

	if (els.voiceConceptInfo) {
		els.voiceConceptInfo.addEventListener('click', () => {
			customAlert("Identity Concepts", `
                <div style="text-align:left; font-size:13px; line-height:1.5;">
                    <div style="margin-bottom:12px; padding:10px; background:var(--primary-50); border-radius:8px;">
                        <strong style="color:var(--primary-700);">👤 Personal Mode</strong><br>
                        AI behaves like <strong>YOU</strong>. It uses your learned patterns, phrases, and emojis from your own history to simulate your unique personality.
                    </div>
                    <div style="padding:10px; background:var(--secondary-50); border-radius:8px;">
                        <strong style="color:var(--secondary-700);">👥 Team Mode</strong><br>
                        AI behaves like a <strong>ROLE</strong> (e.g., Support, Sales). Use this for business chats where you want a professional persona rather than your personal style.
                    </div>
                    <div style="margin-top:12px; font-size:11px; color:#666; font-style:italic;">
                        * You can switch modes instantly depending on who you are chatting with!
                    </div>
                </div>
            `);
		});
	}

	if (els.modePersonalBtn) {
		els.modePersonalBtn.addEventListener('click', () => {
			updateVoiceState(false);
			chrome.storage.sync.get(['uiPrefs'], (res) => {
				const prefs = res.uiPrefs || {};
				prefs.activeVoice = 'personal';
				chrome.storage.sync.set({ uiPrefs: prefs });
				showNotification("Switched to Personal Voice", "info");
			});
		});
	}

	if (els.modeTeamBtn) {
		els.modeTeamBtn.addEventListener('click', () => {
			const currentRole = els.teamRoleSelect.value || 'support';
			updateVoiceState(true, currentRole);
			chrome.storage.sync.get(['uiPrefs'], (res) => {
				const prefs = res.uiPrefs || {};
				prefs.activeVoice = `team:${currentRole}`;
				chrome.storage.sync.set({ uiPrefs: prefs });
				showNotification(`Switched to Team Voice: ${currentRole}`, "info");
			});
		});
	}

	if (els.teamRoleSelect) {
		els.teamRoleSelect.addEventListener('change', () => {
			const role = els.teamRoleSelect.value;
			if (!role) return;

			chrome.storage.sync.get(['uiPrefs'], (res) => {
				const prefs = res.uiPrefs || {};
				prefs.activeVoice = `team:${role}`;
				chrome.storage.sync.set({ uiPrefs: prefs });
				showNotification(`Active Role: ${role}`, "success");
			});
		});
	}

	if (els.importTeamRoleBtn) {
		els.importTeamRoleBtn.addEventListener('click', async () => {
			const roleName = prompt("Enter a name for this role (e.g., 'Intern', 'Legal'):");
			if (!roleName) return;
			const safeRole = roleName.toLowerCase().replace(/[^a-z0-9]/g, '');

			const confirmed = await customConfirm(`Import Role: ${roleName}`, `
                <div style="margin-bottom:8px;">Paste the PS-STYLE code for this role:</div>
                <textarea id="importRoleInput" placeholder="PS-STYLE-..." style="width:100%; height:80px; font-size:10px; padding:8px; border-radius:6px; border:1px solid #ccc;"></textarea>
             `, true);

			if (confirmed) {
				const input = document.getElementById('importRoleInput');
				const code = input ? input.value.trim() : '';

				if (!code.startsWith('PS-STYLE-')) {
					showNotification("Invalid code", "error");
					return;
				}

				try {
					const b64 = code.replace('PS-STYLE-', '');
					const json = decodeURIComponent(escape(atob(b64)));
					const profile = JSON.parse(json);

					chrome.storage.local.get(['PersonaSyncTeamProfiles'], (res) => {
						const profiles = res.PersonaSyncTeamProfiles || {};
						profiles[safeRole] = profile;

						chrome.storage.local.set({ PersonaSyncTeamProfiles: profiles }, () => {
							showNotification(`Role '${roleName}' imported!`, "success");
							loadSettings();
						});
					});

				} catch (e) {
					console.error(e);
					showNotification("Failed to import role", "error");
				}
			}
		});
	}

	if (els.togglePersonalityLock) {
		els.togglePersonalityLock.addEventListener('change', () => {
			const locked = els.togglePersonalityLock.checked;
			chrome.runtime.sendMessage({
				type: 'TOGGLE_PERSONALITY_LOCK',
				data: { locked }
			}, (res) => {
				if (res?.success) {
					showNotification(locked ? "Personality Locked" : "Personality Unlocked", locked ? "error" : "success");
					triggerPulse(locked ? 'error' : 'success');
				}
			});
		});
	}

	if (els.resetPersonalityBtn) {
		els.resetPersonalityBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm("Purge Personality?", `
				This will delete all learned personality profiles. Your AI will start learning your style from scratch.
				<br><br><b style="color:var(--error-600)">This cannot be undone.</b>
			`);

			if (confirmed) {
				chrome.runtime.sendMessage({ type: 'RESET_PERSONALITY' }, (res) => {
					if (res?.success) {
						showNotification("Personality Reset Successful", "success");
						triggerPulse('success');
						loadSettings();
					} else {
						showNotification("Reset failed: " + (res?.error || "Unknown"), "error");
					}
				});
			}
		});
	}

	if (els.forgetContactBtn) {
		els.forgetContactBtn.addEventListener('click', async () => {
			const activeName = els.activeContactName.textContent;
			if (!activeName || activeName === 'Chat detected') return;

			const confirmed = await customConfirm(`Forget ${activeName}?`, `
				This will wipe all stored chat history and the personality profile associated with this contact.
				<br><br><b style="color:var(--error-600)">This cannot be undone.</b>
			`);

			if (confirmed) {
				const platform = els.activePlatformName.textContent.toLowerCase();
				chrome.runtime.sendMessage({
					type: 'FORGET_CONVERSATION',
					data: { platform, conversationId: activeName }
				}, (res) => {
					if (res?.success) {
						showNotification("Conversation Forgotten", "success");
						triggerPulse('success');
						updateActiveContext();
					}
				});
			}
		});
	}

	const saveMemorySettings = () => {
		const data = {
			retentionDays: parseInt(els.retentionDaysSelect.value),
			maxCount: parseInt(els.memoryCapacitySelect.value)
		};
		chrome.runtime.sendMessage({ type: 'UPDATE_MEMORY_SETTINGS', data }, (res) => {
			if (res?.success) {
				showNotification("Memory Settings Updated", "success");
			}
		});
	};

	if (els.retentionDaysSelect) els.retentionDaysSelect.addEventListener('change', saveMemorySettings);
	if (els.memoryCapacitySelect) els.memoryCapacitySelect.addEventListener('change', saveMemorySettings);

	// 10. Startup
	loadSettings();
	initMemoryEditors();
	initAI();
	} catch (e) {
		console.error('PersonaSync AI: Popup crashed during initialization', e);
		try {
			document.body.innerHTML = `
				<div style="width:420px;height:600px;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,-apple-system,sans-serif;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);box-sizing:border-box;">
					<div style="width:100%;background:rgba(255,255,255,0.85);border-radius:16px;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,0.2);border:1px solid rgba(255,255,255,0.35);">
						<div style="font-weight:800;font-size:16px;color:#0f172a;margin-bottom:8px;">Popup failed to load</div>
						<div style="font-size:12px;color:#475569;line-height:1.4;margin-bottom:12px;">PersonaSync UI crashed during startup. Copy the error below and send it to the developer.</div>
						<pre style="white-space:pre-wrap;word-break:break-word;font-size:11px;line-height:1.3;background:#0b1220;color:#e5e7eb;padding:12px;border-radius:12px;max-height:320px;overflow:auto;">${(e && (e.stack || e.message)) ? String(e.stack || e.message).replace(/</g,'&lt;').replace(/>/g,'&gt;') : 'Unknown error'}</pre>
						<div style="display:flex;gap:8px;margin-top:12px;">
							<button id="psReloadBtn" style="flex:1;border:none;border-radius:12px;padding:10px 12px;font-weight:800;background:linear-gradient(135deg,#4F46E5,#8B5CF6);color:white;cursor:pointer;">Reload Popup</button>
							<button id="psResetOnboardBtn" style="flex:1;border:1px solid rgba(0,0,0,0.12);border-radius:12px;padding:10px 12px;font-weight:800;background:rgba(255,255,255,0.9);color:#0f172a;cursor:pointer;">Reset Onboarding</button>
						</div>
					</div>
				</div>
			`;

			const reloadBtn = document.getElementById('psReloadBtn');
			if (reloadBtn) reloadBtn.onclick = () => window.location.reload();

			const resetBtn = document.getElementById('psResetOnboardBtn');
			if (resetBtn) {
				resetBtn.onclick = () => {
					chrome.storage.local.set({ onboardingComplete: false }, () => {
						window.location.href = 'onboarding.html';
					});
				};
			}
		} catch (_) {
			// ignore
		}
	}
});

const notificationStyles = `
    .notification-container { position: fixed; top: 12px; right: 12px; z-index: 9999; display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
    .notification { background: white; padding: 10px 16px; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); font-size: 13px; font-weight: 700; transform: translateX(120%); transition: 0.3s cubic-bezier(1,-0.04, 0, 1.13); border-left: 4px solid var(--primary-600); min-width: 180px; }
    .notification.show { transform: translateX(0); }
    .notification-success { border-left-color: var(--success-600); }
    .notification-error { border-left-color: var(--error-600); }
`;
const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet);
