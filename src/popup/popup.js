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
					if (chrome.runtime.lastError) {
						console.error('Failed to remove exclusion:', chrome.runtime.lastError.message);
						showNotification('Failed to remove exclusion', 'error');
						return;
					}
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

			// Phrases
			if (els.frequentPhrasesList) {
				const phrases = (profile && profile.commonPhrases) ? profile.commonPhrases : [];
				if (phrases.length > 0) {
					els.frequentPhrasesList.innerHTML = phrases.slice(0, 20).map(p =>
						`<span class="phrase-pill interactive" style="padding-right: 22px; position: relative; margin-right: 4px; margin-bottom: 4px; display: inline-block;">${p} <span class="remove-mem-btn" data-val="${p}" data-type="phrase" style="position: absolute; right: 4px; top: 50%; transform: translateY(-50%); cursor: pointer; opacity: 0.6; font-size: 14px; line-height: 1; color: #666;">×</span></span>`
					).join('');
				} else {
					els.frequentPhrasesList.innerHTML = '<span class="empty-msg">No phrases saved.</span>';
				}
			}

			// Emojis
			if (els.commonEmojisList) {
				const emojis = (profile && profile.traits && profile.traits.preferredEmojis) ? profile.traits.preferredEmojis : [];
				if (emojis.length > 0) {
					els.commonEmojisList.innerHTML = emojis.slice(0, 15).map(e =>
						`<span class="emoji-pill interactive" style="padding-right: 22px; position: relative; margin-right: 4px; margin-bottom: 4px; display: inline-block;">${e} <span class="remove-mem-btn" data-val="${e}" data-type="emoji" style="position: absolute; right: 4px; top: 50%; transform: translateY(-50%); cursor: pointer; opacity: 0.6; font-size: 14px; line-height: 1; color: #666;">×</span></span>`
					).join('');
				} else {
					els.commonEmojisList.innerHTML = '<span class="empty-msg">No emojis saved.</span>';
				}
			}

			// Attach listeners to new elements
			setTimeout(() => {
				document.querySelectorAll('.remove-mem-btn').forEach(btn => {
					btn.onclick = (e) => {
						e.stopPropagation();
						// Handle special characters in data attributes securely
						removeFromMemory(e.target.dataset.type, e.target.getAttribute('data-val'));
					};
				});
			}, 50);
		});
	}

	function removeFromMemory(type, val) {
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline;
			if (!profile) return;

			if (type === 'phrase') {
				if (profile.commonPhrases) {
					profile.commonPhrases = profile.commonPhrases.filter(p => p !== val);
				}
			} else if (type === 'emoji') {
				if (profile.traits && profile.traits.preferredEmojis) {
					profile.traits.preferredEmojis = profile.traits.preferredEmojis.filter(e => e !== val);
				}
			}

			chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
				updateMemoryHighlights();
				showNotification('Removed from memory', 'info');
			});
		});
	}

	function addToMemory(type, val) {
		if (!val || !val.trim()) return;
		val = val.trim();
		chrome.storage.local.get(['PersonaSyncGlobalBaseline'], (res) => {
			const profile = res.PersonaSyncGlobalBaseline || { commonPhrases: [], traits: { preferredEmojis: [] } };
			// Ensure structure exists
			if (!profile.commonPhrases) profile.commonPhrases = [];
			if (!profile.traits) profile.traits = {};
			if (!profile.traits.preferredEmojis) profile.traits.preferredEmojis = [];

			if (type === 'phrase') {
				if (!profile.commonPhrases.includes(val)) {
					profile.commonPhrases.unshift(val);
				}
			} else if (type === 'emoji') {
				if (!profile.traits.preferredEmojis.includes(val)) {
					profile.traits.preferredEmojis.unshift(val);
				}
			}

			chrome.storage.local.set({ PersonaSyncGlobalBaseline: profile }, () => {
				updateMemoryHighlights();
				showNotification('Added to memory', 'success');
			});
		});
	}

	function initMemoryEditors() {
		const addPBtn = document.getElementById('addPhraseBtn');
		const addPInput = document.getElementById('addPhraseInput');
		if (addPBtn && addPInput) {
			addPBtn.addEventListener('click', () => {
				addToMemory('phrase', addPInput.value);
				addPInput.value = '';
			});
			addPInput.addEventListener('keypress', (e) => {
				if (e.key === 'Enter') {
					addToMemory('phrase', addPInput.value);
					addPInput.value = '';
				}
			});
		}

		const addEBtn = document.getElementById('addEmojiBtn');
		const addEInput = document.getElementById('addEmojiInput');
		if (addEBtn && addEInput) {
			addEBtn.addEventListener('click', () => {
				addToMemory('emoji', addEInput.value);
				addEInput.value = '';
			});
			addEInput.addEventListener('keypress', (e) => {
				if (e.key === 'Enter') {
					addToMemory('emoji', addEInput.value);
					addEInput.value = '';
				}
			});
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

	// 10. Startup
	loadSettings();
	initMemoryEditors();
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
