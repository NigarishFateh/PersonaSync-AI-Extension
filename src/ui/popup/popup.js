/**
 * PersonaSync AI - Main Popup Controller (Refactored)
 * Robust management with null-guards and modular architecture
 */

document.addEventListener('DOMContentLoaded', async () => {
	// 0. Global Elements Mapping with Null-Guards
	const elementIds = [
		'toggleAutoSync', 'togglePrivacyShield', 'toggleAutoReply', 'approvalModeSelect', 'toggleMasterSwitch', 'toggleDataCollection',
		'clearDataBtn', 'testGenerateBtn', 'testInput', 'testOutput', 'aiStatus',
		'syncNowBtn', 'exportBtnAlt', 'viewRiskStatsBtn', 'resetRiskMetricsBtn',
		'styleOverrideSelect', 'emojiIntensity', 'responseSpeed', 'calibratePersonalityBtn', 'disabledChatsList',
		'openStyleTrainingBtn', 'activeContextSection', 'activeContactName', 'activePlatformName', 'tuneContactBtn', 'modelSelect',
		'maxRepliesPerHour', 'randomDelayMin', 'randomDelayMax', 'contactCategorySelect', 'safetyPolicySelect',
		'frequentPhrasesList', 'commonEmojisList', 'addPhraseBtn', 'addEmojiBtn',
		'statsMessages', 'statsReplies', 'statsAccuracy',
		'modePersonalBtn', 'modeTeamBtn', 'teamRoleSelect', 'teamRoleSection', 'importTeamRoleBtn',
		'toggleNoAIZone', 'lockBadge', 'togglePersonalityLock', 'resetPersonalityBtn',
		'forgetContactBtn', 'retentionDaysSelect', 'memoryCapacitySelect',
		'consistencyScoreVal', 'consistencyBar', 'badgeContainer', 'voiceConceptInfo'
	];

	const els = {};
	elementIds.forEach(id => {
		const el = document.getElementById(id);
		if (el) els[id] = el;
	});

	const utils = window.PersonaSyncUtils || {
		showNotification: (m) => console.log(m),
		triggerPulse: () => { },
		updateSliderGradient: () => { }
	};

	try {
		// 1. Onboarding Protection
		const onboardingStatus = await new Promise(resolve => {
			chrome.storage.local.get(['onboardingComplete'], (res) => resolve(res.onboardingComplete));
		});

		if (!onboardingStatus) {
			window.location.href = 'onboarding.html';
			return;
		}

		// 2. Optimized Module Initialization (Lazy Loading & Hardened Bootstrap)
		const initializedModules = new Set();
		if (window.PersonaSyncTabs) window.PersonaSyncTabs.init();

		function bootstrapModule(tabId) {
			if (initializedModules.has(tabId)) return;

			const moduleMap = {
				'dashboard': window.PersonaSyncDashboard,
				'identity': window.PersonaSyncIdentity,
				'advanced': window.PersonaSyncAdvanced,
				'importer': window.PersonaSyncImporter
			};

			const mod = moduleMap[tabId];
			if (mod && typeof mod.init === 'function') {
				console.log(`PersonaSync AI: Bootstrapping ${tabId} module`);
				mod.init(els);
				initializedModules.add(tabId);
			} else {
				console.warn(`PersonaSync AI: Module ${tabId} not found or not ready yet`);
			}
		}

		document.addEventListener('ps-tab-changed', (e) => {
			bootstrapModule(e.detail.tabId);
		});

		// Immediate check for current active tab (handles race condition with tabs.js)
		const activeTabBtn = document.querySelector('.tab-btn.active');
		if (activeTabBtn) {
			const activeTab = activeTabBtn.dataset.tab;
			setTimeout(() => bootstrapModule(activeTab), 50);
		}

		// 3. Debounced Settings Persistence
		let saveTimeout = null;
		function debouncedSave() {
			if (saveTimeout) clearTimeout(saveTimeout);
			saveTimeout = setTimeout(() => {
				saveSettings();
				utils.showNotification('Settings saved', 'success');
			}, 1000);
		}

		function loadSettings() {
			chrome.storage.sync.get(['uiPrefs', 'approvalMode', 'safetyPolicy'], (res) => {
				const schema = window.PersonaSyncStorage?.SYNC_DEFAULTS?.uiPrefs || {};
				const prefs = res.uiPrefs || schema;

				if (els.toggleAutoReply) els.toggleAutoReply.checked = res.approvalMode === 'auto-send';
				if (els.styleOverrideSelect) els.styleOverrideSelect.value = prefs.styleOverride || 'auto';
				if (els.safetyPolicySelect) els.safetyPolicySelect.value = res.safetyPolicy || 'standard';

				// Apply numeric preferences
				if (els.emojiIntensity) {
					els.emojiIntensity.value = prefs.emojiIntensity || 50;
					utils.updateSliderGradient(els.emojiIntensity, els.emojiIntensity.value);
				}
				if (els.responseSpeed) {
					els.responseSpeed.value = prefs.responseSpeed || 50;
					utils.updateSliderGradient(els.responseSpeed, els.responseSpeed.value);
				}

				// Reflect specific style training results if elements exist (e.g. in Identity)
				if (els.toneVal) els.toneVal.textContent = prefs.userTonePreference || 'Auto';

				// Platforms
				document.querySelectorAll('.platform-tile').forEach(tile => {
					const p = tile.dataset.platform;
					if (prefs.platforms && prefs.platforms[p]) tile.classList.add('active');
				});
			});

			chrome.storage.local.get(['privacyEnabled', 'dataCollectionEnabled', 'personalityLocked', 'memorySettings'], (res) => {
				if (els.toggleMasterSwitch) els.toggleMasterSwitch.checked = res.privacyEnabled !== false;
				if (els.toggleDataCollection) els.toggleDataCollection.checked = res.dataCollectionEnabled !== false;
				if (els.togglePersonalityLock) els.togglePersonalityLock.checked = !!res.personalityLocked;

				const mem = res.memorySettings || { retentionDays: 30, maxCount: 2000 };
				if (els.retentionDaysSelect) els.retentionDaysSelect.value = mem.retentionDays;
				if (els.memoryCapacitySelect) els.memoryCapacitySelect.value = mem.maxCount;
			});
		}

		async function saveSettings() {
			// Fetch current prefs first to avoid wiping training data
			const current = await new Promise(resolve => chrome.storage.sync.get(['uiPrefs'], resolve));
			const oldPrefs = current.uiPrefs || {};

			const newPrefs = {
				...oldPrefs, // Keep training keys (userTonePreference, etc.)
				styleOverride: els.styleOverrideSelect ? els.styleOverrideSelect.value : 'auto',
				emojiIntensity: els.emojiIntensity ? parseInt(els.emojiIntensity.value) : 50,
				responseSpeed: els.responseSpeed ? parseInt(els.responseSpeed.value) : 50,
				platforms: {}
			};

			document.querySelectorAll('.platform-tile').forEach(tile => {
				if (tile.dataset.platform) newPrefs.platforms[tile.dataset.platform] = tile.classList.contains('active');
			});

			chrome.storage.sync.set({
				uiPrefs: newPrefs,
				approvalMode: els.toggleAutoReply?.checked ? 'auto-send' : 'manual',
				safetyPolicy: els.safetyPolicySelect ? els.safetyPolicySelect.value : 'standard'
			});
		}

		// 4. Global Event Listeners (Delegated)
		if (els.toggleAutoReply) {
			els.toggleAutoReply.addEventListener('change', () => {
				saveSettings();
				// Also notify SW to update live instance
				chrome.runtime.sendMessage({
					type: 'SET_APPROVAL_MODE',
					data: { mode: els.toggleAutoReply.checked ? 'auto-send' : 'manual' }
				});
			});
		}

		if (els.emojiIntensity) {
			els.emojiIntensity.addEventListener('input', (e) => {
				utils.updateSliderGradient(els.emojiIntensity, e.target.value);
				debouncedSave();
			});
		}

		if (els.responseSpeed) {
			els.responseSpeed.addEventListener('input', (e) => {
				utils.updateSliderGradient(els.responseSpeed, e.target.value);
				debouncedSave();
			});
		}

		if (els.styleOverrideSelect) {
			els.styleOverrideSelect.addEventListener('change', () => saveSettings());
		}

		if (els.safetyPolicySelect) {
			els.safetyPolicySelect.addEventListener('change', () => saveSettings());
		}

		document.addEventListener('ps-mode-change', (e) => {
			const { setting } = e.detail;
			if (setting.override && els.styleOverrideSelect) els.styleOverrideSelect.value = setting.override;
			if (setting.emoji !== null && els.emojiIntensity) {
				els.emojiIntensity.value = setting.emoji;
				utils.updateSliderGradient(els.emojiIntensity, setting.emoji);
			}
			saveSettings();
		});

		document.addEventListener('ps-refresh-stats', () => {
			if (window.PersonaSyncDashboard) window.PersonaSyncDashboard.updateStats();
		});

		document.addEventListener('ps-refresh-settings', () => loadSettings());

		// 5. Initial Load
		loadSettings();

	} catch (err) {
		console.error('PersonaSync AI: Critical popup failure', err);
		if (window.PersonaSyncErrorBoundary) {
			window.PersonaSyncErrorBoundary.handleError(err, 'Popup-Init', 0);
		}
	}
});
