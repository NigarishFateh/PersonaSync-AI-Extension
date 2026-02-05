import { OllamaService } from '../services/ollamaService.js';
import { PromptEngine } from '../services/promptEngine.js';
import { TypingSimulator } from '../services/typingSimulator.js';

document.addEventListener('DOMContentLoaded', async () => {
	const ids = [
		'toggleAutoSync', 'togglePrivacyShield', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'clearDataBtn', 'modelSelect', 'testGenerateBtn', 'testInput', 'testOutput', 'ollamaStatus',
		'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn'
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

		updateRiskStatus();
		setInterval(updateRiskStatus, 5000);
	}

	function saveSettings() {
		const prefs = {
			autoSync: els.toggleAutoSync ? !!els.toggleAutoSync.checked : true,
			privacyShield: els.togglePrivacyShield ? !!els.togglePrivacyShield.checked : true,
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
	['toggleAutoSync', 'togglePrivacyShield', 'approvalModeSelect', 'modelSelect'].forEach(id => {
		if (els[id]) els[id].addEventListener('change', saveSettings);
	});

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

	const handleExport = () => {
		chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
			if (response && response.data) {
				const stats = response.data;
				const report = `PersonaSync AI Risk Report\nGenerated: ${new Date().toLocaleString()}\n\nReplies: ${stats.lastHour.totalReplies}/${stats.config.maxRepliesPerHour}\nRisk: ${stats.lastHour.totalReplies > (stats.config.maxRepliesPerHour * 0.7) ? 'HIGH' : 'LOW'}`;
				const blob = new Blob([report], { type: 'text/plain' });
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				a.download = `PersonaSync-Report-${Date.now()}.txt`;
				a.click();
			}
		});
	};

	if (els.exportBtnAlt) els.exportBtnAlt.addEventListener('click', handleExport);
	if (els.viewRiskStatsBtn) els.viewRiskStatsBtn.addEventListener('click', handleExport);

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
