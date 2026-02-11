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
	// 1. Element Mapping
	const ids = [
		'toggleAutoSync', 'togglePrivacyShield', 'toggleAutoReply', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'clearDataBtn', 'testGenerateBtn', 'testInput', 'testOutput', 'aiStatus',
		'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn',
		'styleOverrideSelect', 'emojiIntensity', 'responseSpeed', 'calibratePersonalityBtn', 'disabledChatsList',
		'activeContextSection', 'activeContactName', 'activePlatformName', 'tuneContactBtn', 'modelSelect',
		'maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit', 'contactCategorySelect',
		'frequentPhrasesList', 'commonEmojisList',
		'statsMessages', 'statsReplies', 'statsAccuracy',
		'importUserName', 'chatImportFile', 'importChatBtn', 'fileUploadTrigger', 'fileName'
	];

	const els = {};
	ids.forEach(id => {
		const el = document.getElementById(id);
		if (el) els[id] = el;
	});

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

	const customConfirm = (title, message) => {
		return new Promise((resolve) => {
			if (modal.title) modal.title.textContent = title;
			if (modal.body) modal.body.textContent = message;
			if (modal.overlay) modal.overlay.classList.add('active');
			modal.resolve = resolve;
		});
	};

	if (modal.confirm) modal.confirm.addEventListener('click', () => {
		if (modal.overlay) modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(true);
	});

	if (modal.cancel) modal.cancel.addEventListener('click', () => {
		if (modal.overlay) modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(false);
	});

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

	// 6. Settings Persistence & UI Load
	function loadSettings() {
		chrome.storage.sync.get(['uiPrefs', 'approvalMode'], (res) => {
			const DEFAULTS = {
				autoSync: true,
				styleOverride: 'auto',
				emojiIntensity: 50,
				responseSpeed: 50,
				selectedModel: '',
				platforms: { whatsapp: true, discord: true, google_chat: false, instagram: false }
			};

			const prefs = res.uiPrefs || DEFAULTS;
			const approvalMode = res.approvalMode || 'auto-send';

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
		});

		chrome.storage.local.get(['privacyEnabled', 'dataCollectionEnabled', 'disabledChats', 'PersonaSyncRiskConfig'], (res) => {
			if (els.toggleMasterSwitch) els.toggleMasterSwitch.checked = res.privacyEnabled !== false;
			if (els.toggleDataCollection) els.toggleDataCollection.checked = res.dataCollectionEnabled !== false;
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
	}

	function saveSettings() {
		const prefs = {
			styleOverride: els.styleOverrideSelect ? els.styleOverrideSelect.value : 'auto',
			emojiIntensity: els.emojiIntensity ? parseInt(els.emojiIntensity.value) : 50,
			responseSpeed: els.responseSpeed ? parseInt(els.responseSpeed.value) : 50,
			selectedModel: els.modelSelect ? els.modelSelect.value : '',
			platforms: {}
		};

		document.querySelectorAll('.platform-tile').forEach(tile => {
			prefs.platforms[tile.dataset.platform] = tile.classList.contains('active');
		});

		chrome.storage.sync.set({ uiPrefs: prefs });
		showNotification('Baseline Profile Saved', 'success');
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
				if (contactName === 'WhatsApp') contactName = 'Active Session';
				if (els.activeContactName) els.activeContactName.textContent = contactName || 'Unknown Contact';

				if (contactName) {
					const profileKey = `profile_${platform}_${contactName}`;
					chrome.storage.local.get([profileKey], (res) => {
						const prof = res[profileKey];
						if (prof && prof.category && els.contactCategorySelect) els.contactCategorySelect.value = prof.category;
						else if (els.contactCategorySelect) els.contactCategorySelect.value = 'other';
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
			if (!profile) return;

			if (els.frequentPhrasesList) {
				const phrases = profile.commonPhrases || [];
				if (phrases.length > 0) {
					els.frequentPhrasesList.innerHTML = phrases.slice(0, 6).map(p =>
						`<span class="phrase-pill">${p}</span>`
					).join('');
				}
			}

			if (els.commonEmojisList) {
				const emojis = (profile.traits && profile.traits.preferredEmojis) ? profile.traits.preferredEmojis : [];
				if (emojis.length > 0) {
					els.commonEmojisList.innerHTML = emojis.slice(0, 8).map(e =>
						`<span class="emoji-pill">${e}</span>`
					).join('');
				}
			}
		});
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
			if (response && response.data) {
				const stats = response.data;
				const total = stats.lastHour.totalReplies || 0;
				const max = stats.config.maxRepliesPerHour || 100;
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
			const platform = els.activePlatformName.textContent.toLowerCase();
			const cid = els.activeContactName.textContent;
			const confirmed = await customConfirm('Contact Tuning', `Analyze samples specifically for [${cid}]?`);
			if (confirmed) {
				showNotification('Calibrating relationship...', 'info');
				chrome.runtime.sendMessage({ type: 'FORCE_CALIBRATION', data: { platform, conversationId: cid } }, (res) => {
					if (res?.success) showNotification('Relationship tuned', 'success');
				});
			}
		});
	}

	if (els.contactCategorySelect) {
		els.contactCategorySelect.addEventListener('change', () => {
			const platform = els.activePlatformName.textContent.toLowerCase();
			const cid = els.activeContactName.textContent;
			if (platform && cid) {
				chrome.runtime.sendMessage({ type: 'UPDATE_CONTACT_CATEGORY', data: { platform, conversationId: cid, category: els.contactCategorySelect.value } }, (res) => {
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
		els.chatImportFile.addEventListener('change', (e) => {
			const file = e.target.files[0];
			if (file && els.fileName) {
				els.fileName.textContent = file.name;
				els.importChatBtn.disabled = !els.importUserName.value.trim();
			}
		});
	}

	if (els.importUserName) {
		els.importUserName.addEventListener('input', () => {
			els.importChatBtn.disabled = !els.importUserName.value.trim() || !els.chatImportFile.files[0];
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
					if (messages.length === 0) {
						showNotification('No matching messages found', 'error');
						progressDiv.classList.add('hidden');
						els.importChatBtn.disabled = false;
						return;
					}

					statusEl.textContent = 'Uploading to neural DB...';
					chrome.runtime.sendMessage({ type: 'IMPORT_MESSAGES', data: { messages, platform: 'whatsapp' } }, (res) => {
						if (res?.success) {
							showNotification('Import successful!', 'success');
							updateDashStats();
							setTimeout(() => progressDiv.classList.add('hidden'), 2000);
						} else {
							showNotification('Import failed', 'error');
						}
						els.importChatBtn.disabled = false;
					});

					// Fast mock animation for feedback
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
					showNotification('Safety limits updated', 'info');
				});
			});
		}
	});

	// 9. Startup
	loadSettings();
	initAI();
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
