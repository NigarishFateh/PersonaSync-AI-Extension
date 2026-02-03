document.addEventListener('DOMContentLoaded', () => {
	const ids = [
		'toggleAutoSync', 'toggleNotifications', 'syncNowBtn', 'clearDataBtn', 'openDashboardBtn'
	];

	const els = {};
	ids.forEach(id => { els[id] = document.getElementById(id); });

	// Platform status buttons
	const platformButtons = document.querySelectorAll('.platform-status-btn');

	// Load saved settings
	const DEFAULTS = {
		autoSync: true,
		notifications: false,
		status: 'Active',
		platforms: {
			whatsapp: true,
			discord: true,
			google_chat: true,
			instagram: true
		}
	};

	function loadSettings() {
		chrome.storage.sync.get(['uiPrefs'], (res) => {
			const prefs = res.uiPrefs || DEFAULTS;
			els.toggleAutoSync.checked = !!prefs.autoSync;
			els.toggleNotifications.checked = !!prefs.notifications;
			document.querySelector('.status-text').textContent = prefs.status || DEFAULTS.status;

			// Update platform status buttons
			platformButtons.forEach(btn => {
				const platform = btn.closest('.platform-card').dataset.platform;
				const isActive = prefs.platforms && prefs.platforms[platform];
				if (isActive) {
					btn.classList.add('active');
					btn.textContent = 'Active';
				} else {
					btn.classList.remove('active');
					btn.textContent = 'Inactive';
				}
			});
		});
	}

	function saveSettings() {
		const prefs = {
			autoSync: !!els.toggleAutoSync.checked,
			notifications: !!els.toggleNotifications.checked,
			status: document.querySelector('.status-text').textContent,
			platforms: {}
		};

		// Save platform states
		platformButtons.forEach(btn => {
			const platform = btn.closest('.platform-card').dataset.platform;
			prefs.platforms[platform] = btn.classList.contains('active');
		});

		chrome.storage.sync.set({ uiPrefs: prefs });
	}

	// Wire settings toggles
	['toggleAutoSync', 'toggleNotifications']
		.forEach(k => {
			const el = els[k]; if (!el) return;
			el.addEventListener('change', () => { saveSettings(); });
		});

	// Wire platform status buttons
	platformButtons.forEach(btn => {
		btn.addEventListener('click', () => {
			if (btn.classList.contains('active')) {
				btn.classList.remove('active');
				btn.textContent = 'Inactive';
			} else {
				btn.classList.add('active');
				btn.textContent = 'Active';
			}
			saveSettings();
		});
	});

	// Sync now button shows a thinking indicator briefly
	els.syncNowBtn.addEventListener('click', async () => {
		const original = els.syncNowBtn.innerHTML;
		els.syncNowBtn.disabled = true;
		els.syncNowBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Thinking';
		// Simulate AI work (replace with real call/integration)
		await new Promise(r => setTimeout(r, 1200));
		els.syncNowBtn.innerHTML = original;
		els.syncNowBtn.disabled = false;
	});

	els.clearDataBtn.addEventListener('click', () => {
		chrome.storage.sync.remove('uiPrefs', () => { loadSettings(); });
	});

	els.openDashboardBtn.addEventListener('click', () => {
		const url = chrome.runtime.getURL('src/popup/dashboard.html');
		chrome.tabs.create({ url });
	});

	loadSettings();
});
