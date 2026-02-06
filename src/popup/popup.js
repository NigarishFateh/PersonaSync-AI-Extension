// Services are loaded via script tags in popup.html
const AIClient = window.PersonaSyncAIClient ? new window.PersonaSyncAIClient() : null;
const PromptEngine = window.PersonaSyncPromptManager;
const TypingSimulator = window.PersonaSyncTypingSimulator;

document.addEventListener('DOMContentLoaded', async () => {
	const ids = [
		'toggleAutoSync', 'togglePrivacyShield', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'clearDataBtn', 'modelSelect', 'testGenerateBtn', 'testInput', 'testOutput', 'ollamaStatus',
		'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn',
		'styleOverrideSelect', 'emojiIntensity', 'responseSpeed', 'calibratePersonalityBtn', 'disabledChatsList',
		'activeContextSection', 'activeContactName', 'activePlatformName', 'tuneContactBtn'
	];

	const els = {};
	ids.forEach(id => { els[id] = document.getElementById(id); });

	// Custom Modal Logic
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
			modal.title.textContent = title;
			modal.body.textContent = message;
			modal.overlay.classList.add('active');
			modal.resolve = resolve;
		});
	};

	modal.confirm.addEventListener('click', () => {
		modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(true);
	});

	modal.cancel.addEventListener('click', () => {
		modal.overlay.classList.remove('active');
		if (modal.resolve) modal.resolve(false);
	});

	// Initialize UI
	function loadSettings() {
		chrome.storage.sync.get(['uiPrefs', 'approvalMode'], (res) => {
			const DEFAULTS = {
				autoSync: true,
				privacyShield: true,
				approvalMode: 'auto-send',
				status: 'Active',
				selectedModel: '',
				platforms: {
					whatsapp: true,
					discord: true,
					google_chat: false,
					instagram: false
				}
			};

			const prefs = res.uiPrefs || DEFAULTS;
			const approvalMode = res.approvalMode || DEFAULTS.approvalMode;

			if (els.toggleAutoSync) els.toggleAutoSync.checked = !!prefs.autoSync;
			if (els.togglePrivacyShield) els.togglePrivacyShield.checked = !!prefs.privacyShield;

			if (els.approvalModeSelect) {
				els.approvalModeSelect.value = approvalMode;
			}

			// Personalization
			if (els.styleOverrideSelect) els.styleOverrideSelect.value = prefs.styleOverride || 'auto';
			if (els.emojiIntensity) {
				els.emojiIntensity.value = prefs.emojiIntensity || 50;
				document.getElementById('emojiIntensityVal').textContent = `${els.emojiIntensity.value}%`;
			}
			if (els.responseSpeed) {
				els.responseSpeed.value = prefs.responseSpeed || 50;
				document.getElementById('responseSpeedVal').textContent = `${els.responseSpeed.value}%`;
			}

			if (prefs.selectedModel && els.modelSelect) {
				els.modelSelect.value = prefs.selectedModel;
			}

			// Update platform cards
			const platformCards = document.querySelectorAll('.platform-card');
			platformCards.forEach(card => {
				const platform = card.dataset.platform;
				const isActive = prefs.platforms && prefs.platforms[platform];
				const statusText = card.querySelector('.platform-status .status-text');
				if (isActive) {
					card.classList.add('active');
					if (statusText) statusText.textContent = 'Active';
				} else {
					card.classList.remove('active');
					if (statusText) statusText.textContent = 'Inactive';
				}
			});
		});

		chrome.storage.local.get(['privacyEnabled', 'dataCollectionEnabled'], (res) => {
			if (els.toggleMasterSwitch) {
				els.toggleMasterSwitch.checked = res.privacyEnabled !== false;
			}
			if (els.toggleDataCollection) {
				els.toggleDataCollection.checked = res.dataCollectionEnabled !== false;
			}
		});

		chrome.storage.local.get(['PersonaSyncRiskConfig'], (res) => {
			const config = res.PersonaSyncRiskConfig || {};
			const mapping = {
				maxRepliesPerHour: 20,
				randomDelayMin: 2000,
				randomDelayMax: 8000,
				nonReplyChance: 10,
				perConversationLimit: 5
			};

			Object.keys(mapping).forEach(key => {
				const el = document.getElementById(key);
				if (el) {
					let val = config[key];
					if (key === 'nonReplyChance') val = (val !== undefined ? val : 0.1) * 100;
					else val = val !== undefined ? val : mapping[key];
					el.value = val;
				}
			});
		});

		chrome.storage.local.get(['disabledChats'], (res) => {
			updateDisabledChatsList(res.disabledChats || []);
		});

		updateActiveContext();
		updateRiskStatus();
		setInterval(updateRiskStatus, 5000);
	}

	function updateDisabledChatsList(list) {
		if (!els.disabledChatsList) return;
		if (list.length === 0) {
			els.disabledChatsList.textContent = 'No conversations disabled';
			return;
		}

		els.disabledChatsList.innerHTML = '';
		list.forEach(key => {
			const tag = document.createElement('div');
			tag.style.cssText = 'display: inline-flex; align-items: center; background: var(--bg-tertiary); border: 1px solid var(--border-color); padding: 4px 8px; border-radius: 4px; margin: 2px; font-size: 10px;';

			const platform = key.split(':')[0];
			const id = key.split(':')[1];

			tag.innerHTML = `
				<span style="opacity: 0.6; margin-right: 4px;">${platform}:</span>
				<span>${id}</span>
				<span class="remove-blacklist" data-key="${key}" style="margin-left: 8px; cursor: pointer; color: var(--danger);">dims;</span>
			`;

			tag.querySelector('.remove-blacklist').addEventListener('click', () => {
				chrome.runtime.sendMessage({ type: 'BLACKLIST_CHAT', data: { platform, conversationId: id, disabled: false } }, (res) => {
					updateDisabledChatsList(res.list || []);
				});
			});

			els.disabledChatsList.appendChild(tag);
		});
	}

	function saveSettings() {
		const prefs = {
			autoSync: els.toggleAutoSync ? !!els.toggleAutoSync.checked : true,
			privacyShield: els.togglePrivacyShield ? !!els.togglePrivacyShield.checked : true,
			styleOverride: els.styleOverrideSelect ? els.styleOverrideSelect.value : 'auto',
			emojiIntensity: els.emojiIntensity ? parseInt(els.emojiIntensity.value) : 50,
			responseSpeed: els.responseSpeed ? parseInt(els.responseSpeed.value) : 50,
			status: 'Active',
			selectedModel: els.modelSelect ? els.modelSelect.value : '',
			platforms: {}
		};

		const platformCards = document.querySelectorAll('.platform-card');
		platformCards.forEach(card => {
			const platform = card.dataset.platform;
			prefs.platforms[platform] = card.classList.contains('active');
		});

		const approvalMode = els.approvalModeSelect ? els.approvalModeSelect.value : 'auto-send';
		chrome.storage.sync.set({ uiPrefs: prefs, approvalMode: approvalMode });

		// Update speed labels
		if (els.emojiIntensity) document.getElementById('emojiIntensityVal').textContent = `${els.emojiIntensity.value}%`;
		if (els.responseSpeed) document.getElementById('responseSpeedVal').textContent = `${els.responseSpeed.value}%`;
	}

	// Tab Switching Logic
	const tabHome = document.getElementById('tabHome');
	const tabSettings = document.getElementById('tabSettings');
	const viewHome = document.getElementById('home-view');
	const viewSettings = document.getElementById('settings-view');

	if (tabHome && tabSettings && viewHome && viewSettings) {
		tabHome.addEventListener('click', () => {
			tabHome.classList.add('active');
			tabSettings.classList.remove('active');
			viewHome.classList.add('active');
			viewSettings.classList.remove('active');
		});

		tabSettings.addEventListener('click', () => {
			tabSettings.classList.add('active');
			tabHome.classList.remove('active');
			viewSettings.classList.add('active');
			viewHome.classList.remove('active');
		});
	}

	function updateActiveContext() {
		chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
			if (!tabs[0]) return;
			const url = tabs[0].url || '';
			const title = tabs[0].title || '';

			let platform = null;
			if (url.includes('whatsapp.com')) platform = 'WhatsApp';
			else if (url.includes('discord.com')) platform = 'Discord';
			else if (url.includes('chat.google.com')) platform = 'Google Chat';
			else if (url.includes('instagram.com')) platform = 'Instagram';

			if (platform && els.activeContextSection) {
				els.activeContextSection.style.display = 'block';
				els.activePlatformName.textContent = platform;
				// Extract contact name from title if possible
				let contactName = title.split('|')[0].split('(')[0].trim();
				if (contactName === 'WhatsApp') contactName = 'Active Web Session';
				els.activeContactName.textContent = contactName || 'Unknown Contact';
			} else if (els.activeContextSection) {
				els.activeContextSection.style.display = 'none';
			}
		});
	}

	if (els.tuneContactBtn) {
		els.tuneContactBtn.addEventListener('click', () => {
			customConfirm('🎯 Personality Tuning', 'Would you like to force a re-calibration for this specific contact? This will overwrite the current learned style with fresh analysis.')
				.then(confirmed => {
					if (confirmed) {
						chrome.runtime.sendMessage({ type: 'FORCE_CALIBRATION' }, (res) => {
							if (res.success) alert('Tuning complete. New personality model applied.');
						});
					}
				});
		});
	}

	function updateRiskStatus() {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
			if (response && response.data) {
				const stats = response.data;
				const totalReplies = stats.lastHour.totalReplies || 0;
				const maxLimit = stats.config.maxRepliesPerHour || 20;
				const percentage = Math.round((totalReplies / maxLimit) * 100);
				const riskLevel = percentage > 90 ? 'HIGH ⚠️' : percentage > 70 ? 'MEDIUM ⚠️' : 'LOW ✅';

				const statusEl = document.getElementById('riskStatusText');
				if (statusEl) {
					statusEl.textContent = `Risk Level: ${riskLevel} • Replies: ${totalReplies}/${maxLimit} (${percentage}%)`;
				}
			}
		});
	}

	async function initAI() {
		const isConnected = await OllamaService.checkConnection();
		if (isConnected) {
			els.ollamaStatus.textContent = 'Ready';
			els.ollamaStatus.parentElement.querySelector('.status-dot').style.background = 'var(--success)';

			try {
				const models = await OllamaService.getModels();
				const currentSelection = els.modelSelect.value;
				els.modelSelect.innerHTML = '<option value="" disabled>Select Model</option>';

				models.forEach(m => {
					const opt = document.createElement('option');
					opt.value = m.name;
					opt.textContent = m.name;
					els.modelSelect.appendChild(opt);
				});

				if (currentSelection && models.some(m => m.name === currentSelection)) {
					els.modelSelect.value = currentSelection;
				} else if (models.length > 0) {
					const preferred = models.find(m => m.name.includes('mistral') || m.name.includes('phi'));
					els.modelSelect.value = preferred ? preferred.name : models[0].name;
					saveSettings();
				}
			} catch (e) {
				console.error("Error fetching models", e);
			}
		} else {
			els.ollamaStatus.textContent = 'Offline';
			els.ollamaStatus.parentElement.querySelector('.status-dot').style.background = 'var(--danger)';
		}
	}

	// Config Listeners
	['toggleAutoSync', 'togglePrivacyShield', 'approvalModeSelect', 'modelSelect', 'styleOverrideSelect'].forEach(id => {
		if (els[id]) els[id].addEventListener('change', saveSettings);
	});

	['emojiIntensity', 'responseSpeed'].forEach(id => {
		if (els[id]) {
			els[id].addEventListener('input', () => {
				document.getElementById(`${id}Val`).textContent = `${els[id].value}%`;
			});
			els[id].addEventListener('change', saveSettings);
		}
	});

	if (els.calibratePersonalityBtn) {
		els.calibratePersonalityBtn.addEventListener('click', () => {
			els.calibratePersonalityBtn.disabled = true;
			const originalText = els.calibratePersonalityBtn.innerHTML;
			els.calibratePersonalityBtn.innerHTML = '<span>⏳</span> CALIBRATING...';

			chrome.runtime.sendMessage({ type: 'FORCE_CALIBRATION' }, () => {
				setTimeout(() => {
					els.calibratePersonalityBtn.innerHTML = '<span>✅</span> DONE';
					setTimeout(() => {
						els.calibratePersonalityBtn.innerHTML = originalText;
						els.calibratePersonalityBtn.disabled = false;
					}, 2000);
				}, 2000);
			});
		});
	}

	document.querySelectorAll('.platform-card').forEach(card => {
		card.addEventListener('click', () => {
			card.classList.toggle('active');
			const statusText = card.querySelector('.platform-status .status-text');
			if (statusText) statusText.textContent = card.classList.contains('active') ? 'Active' : 'Inactive';
			saveSettings();
		});
	});

	// Test Generation
	els.testGenerateBtn.addEventListener('click', async () => {
		const promptText = els.testInput.value;
		const model = els.modelSelect.value;

		if (!promptText || !model) {
			if (!model) alert("Please select a model.");
			return;
		}

		els.testGenerateBtn.disabled = true;
		els.testGenerateBtn.innerHTML = '<span>⏳</span> Generating...';
		els.testOutput.textContent = "Thinking...";
		els.testOutput.classList.add('active');

		try {
			const fullPrompt = PromptEngine.buildPrompt({
				personality: "casual",
				context: "Testing PersonaSync",
				platformTone: "neutral",
				inputMessage: promptText
			});

			const reply = await OllamaService.generateResponse(model, fullPrompt, {}, "Fallback reply.");
			els.testOutput.innerHTML = '';
			await TypingSimulator.type(els.testOutput, reply);
		} catch (error) {
			els.testOutput.textContent = "Error: " + error.message;
		} finally {
			els.testGenerateBtn.disabled = false;
			els.testGenerateBtn.innerHTML = '<span>⚡</span> GENERATE REPLY';
		}
	});

	// Actions
	if (els.syncNowBtn) {
		els.syncNowBtn.addEventListener('click', () => {
			const btn = els.syncNowBtn;
			const originalText = btn.innerHTML;
			btn.innerHTML = '<span>⏳</span> SYNCING...';
			btn.disabled = true;

			chrome.runtime.sendMessage({ type: 'FORCE_SYNC' }, (response) => {
				setTimeout(() => {
					btn.innerHTML = '<span>✅</span> SYNCED';
					setTimeout(() => {
						btn.innerHTML = originalText;
						btn.disabled = false;
					}, 2000);
				}, 1500);
			});
		});
	}

	const handleExport = (encrypted = false) => {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, async (response) => {
			if (response && response.data) {
				const stats = response.data;
				const timestamp = new Date().toLocaleString();
				const reportData = {
					title: 'PersonaSync AI Risk Report',
					generated: timestamp,
					stats: {
						repliesHour: `${stats.lastHour.totalReplies}/${stats.config.maxRepliesPerHour}`,
						risk: stats.lastHour.totalReplies > (stats.config.maxRepliesPerHour * 0.7) ? 'HIGH' : 'LOW'
					}
				};

				let finalContent = JSON.stringify(reportData, null, 2);
				let filename = `PersonaSync-Report-${Date.now()}.json`;

				if (encrypted) {
					// Extremely simple XOR "encryption" for demonstration as per requirement
					// In a real app we would use subtle.crypto
					const key = "PersonaSync-Secret-Key-2026";
					let encryptedContent = "";
					for (let i = 0; i < finalContent.length; i++) {
						encryptedContent += String.fromCharCode(finalContent.charCodeAt(i) ^ key.charCodeAt(i % key.length));
					}
					finalContent = btoa(encryptedContent);
					filename = `PersonaSync-Report-Encrypted-${Date.now()}.psync`;
				}

				const blob = new Blob([finalContent], { type: encrypted ? 'application/octet-stream' : 'application/json' });
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				a.download = filename;
				a.click();
				URL.revokeObjectURL(url);
			}
		});
	};

	if (els.exportBtnAlt) els.exportBtnAlt.addEventListener('click', () => handleExport(true));
	if (els.viewRiskStatsBtn) els.viewRiskStatsBtn.addEventListener('click', () => handleExport(false));

	els.clearDataBtn.addEventListener('click', async () => {
		const confirmed = await customConfirm('Clear All Data', 'Are you sure you want to clear all PersonaSync data? This action cannot be undone.');
		if (confirmed) {
			chrome.runtime.sendMessage({ type: 'CLEAR_ALL_DATA' }, (res) => {
				if (res && res.success) {
					chrome.storage.sync.remove('uiPrefs', () => loadSettings());
				}
			});
		}
	});

	if (els.resetRiskMetricsBtn) {
		els.resetRiskMetricsBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm('Reset Metrics', 'Reset all risk mitigation activity history?');
			if (confirmed) {
				chrome.runtime.sendMessage({ type: 'RESET_RISK_METRICS' }, () => updateRiskStatus());
			}
		});
	}

	['toggleMasterSwitch', 'toggleDataCollection'].forEach(id => {
		if (els[id]) {
			els[id].addEventListener('change', () => {
				const type = id === 'toggleMasterSwitch' ? 'SET_MASTER_SWITCH' : 'SET_DATA_COLLECTION';
				chrome.runtime.sendMessage({ type, data: { enabled: els[id].checked } });
			});
		}
	});

	const riskConfigInputs = ['maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit'];
	riskConfigInputs.forEach(id => {
		const el = document.getElementById(id);
		if (el) {
			el.addEventListener('change', async () => {
				let val = el.id === 'nonReplyChance' ? parseFloat(el.value) / 100 : parseInt(el.value);
				await chrome.runtime.sendMessage({ type: 'UPDATE_RISK_CONFIG', data: { key: id, value: val } });
				updateRiskStatus();
			});
		}
	});

	loadSettings();
	initAI();
});
