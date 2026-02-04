import { OllamaService } from '../services/ollamaService.js';
import { PromptEngine } from '../services/promptEngine.js';
import { TypingSimulator } from '../services/typingSimulator.js';

document.addEventListener('DOMContentLoaded', async () => {
	const ids = [
		'toggleAutoSync', 'toggleNotifications', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'syncNowBtn', 'clearDataBtn', 'openDashboardBtn', 'privacyReportBtn',
		'modelSelect', 'testGenerateBtn', 'testInput', 'testOutput', 'ollamaStatus'
	];

	const els = {};
	ids.forEach(id => { els[id] = document.getElementById(id); });

	// Platform status buttons
	const platformButtons = document.querySelectorAll('.platform-status-btn');

	// Load saved settings
	const DEFAULTS = {
		autoSync: true,
		notifications: false,
		approvalMode: 'auto-send',
		status: 'Active',
		selectedModel: '',
		platforms: {
			whatsapp: true,
			discord: true,
			google_chat: true,
			instagram: true
		}
	};

	// Initialize UI
	function loadSettings() {
		chrome.storage.sync.get(['uiPrefs', 'approvalMode'], (res) => {
			const prefs = res.uiPrefs || DEFAULTS;
			const approvalMode = res.approvalMode || DEFAULTS.approvalMode;

			if (els.toggleAutoSync) els.toggleAutoSync.checked = !!prefs.autoSync;
			if (els.toggleNotifications) els.toggleNotifications.checked = !!prefs.notifications;
			// document.querySelector('.status-text').textContent = prefs.status || DEFAULTS.status; // Removed as new UI uses different status indicator

			// Set approval mode
			if (els.approvalModeSelect) {
				els.approvalModeSelect.value = approvalMode;
			}

			// Set selected model if available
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

		// Load privacy settings
		chrome.storage.local.get(['privacyEnabled', 'dataCollectionEnabled'], (res) => {
			if (els.toggleMasterSwitch) {
				els.toggleMasterSwitch.checked = res.privacyEnabled !== false;
			}
			if (els.toggleDataCollection) {
				els.toggleDataCollection.checked = res.dataCollectionEnabled !== false;
			}
		});

		// Load risk mitigation settings
		chrome.storage.local.get(['PersonaSyncRiskConfig'], (res) => {
			const config = res.PersonaSyncRiskConfig || {};
			if (document.getElementById('maxRepliesPerHour')) {
				document.getElementById('maxRepliesPerHour').value = config.maxRepliesPerHour || 20;
			}
			if (document.getElementById('randomDelayMin')) {
				document.getElementById('randomDelayMin').value = config.randomDelayMin || 2000;
			}
			if (document.getElementById('randomDelayMax')) {
				document.getElementById('randomDelayMax').value = config.randomDelayMax || 8000;
			}
			if (document.getElementById('nonReplyChance')) {
				document.getElementById('nonReplyChance').value = (config.nonReplyChance || 0.1) * 100;
			}
			if (document.getElementById('perConversationLimit')) {
				document.getElementById('perConversationLimit').value = config.perConversationLimit || 5;
			}
		});

		// Update risk status display
		updateRiskStatus();
		setInterval(updateRiskStatus, 5000); // Update every 5 seconds
	}

	function saveSettings() {
		const prefs = {
			autoSync: els.toggleAutoSync ? !!els.toggleAutoSync.checked : true,
			notifications: els.toggleNotifications ? !!els.toggleNotifications.checked : false,
			status: 'Active',
			selectedModel: els.modelSelect ? els.modelSelect.value : '',
			platforms: {}
		};

		// Save platform states
		const platformCards = document.querySelectorAll('.platform-card');
		platformCards.forEach(card => {
			const platform = card.dataset.platform;
			prefs.platforms[platform] = card.classList.contains('active');
		});

		// Save approval mode separately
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

	// Update risk status display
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

	// AI Initialization
	async function initAI() {
		const isConnected = await OllamaService.checkConnection();
		if (isConnected) {
			els.ollamaStatus.textContent = 'Active'; // Changed text to match UI
			els.ollamaStatus.title = "Ollama Connected";
			els.ollamaStatus.style.color = 'var(--accent-success)'; // Green

			// Populate models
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

				// Restore selection if valid, or default to first
				if (currentSelection && models.some(m => m.name === currentSelection)) {
					els.modelSelect.value = currentSelection;
				} else if (models.length > 0) {
					// If stored model is not found, or no model selected, try to find mistral or phi
					const preferred = models.find(m => m.name.includes('mistral') || m.name.includes('phi'));
					if (preferred) els.modelSelect.value = preferred.name;
					else els.modelSelect.value = models[0].name;
					saveSettings(); // Save the default selection
				}
			} catch (e) {
				console.error("Error fetching models", e);
			}
		} else {
			els.ollamaStatus.textContent = 'Inactive';
			els.ollamaStatus.title = "Ollama Not Found (Is it running?)";
			els.ollamaStatus.style.color = 'var(--accent-danger)'; // Red
		}
	}

	// Wire settings toggles
	['toggleAutoSync', 'toggleNotifications']
		.forEach(k => {
			const el = els[k]; if (!el) return;
			el.addEventListener('change', () => { saveSettings(); });
		});

	// Wire approval mode select
	if (els.approvalModeSelect) {
		els.approvalModeSelect.addEventListener('change', () => { saveSettings(); });
	}

	if (els.modelSelect) {
		els.modelSelect.addEventListener('change', () => saveSettings());
	}

	// Wire platform cards
	const platformCards = document.querySelectorAll('.platform-card');
	platformCards.forEach(card => {
		card.addEventListener('click', () => {
			card.classList.toggle('active');
			const statusText = card.querySelector('.platform-status .status-text');
			if (card.classList.contains('active')) {
				if (statusText) statusText.textContent = 'Active';
			} else {
				if (statusText) statusText.textContent = 'Inactive';
			}
			saveSettings();
		});
	});

	// Wire secondary Sync/Dashboard buttons if they exist
	const syncNowBtn2 = document.getElementById('syncNowBtn2');
	if (syncNowBtn2) {
		syncNowBtn2.addEventListener('click', () => {
			// Re-use the click handler from the primary button if possible, or just copy login
			if (els.syncNowBtn) els.syncNowBtn.click();
		});
	}
	const openDashboardBtn2 = document.getElementById('openDashboardBtn2');
	if (openDashboardBtn2) {
		openDashboardBtn2.addEventListener('click', () => {
			if (els.openDashboardBtn) els.openDashboardBtn.click();
		});
	}

	// Sync now button behavior
	els.syncNowBtn.addEventListener('click', async () => {
		const original = els.syncNowBtn.innerHTML;
		els.syncNowBtn.disabled = true;
		els.syncNowBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Thinking';
		await new Promise(r => setTimeout(r, 1200));
		els.syncNowBtn.innerHTML = original;
		els.syncNowBtn.disabled = false;
	});

	// Test Generation Handlers
	els.testGenerateBtn.addEventListener('click', async () => {
		const promptText = els.testInput.value;
		const model = els.modelSelect.value;

		if (!promptText) return;
		if (!model) {
			els.testOutput.textContent = "Please select a model first.";
			return;
		}

		els.testGenerateBtn.disabled = true;
		els.testGenerateBtn.textContent = "Generating...";
		els.testOutput.textContent = "Thinking...";

		const start = Date.now();

		try {
			// Build prompt
			const fullPrompt = PromptEngine.buildPrompt({
				personality: "professional yet friendly", // Default for test
				context: "Testing AI integration",
				platformTone: "neutral",
				inputMessage: promptText
			});

			const reply = await OllamaService.generateResponse(
				model,
				fullPrompt,
				{},
				"I couldn't generate a reply at this time."
			);
			const duration = Date.now() - start;

			// Clear thinking message
			els.testOutput.innerHTML = '';

			// Simulate typing
			await TypingSimulator.type(els.testOutput, reply);

			// Append meta info after typing
			const meta = document.createElement('div');
			meta.innerHTML = `<br><br><small style="color:var(--text-secondary)">Generated in ${duration}ms</small>`;
			els.testOutput.appendChild(meta);

		} catch (error) {
			els.testOutput.textContent = "Error generating reply: " + error.message;
		} finally {
			els.testGenerateBtn.disabled = false;
			els.testGenerateBtn.textContent = "Generate Reply";
		}
	});

	els.clearDataBtn.addEventListener('click', () => {
		if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
			chrome.runtime.sendMessage({ type: 'CLEAR_ALL_DATA' }, (response) => {
				if (response && response.success) {
					alert('All data has been cleared.');
					chrome.storage.sync.remove('uiPrefs', () => { loadSettings(); });
				}
			});
		}
	});

	els.openDashboardBtn.addEventListener('click', () => {
		const url = chrome.runtime.getURL('src/popup/dashboard.html');
		chrome.tabs.create({ url });
	});

	// Privacy controls
	if (els.toggleMasterSwitch) {
		els.toggleMasterSwitch.addEventListener('change', () => {
			const enabled = els.toggleMasterSwitch.checked;
			chrome.runtime.sendMessage(
				{ type: 'SET_MASTER_SWITCH', data: { enabled } },
				() => { }
			);
		});
	}

	if (els.toggleDataCollection) {
		els.toggleDataCollection.addEventListener('change', () => {
			const enabled = els.toggleDataCollection.checked;
			chrome.runtime.sendMessage(
				{ type: 'SET_DATA_COLLECTION', data: { enabled } },
				() => { }
			);
		});
	}

	if (els.privacyReportBtn) {
		els.privacyReportBtn.addEventListener('click', () => {
			chrome.runtime.sendMessage({ type: 'GET_PRIVACY_REPORT' }, (response) => {
				if (response && response.data) {
					const report = response.data;
					const reportText = `
Privacy Report
==============

Extension Enabled: ${report.extensionEnabled}
User Consent: ${report.userConsent}
Data Collection: ${report.dataCollection}

Storage Location: ${report.storageLocation}
External Data Leakage: ${report.externalDataLeakage}

Data Types Stored:
${report.dataTypes.map(d => `  • ${d}`).join('\n')}

Data Never Collected:
${report.neverCollected.map(d => `  • ${d}`).join('\n')}

Local Servers: ${report.localServersUsed.join(', ')}
External Servers: ${report.externalServersUsed}

Generated: ${report.timestamp}
					`.trim();

					// Create downloadable report
					const blob = new Blob([reportText], { type: 'text/plain' });
					const url = URL.createObjectURL(blob);
					const a = document.createElement('a');
					a.href = url;
					a.download = `PersonaSync-Privacy-Report-${Date.now()}.txt`;
					a.click();
					URL.revokeObjectURL(url);
				}
			});
		});
	}

	// Risk Mitigation Controls
	const riskConfigInputs = ['maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'nonReplyChance', 'perConversationLimit'];

	riskConfigInputs.forEach(inputId => {
		const inputEl = document.getElementById(inputId);
		if (inputEl) {
			inputEl.addEventListener('change', async () => {
				let value = inputEl.value;

				// Convert percentage to decimal for nonReplyChance
				if (inputId === 'nonReplyChance') {
					value = parseFloat(value) / 100;
				} else {
					value = parseInt(value);
				}

				await chrome.runtime.sendMessage({
					type: 'UPDATE_RISK_CONFIG',
					data: { key: inputId, value }
				});

				console.log(`PersonaSync AI: Updated ${inputId} to ${value}`);
				updateRiskStatus();
			});
		}
	});

	// Risk Statistics Button
	const viewRiskStatsBtn = document.getElementById('viewRiskStatsBtn');
	if (viewRiskStatsBtn) {
		viewRiskStatsBtn.addEventListener('click', () => {
			chrome.runtime.sendMessage({ type: 'GET_RISK_STATISTICS' }, (response) => {
				if (response && response.data) {
					const stats = response.data;
					const reportText = `
Platform Risk Mitigation Report
================================

Generated: ${new Date(stats.timestamp).toLocaleString()}

Configuration:
  Max Replies/Hour: ${stats.config.maxRepliesPerHour}
  Random Delay: ${stats.config.randomDelayMin}ms - ${stats.config.randomDelayMax}ms
  Non-Reply Chance: ${(stats.config.nonReplyChance * 100).toFixed(1)}%
  Per-Conversation Limit: ${stats.config.perConversationLimit}

Last Hour Activity:
  Total Replies: ${stats.lastHour.totalReplies}
  Total Skipped: ${stats.lastHour.totalSkipped}

Per-Platform Breakdown:
${Object.entries(stats.lastHour.byPlatform).map(([platform, data]) => `
  ${platform.toUpperCase()}:
    Replies: ${data.repliesSent}/${stats.config.maxRepliesPerHour}
    Skipped: ${data.skipped}
    Risk Level: ${data.riskLevel}
`).join('')}
					`.trim();

					const blob = new Blob([reportText], { type: 'text/plain' });
					const url = URL.createObjectURL(blob);
					const a = document.createElement('a');
					a.href = url;
					a.download = `PersonaSync-Risk-Report-${Date.now()}.txt`;
					a.click();
					URL.revokeObjectURL(url);
				}
			});
		});
	}

	// Reset Risk Metrics Button
	const resetRiskMetricsBtn = document.getElementById('resetRiskMetricsBtn');
	if (resetRiskMetricsBtn) {
		resetRiskMetricsBtn.addEventListener('click', () => {
			if (confirm('Reset all risk mitigation metrics? This will clear activity history.')) {
				chrome.runtime.sendMessage({ type: 'RESET_RISK_METRICS' }, (response) => {
					if (response && response.success) {
						alert('Risk metrics have been reset.');
						updateRiskStatus();
					}
				});
			}
		});
	}

	loadSettings();
	initAI();
});
