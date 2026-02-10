// Services are loaded via script tags in popup.html
const AIClient = window.PersonaSyncAIClient ? new window.PersonaSyncAIClient() : null;
const PromptEngine = window.PersonaSyncPromptManager;
const TypingSimulator = window.PersonaSyncTypingSimulator;

document.addEventListener('DOMContentLoaded', async () => {
	const ids = [
		'toggleAutoSync', 'togglePrivacyShield', 'toggleAutoReply', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'clearDataBtn', 'testGenerateBtn', 'testInput', 'testOutput', 'aiStatus',
		'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn',
		'styleOverrideSelect', 'emojiIntensity', 'responseSpeed', 'calibratePersonalityBtn', 'disabledChatsList',
		'activeContextSection', 'activeContactName', 'activePlatformName', 'tuneContactBtn', 'modelSelect',
		'maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit'
	];

	const els = {};
	console.log('PersonaSync AI: [Popup] Registering elements...');
	ids.forEach(id => {
		const el = document.getElementById(id);
		if (el) els[id] = el;
	});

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
			if (els.toggleAutoReply) {
				els.toggleAutoReply.checked = approvalMode === 'auto-send';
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

			// Update platform tiles
			const platformTiles = document.querySelectorAll('.platform-tile');
			platformTiles.forEach(tile => {
				const platform = tile.dataset.platform;
				const isActive = prefs.platforms && prefs.platforms[platform];
				const statusText = tile.querySelector('.tile-status');
				if (isActive) {
					tile.classList.add('active');
					if (statusText) statusText.innerHTML = '<span class="status-indicator-dot"></span>Active';
				} else {
					tile.classList.remove('active');
					if (statusText) statusText.innerHTML = '<span class="status-indicator-dot"></span>Disabled';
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
				maxRepliesPerHour: 100,
				randomDelayMin: 1000,
				randomDelayMax: 4000,
				nonReplyChance: 2,
				perConversationLimit: 50
			};

			Object.keys(mapping).forEach(key => {
				const el = document.getElementById(key);
				if (el) {
					let val = config[key];
					if (key === 'nonReplyChance') val = ((val !== undefined ? val : 0.02) * 100);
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

		// Listen for live updates from content scripts
		chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
			if (message.type === 'PLATFORM_DETECTED') {
				updateActiveContext();
			} else if (message.type === 'CONTACT_DETECTED') {
				if (els.activeContactName) {
					els.activeContactName.textContent = message.data.contactName;
					if (els.activePlatformName) els.activePlatformName.textContent = message.data.platform.charAt(0).toUpperCase() + message.data.platform.slice(1);
					if (els.activeContextSection?.style) els.activeContextSection.style.display = 'block';
				}
			}
		});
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
					if (chrome.runtime.lastError) {
						console.warn('PersonaSync AI: Failed to update blacklist:', chrome.runtime.lastError.message);
						return;
					}
					updateDisabledChatsList(res?.list || []);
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

		const platformTiles = document.querySelectorAll('.platform-tile');
		platformTiles.forEach(tile => {
			const platform = tile.dataset.platform;
			prefs.platforms[platform] = tile.classList.contains('active');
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
		chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
			if (!tabs[0]) return;
			const tabId = tabs[0].id;
			const url = tabs[0].url || '';
			const title = tabs[0].title || '';

			// Try to get tracked contact for this tab
			const stored = await new Promise(resolve => {
				chrome.storage.local.get([`activeContact_${tabId}`], res => resolve(res[`activeContact_${tabId}`]));
			});

			let platform = null;
			if (url.includes('whatsapp.com')) platform = 'whatsapp';
			else if (url.includes('discord.com')) platform = 'discord';
			else if (url.includes('chat.google.com')) platform = 'google_chat';
			else if (url.includes('instagram.com')) platform = 'instagram';

			if (platform && els.activeContextSection) {
				if (els.activeContextSection.style) els.activeContextSection.style.display = 'block';
				if (els.activePlatformName) els.activePlatformName.textContent = platform.charAt(0).toUpperCase() + platform.slice(1);

				let contactName = stored ? stored.contactName : title.split('|')[0].split('(')[0].trim();
				if (contactName === 'WhatsApp') contactName = 'Active Web Session';
				if (els.activeContactName) els.activeContactName.textContent = contactName || 'Unknown Contact';
			} else if (els.activeContextSection?.style) {
				els.activeContextSection.style.display = 'none';
			}
		});
	}

	if (els.tuneContactBtn) {
		els.tuneContactBtn.addEventListener('click', async () => {
			const platform = els.activePlatformName.textContent.toLowerCase().replace(' ', '_');
			const contactName = els.activeContactName.textContent;

			const confirmed = await customConfirm('🎯 Personality Tuning', `Would you like to force a re-calibration for [${contactName}] on [${platform}]? This will refresh fresh dynamic analysis.`);
			if (confirmed) {
				chrome.runtime.sendMessage({
					type: 'FORCE_CALIBRATION',
					data: { platform, conversationId: contactName }
				}, (res) => {
					if (res && res.success) alert('Tuning complete. New personality model applied.');
				});
			}
		});
	}

	function updateRiskStatus() {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
			if (chrome.runtime.lastError) {
				console.warn('PersonaSync AI: Failed to get risk statistics:', chrome.runtime.lastError.message);
				return;
			}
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
		try {
			if (!AIClient) {
				if (els.aiStatus) els.aiStatus.textContent = 'AI Client not loaded';
				return;
			}
			// Ensure EnvLoader has finished loading .env before checking API keys
			if (window.PersonaSyncEnvLoader) {
				await window.PersonaSyncEnvLoader.initialize();
			}
			const isConnected = await AIClient.checkConnection();
			if (isConnected) {
				if (els.aiStatus) els.aiStatus.textContent = 'Connected';
				const statusDot = els.aiStatus?.parentElement?.querySelector('.status-indicator-dot, .status-dot');
				if (statusDot) statusDot.style.background = 'var(--success)';

				async function populateModels() {
					let models = await AIClient.getModels();
					// Retry once if empty (race with EnvLoader)
					if ((!models || models.length === 0) && window.PersonaSyncEnvLoader) {
						await new Promise(r => setTimeout(r, 500));
						await AIClient.loadSettings();
						models = await AIClient.getModels();
					}
					return models;
				}

				try {
					const models = await populateModels();
					if (models && models.length > 0 && els.modelSelect) {
						els.modelSelect.innerHTML = '';
						models.forEach(m => {
							const opt = document.createElement('option');
							opt.value = m.value;
							opt.textContent = m.name;
							els.modelSelect.appendChild(opt);
						});

						// Load saved selection from prefs or auto-select
						const data = await new Promise(r => chrome.storage.sync.get(['uiPrefs'], res => r(res)));
						const prefs = (data && data.uiPrefs) || {};
						const bestModel = prefs.selectedModel && models.some(m => m.value === prefs.selectedModel)
							? models.find(m => m.value === prefs.selectedModel)
							: models.find(m => m.value.includes('llama-3.1-8b-instruct:free')) || models.find(m => m.value.includes('openrouter')) || models.find(m => m.value.includes('groq')) || models.find(m => m.value.includes('gemini')) || models[0];

						if (bestModel) {
							els.modelSelect.value = bestModel.value;
							const uiPrefs = data.uiPrefs || {};
							uiPrefs.selectedModel = bestModel.value;
							chrome.storage.sync.set({ uiPrefs });
							console.log('PersonaSync AI: Selected model:', bestModel.name);
						}
					} else if (els.modelSelect) {
						els.modelSelect.innerHTML = '<option value="">No models available – check API keys</option>';
					}
				} catch (e) {
					console.error("PersonaSync AI: Error checking models", e);
					if (els.modelSelect) els.modelSelect.innerHTML = '<option value="">Error loading models</option>';
				}
			} else {
				if (els.aiStatus) els.aiStatus.textContent = 'No API Key';
				const statusDotErr = els.aiStatus?.parentElement?.querySelector('.status-indicator-dot, .status-dot');
				if (statusDotErr) statusDotErr.style.background = 'var(--danger)';
				if (els.modelSelect) els.modelSelect.innerHTML = '<option value="">Add API keys in .env</option>';
			}
		} catch (e) {
			console.error('PersonaSync AI: initAI error', e);
			if (els.aiStatus) els.aiStatus.textContent = 'Error';
		}
	}

	// Config Listeners
	['toggleAutoSync', 'togglePrivacyShield', 'approvalModeSelect', 'styleOverrideSelect'].forEach(id => {
		if (els[id]) els[id].addEventListener('change', saveSettings);
	});

	// Auto Reply toggle: syncs with approvalMode
	if (els.toggleAutoReply) {
		els.toggleAutoReply.addEventListener('change', () => {
			const mode = els.toggleAutoReply.checked ? 'auto-send' : 'manual';
			chrome.storage.sync.set({ approvalMode: mode });
			if (els.approvalModeSelect) els.approvalModeSelect.value = mode;
			// Notify SuggestionManager/ReplyService
			chrome.runtime.sendMessage({ type: 'SET_APPROVAL_MODE', data: { mode } }, () => { });
		});
	}

	['emojiIntensity', 'responseSpeed'].forEach(id => {
		if (els[id]) {
			els[id].addEventListener('input', () => {
				const valEl = document.getElementById(`${id}Val`);
				if (valEl && els[id]) valEl.textContent = `${els[id].value}%`;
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
				if (chrome.runtime.lastError) {
					console.warn('PersonaSync AI: Failed to calibrate:', chrome.runtime.lastError.message);
					els.calibratePersonalityBtn.innerHTML = originalText;
					els.calibratePersonalityBtn.disabled = false;
					return;
				}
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

	document.querySelectorAll('.platform-tile').forEach(tile => {
		tile.addEventListener('click', () => {
			tile.classList.toggle('active');
			const statusText = tile.querySelector('.tile-status');
			if (statusText) {
				statusText.innerHTML = tile.classList.contains('active') ?
					'<span class="status-indicator-dot"></span>Active' :
					'<span class="status-indicator-dot"></span>Disabled';
			}
			saveSettings();
		});
	});

	// Range Input Real-time Feedback
	if (els.emojiIntensity) {
		els.emojiIntensity.addEventListener('input', () => {
			document.getElementById('emojiIntensityVal').textContent = `${els.emojiIntensity.value}%`;
		});
	}
	if (els.responseSpeed) {
		els.responseSpeed.addEventListener('input', () => {
			document.getElementById('responseSpeedVal').textContent = `${els.responseSpeed.value}%`;
		});
	}

	// Test Generation
	if (els.testGenerateBtn) {
		els.testGenerateBtn.addEventListener('click', async () => {
			if (!els.testInput || !els.modelSelect) {
				console.error("PersonaSync AI: Test input or model select element missing");
				return;
			}

			const promptText = els.testInput.value;
			let model = els.modelSelect.value;
			// Fallback: use best available model if none selected (e.g. models just loaded)
			if (!model && AIClient) {
				model = AIClient.getBestAvailableModel?.() || null;
				if (model && els.modelSelect) els.modelSelect.value = model;
			}

			if (!promptText || !model) {
				if (!model) alert("Please select a model. Make sure API keys are in .env and reload the popup.");
				return;
			}

			els.testGenerateBtn.disabled = true;
			els.testGenerateBtn.innerHTML = '<span>⏳</span> Generating...';

			if (els.testOutput) {
				els.testOutput.textContent = "Thinking...";
				els.testOutput.classList.add('active');
			}

			try {
				const fullPrompt = PromptEngine.buildPrompt({
					personality: "casual",
					context: "Testing PersonaSync",
					platformTone: "neutral",
					inputMessage: promptText
				});

				const reply = await AIClient.generateResponse(model, fullPrompt, {}, "Fallback reply.");
				if (els.testOutput) {
					els.testOutput.innerHTML = '';
					await TypingSimulator.type(els.testOutput, reply);
				}
			} catch (error) {
				if (els.testOutput) els.testOutput.textContent = "Error: " + error.message;
			} finally {
				els.testGenerateBtn.disabled = false;
				els.testGenerateBtn.innerHTML = '<span>⚡</span> GENERATE REPLY';
			}
		});
	}

	// Actions
	if (els.syncNowBtn) {
		els.syncNowBtn.addEventListener('click', () => {
			const btn = els.syncNowBtn;
			const originalText = btn.innerHTML;
			btn.innerHTML = '<span>⏳</span> SYNCING...';
			btn.disabled = true;

			chrome.runtime.sendMessage({ type: 'FORCE_SYNC' }, (response) => {
				if (chrome.runtime.lastError) {
					console.warn('PersonaSync AI: Failed to sync:', chrome.runtime.lastError.message);
					btn.innerHTML = originalText;
					btn.disabled = false;
					return;
				}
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
			if (chrome.runtime.lastError) {
				console.warn('PersonaSync AI: Failed to get risk statistics for export:', chrome.runtime.lastError.message);
				return;
			}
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

	if (els.clearDataBtn) els.clearDataBtn.addEventListener('click', async () => {
		const confirmed = await customConfirm('Clear All Data', 'Are you sure you want to clear all PersonaSync data? This action cannot be undone.');
		if (confirmed) {
			chrome.runtime.sendMessage({ type: 'CLEAR_ALL_DATA' }, (res) => {
				if (chrome.runtime.lastError) {
					console.warn('PersonaSync AI: Failed to clear data:', chrome.runtime.lastError.message);
					return;
				}
				if (res && res.success) {
					chrome.storage.sync.remove('uiPrefs', () => loadSettings());
				}
			});
		}
	});

	if (els.calibratePersonalityBtn) {
		els.calibratePersonalityBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm('Calibrate Persona', 'Analyze all stored chat history to refresh your personality baseline? This may take a few seconds.');
			if (confirmed) {
				els.calibratePersonalityBtn.disabled = true;
				const originalText = els.calibratePersonalityBtn.innerHTML;
				els.calibratePersonalityBtn.innerHTML = '<span>⏳</span> CALIBRATING...';

				chrome.runtime.sendMessage({ type: 'CALIBRATE_PERSONALITY' }, (res) => {
					els.calibratePersonalityBtn.disabled = false;
					els.calibratePersonalityBtn.innerHTML = originalText;

					if (chrome.runtime.lastError) {
						console.warn('PersonaSync AI: Failed to calibrate:', chrome.runtime.lastError.message);
						return;
					}
					if (res && res.success) {
						alert('Personality baseline refreshed successfully!');
					}
				});
			}
		});
	}

	if (els.resetRiskMetricsBtn) {
		els.resetRiskMetricsBtn.addEventListener('click', async () => {
			const confirmed = await customConfirm('Reset Metrics', 'Reset all risk mitigation activity history?');
			if (confirmed) {
				chrome.runtime.sendMessage({ type: 'RESET_RISK_METRICS' }, () => {
					if (chrome.runtime.lastError) {
						console.warn('PersonaSync AI: Failed to reset metrics:', chrome.runtime.lastError.message);
						return;
					}
					updateRiskStatus();
				});
			}
		});
	}

	['toggleMasterSwitch', 'toggleDataCollection'].forEach(id => {
		if (els[id]) {
			els[id].addEventListener('change', () => {
				const type = id === 'toggleMasterSwitch' ? 'SET_MASTER_SWITCH' : 'SET_DATA_COLLECTION';
				chrome.runtime.sendMessage({ type, data: { enabled: els[id].checked } }, () => {
					if (chrome.runtime.lastError) {
						console.warn('PersonaSync AI: Failed to update setting:', chrome.runtime.lastError.message);
					}
				});
			});
		}
	});

	const riskConfigInputs = ['maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit'];
	riskConfigInputs.forEach(id => {
		const el = document.getElementById(id);
		if (el) {
			el.addEventListener('change', () => {
				let val = el.id === 'nonReplyChance' ? parseFloat(el.value) / 100 : parseInt(el.value);
				chrome.runtime.sendMessage({ type: 'UPDATE_RISK_CONFIG', data: { key: id, value: val } }, () => {
					if (chrome.runtime.lastError) {
						console.warn('PersonaSync AI: Failed to update risk config:', chrome.runtime.lastError.message);
						return;
					}
					updateRiskStatus();
				});
			});
		}
	});

	// ============================================
	// CHAT IMPORT SECTION HANDLERS
	// ============================================

	// File Upload Trigger
	const fileUploadTrigger = document.getElementById('fileUploadTrigger');
	const chatImportFile = document.getElementById('chatImportFile');
	const fileNameSpan = document.getElementById('fileName');
	const importUserName = document.getElementById('importUserName');
	const importChatBtn = document.getElementById('importChatBtn');

	// Trigger file input when button is clicked
	if (fileUploadTrigger && chatImportFile) {
		fileUploadTrigger.addEventListener('click', () => {
			chatImportFile.click();
		});
	}

	// Handle file selection
	if (chatImportFile && fileNameSpan) {
		chatImportFile.addEventListener('change', (e) => {
			const file = e.target.files[0];
			if (file) {
				fileNameSpan.textContent = file.name;
				fileNameSpan.style.color = 'var(--success)';
				validateImportForm();
			} else {
				fileNameSpan.textContent = '';
				validateImportForm();
			}
		});
	}

	// Handle username input
	if (importUserName) {
		importUserName.addEventListener('input', validateImportForm);
	}

	// Validate import form and enable/disable button
	function validateImportForm() {
		if (!importChatBtn || !chatImportFile || !importUserName) return;

		const hasFile = chatImportFile.files && chatImportFile.files.length > 0;
		const hasUsername = importUserName.value.trim().length > 0;

		if (hasFile && hasUsername) {
			importChatBtn.disabled = false;
			importChatBtn.style.opacity = '1';
		} else {
			importChatBtn.disabled = true;
			importChatBtn.style.opacity = '0.5';
		}
	}

	// Toast notification system
	function showToast(message, type = 'info') {
		// Remove existing toasts
		const existingToasts = document.querySelectorAll('.toast');
		existingToasts.forEach(toast => toast.remove());

		const toast = document.createElement('div');
		toast.className = `toast ${type}`;

		const icons = {
			success: '✅',
			error: '❌',
			warning: '⚠️',
			info: 'ℹ️'
		};

		toast.innerHTML = `
			<span class="toast-icon">${icons[type] || icons.info}</span>
			<span class="toast-message">${message}</span>
		`;

		document.body.appendChild(toast);

		// Auto-remove after 5 seconds
		setTimeout(() => {
			toast.style.animation = 'toastIn 0.3s reverse';
			setTimeout(() => toast.remove(), 300);
		}, 5000);
	}

	// Import Chat Button Handler (placeholder - will be implemented in next task)
	if (importChatBtn) {
		importChatBtn.addEventListener('click', async () => {
			const file = chatImportFile.files[0];
			const userName = importUserName.value.trim();
			const platform = document.getElementById('importPlatformSelect')?.value || 'whatsapp';

			// Validation
			if (!file) {
				showToast('Please select a chat export file', 'error');
				return;
			}

			if (!userName) {
				showToast('Please enter your display name', 'error');
				return;
			}

			if (!file.name.endsWith('.txt')) {
				showToast('Only .txt files are supported', 'error');
				return;
			}

			// Show progress
			const progressDiv = document.getElementById('importProgress');
			const progressBar = document.getElementById('importProgressBar');
			const progressPercentage = document.getElementById('importPercentage');
			const statusSpan = document.getElementById('importStatus');
			const countSpan = document.getElementById('importCount');
			const languageSpan = document.getElementById('importLanguage');

			if (progressDiv) {
				progressDiv.style.display = 'block';
				progressDiv.classList.add('loading');
			}
			if (progressBar) progressBar.style.width = '0%';
			if (progressPercentage) progressPercentage.textContent = '0%';
			if (statusSpan) statusSpan.textContent = 'Reading file...';
			if (countSpan) countSpan.textContent = '0';
			if (languageSpan) languageSpan.textContent = 'Detecting...';

			// Disable button
			importChatBtn.disabled = true;
			const originalText = importChatBtn.innerHTML;
			importChatBtn.innerHTML = '<span>⏳</span> IMPORTING...';

			try {
				// Read file content
				const fileContent = await readFileAsText(file);

				if (progressBar) progressBar.style.width = '10%';
				if (progressPercentage) progressPercentage.textContent = '10%';
				if (statusSpan) statusSpan.textContent = 'Validating format...';

				// Create parser and validate
				const parser = new WhatsAppTxtParser();

				if (!parser.isValidWhatsAppExport(fileContent)) {
					throw new Error('Invalid WhatsApp export format. Please export chat as .txt file without media.');
				}

				if (progressBar) progressBar.style.width = '20%';
				if (progressPercentage) progressPercentage.textContent = '20%';
				if (statusSpan) statusSpan.textContent = 'Extracting metadata...';

				// Extract metadata
				const metadata = parser.extractMetadata(fileContent);
				console.log('Chat metadata:', metadata);

				// Confirm if group chat
				if (metadata.isGroupChat && metadata.participantCount > 2) {
					const confirmed = await customConfirm(
						'Group Chat Detected',
						`This appears to be a group chat with ${metadata.participantCount} participants. Only your messages will be imported. Continue?`
					);
					if (!confirmed) {
						if (progressDiv) progressDiv.style.display = 'none';
						importChatBtn.disabled = false;
						importChatBtn.innerHTML = originalText;
						return;
					}
				}

				if (progressBar) progressBar.style.width = '30%';
				if (progressPercentage) progressPercentage.textContent = '30%';
				if (statusSpan) statusSpan.textContent = 'Parsing messages...';

				// Parse messages
				const messages = parser.parse(fileContent, userName);

				if (messages.length === 0) {
					throw new Error(`No messages found for user "${userName}". Please check the display name matches exactly as it appears in the chat.`);
				}

				if (messages.length > 5000) {
					const confirmed = await customConfirm(
						'Large Import',
						`You are about to import ${messages.length} messages. This might take a few moments and will significantly influence your personality model. Proceed?`
					);
					if (!confirmed) {
						if (progressDiv) progressDiv.style.display = 'none';
						importChatBtn.disabled = false;
						importChatBtn.innerHTML = originalText;
						return;
					}
				}

				if (progressBar) progressBar.style.width = '50%';
				if (progressPercentage) progressPercentage.textContent = '50%';
				if (statusSpan) statusSpan.textContent = 'Analyzing language...';
				if (countSpan) countSpan.textContent = messages.length.toString();

				// Detect language
				const languageDetector = new LanguageDetector();
				const languageProfile = languageDetector.analyzeLanguageProfile(messages);
				console.log('Language profile:', languageProfile);

				// Update language display
				const languageDisplay = {
					'roman_urdu': 'Roman Urdu',
					'english': 'English',
					'mixed': 'Mixed',
					'unknown': 'Unknown'
				};
				if (languageSpan) {
					languageSpan.textContent = languageDisplay[languageProfile.dominant] || 'Unknown';
				}

				if (progressBar) progressBar.style.width = '70%';
				if (progressPercentage) progressPercentage.textContent = '70%';
				if (statusSpan) statusSpan.textContent = 'Learning personality...';

				// Create PersonalityEngine and learn from imported messages
				const personalityEngine = new PersonalityEngine();

				// Prepare metadata for personality learning
				const learningMetadata = {
					source: 'imported',
					platform: platform,
					dateRange: metadata.dateRange,
					isGroupChat: metadata.isGroupChat,
					participantCount: metadata.participantCount
				};

				// Get existing profile (if any) from storage
				let existingProfile = null;
				try {
					const stored = await new Promise(resolve => {
						chrome.storage.local.get(['personalityProfile'], res => resolve(res));
					});
					existingProfile = stored.personalityProfile || null;
				} catch (e) {
					console.warn('Failed to retrieve existing profile:', e);
				}

				// Learn from imported messages
				const learnedProfile = await personalityEngine.learnFromImportedMessages(
					messages,
					languageProfile,
					learningMetadata,
					existingProfile
				);

				console.log('Learned personality profile:', learnedProfile);

				if (progressBar) progressBar.style.width = '90%';
				if (progressPercentage) progressPercentage.textContent = '90%';
				if (statusSpan) statusSpan.textContent = 'Saving to database...';

				// Save learned profile to storage
				try {
					await new Promise(resolve => {
						chrome.storage.local.set({
							personalityProfile: learnedProfile,
							lastImportDate: Date.now()
						}, resolve);
					});
					console.log('Personality profile saved to storage');
				} catch (e) {
					console.error('Failed to save personality profile:', e);
				}

				if (progressBar) progressBar.style.width = '95%';
				if (progressPercentage) progressPercentage.textContent = '95%';
				if (statusSpan) statusSpan.textContent = 'Storing chat baseline...';

				// Save messages to IndexedDB (ChatDatabase)
				try {
					const db = new ChatDatabase();
					const dbMessages = messages.map(m => ({
						platform: m.platform,
						conversation_id: 'imported_chat_baseline',
						sender: m.sender,
						message: m.message,
						timestamp: m.timestamp,
						isOutgoing: true
					}));

					await db.importMessages(dbMessages);
					console.log(`Saved ${dbMessages.length} messages to IndexedDB`);
				} catch (e) {
					console.error('Failed to save to IndexedDB:', e);
					showToast('Personality learned, but failed to save chat baseline.', 'warning');
				}

				if (progressBar) progressBar.style.width = '100%';
				if (progressPercentage) progressPercentage.textContent = '100%';
				if (statusSpan) statusSpan.textContent = 'Complete!';

				// Success message with stats
				const stats = parser.getStatistics(messages);
				showToast(
					`✅ Imported ${messages.length} messages! Language: ${languageDisplay[languageProfile.dominant]}. Avg length: ${stats.avgMessageLength} chars.`,
					'success'
				);

				// Reset form
				if (chatImportFile) chatImportFile.value = '';
				if (importUserName) importUserName.value = '';
				if (fileNameSpan) fileNameSpan.textContent = '';

				// Hide progress after delay
				setTimeout(() => {
					if (progressDiv) {
						progressDiv.style.display = 'none';
						progressDiv.classList.remove('loading');
					}
				}, 2000);

			} catch (error) {
				console.error('Import error:', error);
				showToast(`Import failed: ${error.message}`, 'error');
				if (progressDiv) {
					progressDiv.style.display = 'none';
					progressDiv.classList.remove('loading');
				}
			} finally {
				importChatBtn.disabled = false;
				importChatBtn.innerHTML = originalText;
				validateImportForm();
			}
		});
	}

	// Helper function to read file as text
	function readFileAsText(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = (e) => resolve(e.target.result);
			reader.onerror = (e) => reject(new Error('Failed to read file'));
			reader.readAsText(file, 'UTF-8');
		});
	}

	// Simulate import progress (placeholder for actual implementation)
	async function simulateImportProgress(progressBar, progressPercentage, statusSpan, countSpan, languageSpan) {
		const steps = [
			{ progress: 20, status: 'Parsing messages...', count: '0', language: 'Detecting...', delay: 500 },
			{ progress: 40, status: 'Analyzing language...', count: '247', language: 'Detecting...', delay: 800 },
			{ progress: 60, status: 'Learning personality...', count: '247', language: 'Roman Urdu', delay: 1000 },
			{ progress: 80, status: 'Saving to database...', count: '247', language: 'Roman Urdu', delay: 600 },
			{ progress: 100, status: 'Complete!', count: '247', language: 'Roman Urdu', delay: 400 }
		];

		for (const step of steps) {
			await new Promise(resolve => setTimeout(resolve, step.delay));
			if (progressBar) progressBar.style.width = `${step.progress}%`;
			if (progressPercentage) progressPercentage.textContent = `${step.progress}%`;
			if (statusSpan) statusSpan.textContent = step.status;
			if (countSpan) countSpan.textContent = step.count;
			if (languageSpan) languageSpan.textContent = step.language;
		}
	}

	// ============================================
	// END CHAT IMPORT SECTION
	// ============================================

	loadSettings();
	initAI();
});

