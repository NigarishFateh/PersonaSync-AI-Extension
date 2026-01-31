document.addEventListener('DOMContentLoaded', () => {
	const ids = [
		'toggleWhatsApp','toggleDiscord','toggleGoogleChat','toggleInstagram',
		'toggleAutoSync','toggleNotifications','syncNowBtn','clearDataBtn','openDashboardBtn'
	];

	const els = {};
	ids.forEach(id => { els[id] = document.getElementById(id); });

	// Load saved settings
	const DEFAULTS = {
		platforms: { whatsapp: true, discord: true, googleChat: true, instagram: true },
		autoSync: true,
		notifications: true,
		status: 'Active'
	};

	function loadSettings(){
		chrome.storage.sync.get(['uiPrefs'], (res) => {
			const prefs = res.uiPrefs || DEFAULTS;
			els.toggleWhatsApp.checked = !!prefs.platforms.whatsapp;
			els.toggleDiscord.checked = !!prefs.platforms.discord;
			els.toggleGoogleChat.checked = !!prefs.platforms.googleChat;
			els.toggleInstagram.checked = !!prefs.platforms.instagram;
			els.toggleAutoSync.checked = !!prefs.autoSync;
			els.toggleNotifications.checked = !!prefs.notifications;
			document.querySelector('.status-text').textContent = prefs.status || DEFAULTS.status;
		});
	}

	function saveSettings(){
		const prefs = {
			platforms: {
				whatsapp: !!els.toggleWhatsApp.checked,
				discord: !!els.toggleDiscord.checked,
				googleChat: !!els.toggleGoogleChat.checked,
				instagram: !!els.toggleInstagram.checked
			},
			autoSync: !!els.toggleAutoSync.checked,
			notifications: !!els.toggleNotifications.checked,
			status: document.querySelector('.status-text').textContent
		};
		chrome.storage.sync.set({ uiPrefs: prefs });
	}

	// Wire toggles
	['toggleWhatsApp','toggleDiscord','toggleGoogleChat','toggleInstagram','toggleAutoSync','toggleNotifications']
		.forEach(k => {
			const el = els[k]; if(!el) return;
			el.addEventListener('change', () => { saveSettings(); });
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
		const url = chrome.runtime.getURL('popup-ui/dashboard.html');
		chrome.tabs.create({ url });
	});

	loadSettings();
});
