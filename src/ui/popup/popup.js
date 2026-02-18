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
		'consistencyScoreVal', 'consistencyBar', 'badgeContainer', 'voiceConceptInfo',
		'emojiIntensityVal', 'responseSpeedVal', 'toneVal', 'toggleSimulatedTyping',
		'chatImportFile', 'fileUploadTrigger', 'importChatBtn', 'fileName', 'importStatus',
		'importProgressBar', 'importPercentage', 'importCount', 'importProgress',
		'participantMapping', 'importSenderSelect', 'importContactSelect',
		'viewWeeklyReportBtn', 'shareProfileBtn', 'importProfileBtn',
		'apiKeyGroq', 'apiKeyGemini', 'apiKeyOpenRouter', 'apiKeyHuggingFace', 'saveApiKeysBtn',
		'privacyLink', 'supportLink'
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

			const modsToInit = [tabId];
			if (tabId === 'advanced') modsToInit.push('importer');

			modsToInit.forEach(mid => {
				if (initializedModules.has(mid)) return;
				const mod = moduleMap[mid];
				if (mod && typeof mod.init === 'function') {
					console.log(`PersonaSync AI: Bootstrapping ${mid} module`);
					mod.init(els);
					initializedModules.add(mid);
				} else {
					console.warn(`PersonaSync AI: Module ${mid} not found or not ready yet`);
				}
			});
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

		// 4. Compliance Link Handlers
		if (els.privacyLink) {
			els.privacyLink.addEventListener('click', (e) => {
				e.preventDefault();
				utils.showNotification('Please see PRIVACY_POLICY.md in the extension folder.', 'info');
			});
		}

		if (els.supportLink) {
			els.supportLink.addEventListener('click', (e) => {
				e.preventDefault();
				utils.showNotification('Support available at support@personasync.ai', 'info');
			});
		}

		// Identity Linking and Tuning UI (moved from a module or intended for main scope)
		if (els.linkIdentityBtn) {
			els.linkIdentityBtn.onclick = () => openLinkModal();
		}

		if (els.tuneContactBtn) {
			els.tuneContactBtn.onclick = () => {
				// TODO: Open advanced tuning modal (future)
				utils.showNotification('Advanced tuning coming soon!', 'info');
			};
		}

		async function openLinkModal() {
			const utils = window.PersonaSyncUtils;

			// Get active tab and context dynamically
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
			if (!tab) return;

			const res = await chrome.storage.local.get(['activeContexts']);
			const context = res.activeContexts?.[tab.id];

			if (!context || !context.contactName) {
				utils.showNotification("No active chat detected.", "warning");
				return;
			}

			const platform = context.platform;
			const contactName = context.contactName;

			// reuse the custom modal
			const modal = document.getElementById('customModal');
			// Use IDs from HTML
			const content = document.getElementById('modalBody');
			const title = document.getElementById('modalTitle');
			const confirmBtn = document.getElementById('modalConfirm');
			const cancelBtn = document.getElementById('modalCancel');

			if (!modal || !content || !title) {
				console.error('PersonaSync AI: Modal elements missing from DOM');
				return;
			}

			modal.classList.add('active');
			title.textContent = `Link Identity: ${contactName}`;
			content.innerHTML = '<div style="padding:20px; text-align:center;">Loading connected profiles...</div>';

			if (cancelBtn) {
				cancelBtn.style.display = 'block';
				cancelBtn.textContent = 'Close';
				cancelBtn.onclick = () => modal.classList.remove('active');
			}

			if (confirmBtn) {
				confirmBtn.style.display = 'none'; // Hidden until candidate selected
			}

			try {
				// Fetch current links
				const linksProm = new Promise(resolve =>
					chrome.runtime.sendMessage({
						type: 'GET_LINKED_IDENTITIES',
						data: { platform, conversationId: contactName }
					}, resolve)
				);

				// Fetch all profiles (candidates)
				const allProm = new Promise(resolve =>
					chrome.runtime.sendMessage({ type: 'GET_ALL_PROFILES' }, resolve)
				);

				const [linksRes, allRes] = await Promise.all([linksProm, allProm]);

				const linked = linksRes?.links || [];
				const candidates = allRes?.profiles || [];

				// Build UI
				let html = `<div style="text-align:left; font-size:12px;">`;

				// Active Links Section
				if (linked.length > 0) {
					html += `<div style="margin-bottom:12px;">
            <div style="font-weight:700; margin-bottom:4px;">Connected Profiles:</div>
            ${linked.map(l => `
              <div style="display:flex; justify-content:space-between; align-items:center; background:var(--primary-50); padding:6px; border-radius:6px; margin-bottom:4px;">
                <span>${l.platform} / ${l.conversationId}</span>
                <button class="unlink-btn" data-platform="${l.platform}" data-id="${l.conversationId}" style="border:none; background:none; cursor:pointer; color:red;">❌</button>
              </div>
            `).join('')}
          </div>`;
				} else {
					html += `<div style="margin-bottom:12px; color:var(--neutral-500);">No other profiles linked yet.</div>`;
				}

				// Link New Section
				html += `<div style="border-top:1px solid var(--neutral-200); paddingTop:12px; margin-top:12px;">
          <div style="font-weight:700; margin-bottom:4px;">Link Another Profile:</div>
          <select id="linkCandidateSelect" style="width:100%; padding:6px; margin-bottom:8px; border-radius:6px; border:1px solid var(--neutral-300);">
            <option value="">Select a profile...</option>
            ${candidates
						.filter(c => !(c.platform === platform && (c.contactName || c.conversationId) === contactName)) // Exclude self
						.filter(c => !linked.some(l => l.platform === c.platform && l.conversationId === (c.contactName || c.conversationId))) // Exclude already linked
						.map(c => `<option value="${c.platform}|${c.contactName || c.conversationId}">[${c.platform}] ${c.contactName || c.conversationId}</option>`)
						.join('')}
          </select>
          <button id="confirmLinkBtn" class="action-btn primary" style="width:100%;">Link Selected Profile</button>
        </div>
        </div>`;

				content.innerHTML = html;

				// event listeners for the dynamic content
				content.querySelectorAll('.unlink-btn').forEach(btn => {
					btn.onclick = async () => {
						const p = btn.dataset.platform;
						const id = btn.dataset.id;
						await new Promise(r => chrome.runtime.sendMessage({
							type: 'UNLINK_IDENTITY',
							data: { targetPlatform: p, targetId: id }
						}, r));
						openLinkModal(); // Refresh
					};
				});

				const confirmBtnBound = document.getElementById('modalConfirm');
				if (confirmBtnBound) {
					confirmBtnBound.style.display = 'block';
					confirmBtnBound.textContent = 'Link Selected Profile';
					confirmBtnBound.onclick = async () => {
						const val = content.querySelector('#linkCandidateSelect').value;
						if (!val) return;
						const [targetPlatform, targetId] = val.split('|');

						let myIdentityId = linked.length > 0 ? linked[0].identityId : null;

						if (!myIdentityId) {
							// Create one for ME
							const res = await new Promise(r => chrome.runtime.sendMessage({
								type: 'LINK_IDENTITY',
								data: { targetPlatform: platform, targetId: contactName } // Create new ID
							}, r));
							myIdentityId = res.identityId;
						}

						// Now link target
						await new Promise(r => chrome.runtime.sendMessage({
							type: 'LINK_IDENTITY',
							data: { targetPlatform, targetId, identityId: myIdentityId }
						}, r));

						openLinkModal(); // Refresh
					};
				}

			} catch (err) {
				content.innerHTML = `<div style="color:red;">Error: ${err.message}</div>`;
			}
		}

		async function loadSettings() {
			// Fetch both sync and local data to handle potential mismatches/migration gaps
			const [syncRes, localRes] = await Promise.all([
				new Promise(r => chrome.storage.sync.get(['uiPrefs', 'approvalMode', 'safetyPolicy'], r)),
				new Promise(r => chrome.storage.local.get(['approvalMode', 'privacyEnabled', 'dataCollectionEnabled', 'personalityLocked', 'memorySettings'], r))
			]);

			const schema = window.PersonaSyncStorage?.SYNC_DEFAULTS?.uiPrefs || {};
			const prefs = syncRes.uiPrefs || schema;

			// Strictly use sync for approvalMode (Content Scripts only use Sync)
			const currentMode = syncRes.approvalMode || 'manual';
			if (els.toggleAutoReply) els.toggleAutoReply.checked = currentMode === 'auto-send';

			if (els.styleOverrideSelect) els.styleOverrideSelect.value = prefs.styleOverride || 'auto';
			if (els.safetyPolicySelect) els.safetyPolicySelect.value = syncRes.safetyPolicy || 'standard';

			// Apply numeric preferences
			if (els.emojiIntensity) {
				els.emojiIntensity.value = prefs.emojiIntensity || 50;
				utils.updateSliderGradient(els.emojiIntensity, els.emojiIntensity.value);
				if (els.emojiIntensityVal) els.emojiIntensityVal.textContent = `${els.emojiIntensity.value}%`;
			}
			if (els.responseSpeed) {
				const speed = prefs.responseSpeed || 50;
				els.responseSpeed.value = speed;
				utils.updateSliderGradient(els.responseSpeed, speed);
				if (els.responseSpeedVal) {
					let label = 'Normal';
					if (speed < 30) label = 'Slow';
					else if (speed > 70) label = 'Fast';
					else label = 'Normal';
					els.responseSpeedVal.textContent = label;
				}
			}

			// Reflect specific style training results if elements exist (e.g. in Identity)
			if (els.toneVal) els.toneVal.textContent = prefs.userTonePreference || 'Auto';

			// Platforms
			document.querySelectorAll('.platform-tile').forEach(tile => {
				const p = tile.dataset.platform;
				if (prefs.platforms && prefs.platforms[p]) tile.classList.add('active');
			});

			if (els.toggleSimulatedTyping) els.toggleSimulatedTyping.checked = prefs.simulatedTyping !== false;

			// Local Settings
			if (els.toggleMasterSwitch) els.toggleMasterSwitch.checked = localRes.privacyEnabled !== false;
			if (els.toggleDataCollection) els.toggleDataCollection.checked = localRes.dataCollectionEnabled !== false;
			if (els.togglePersonalityLock) els.togglePersonalityLock.checked = !!localRes.personalityLocked;

			const mem = localRes.memorySettings || { retentionDays: 30, maxCount: 2000 };
			if (els.retentionDaysSelect) els.retentionDaysSelect.value = mem.retentionDays;
			if (els.memoryCapacitySelect) els.memoryCapacitySelect.value = mem.maxCount;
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

			newPrefs.simulatedTyping = els.toggleSimulatedTyping ? els.toggleSimulatedTyping.checked : true;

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
				const val = e.target.value;
				utils.updateSliderGradient(els.emojiIntensity, val);
				if (els.emojiIntensityVal) els.emojiIntensityVal.textContent = `${val}%`;
				debouncedSave();
			});
		}

		if (els.responseSpeed) {
			els.responseSpeed.addEventListener('input', (e) => {
				const val = parseInt(e.target.value);
				utils.updateSliderGradient(els.responseSpeed, val);

				if (els.responseSpeedVal) {
					let label = 'Normal';
					if (val < 30) label = 'Slow';
					else if (val > 70) label = 'Fast';
					else label = 'Normal';
					els.responseSpeedVal.textContent = label;
				}
				debouncedSave();
			});
		}

		if (els.styleOverrideSelect) {
			els.styleOverrideSelect.addEventListener('change', () => saveSettings());
		}

		if (els.safetyPolicySelect) {
			els.safetyPolicySelect.addEventListener('change', () => saveSettings());
		}

		if (els.toggleSimulatedTyping) {
			els.toggleSimulatedTyping.addEventListener('change', () => saveSettings());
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
		await loadSettings();

		// Auto-scroll main content to top on initial load
		const mainContent = document.querySelector('.main-content');
		if (mainContent) {
			mainContent.scrollTop = 0;
		}

	} catch (err) {
		console.error('PersonaSync AI: Critical popup failure', err);
		if (window.PersonaSyncErrorBoundary) {
			window.PersonaSyncErrorBoundary.handleError(err, 'Popup-Init', 0);
		} else {
			// Fallback UI if ErrorBoundary not loaded
			const msg = err && err.message ? err.message : 'Unknown error';
			document.body.innerHTML = `
				<div style="padding:20px; text-align:center; color:#e53e3e; font-family:sans-serif;">
					<h3>Extension Error</h3>
					<p>Failed to initialize popup.</p>
					<p style="font-size:11px; margin-top:10px; background:#fff1f0; padding:8px; border-radius:4px;">${msg}</p>
					<button onclick="location.reload()" style="margin-top:15px; padding:8px 16px; background:#e53e3e; color:white; border:none; border-radius:4px; cursor:pointer;">Retry</button>
				</div>
			`;
		}
	}
});
