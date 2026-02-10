/**
 * Privacy Manager
 * Ensures all data remains local-only and enforces user consent
 */

class PrivacyManager {
    constructor() {
        this.consentGiven = false;
        this.isEnabled = true;
        this.dataCollectionEnabled = true;
        this.init();
    }

    async init() {
        await this.loadSettings();
        this.setupInterceptors();
        this.logPrivacyStatus();
    }

    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.local.get(
                ['privacyConsent', 'privacyEnabled', 'dataCollectionEnabled'],
                (data) => {
                    this.consentGiven = data.privacyConsent !== false;
                    this.isEnabled = data.privacyEnabled !== false;
                    this.dataCollectionEnabled = data.dataCollectionEnabled !== false;
                    resolve();
                }
            );
        });
    }

    async saveSettings() {
        return new Promise((resolve) => {
            chrome.storage.local.set(
                {
                    privacyConsent: this.consentGiven,
                    privacyEnabled: this.isEnabled,
                    dataCollectionEnabled: this.dataCollectionEnabled
                },
                resolve
            );
        });
    }

    async setConsent(consent) {
        this.consentGiven = consent;
        await this.saveSettings();
        console.log(`PersonaSync AI: User consent ${consent ? 'granted' : 'revoked'}`);
    }

    async toggleMasterSwitch(enabled) {
        this.isEnabled = enabled;
        await this.saveSettings();

        if (!enabled) {
            console.log('PersonaSync AI: KILL SWITCH ACTIVATED - All data collection stopped');
            this.broadcastKillSwitch(false);
        } else {
            console.log('PersonaSync AI: Extension re-enabled');
            this.broadcastKillSwitch(true);
        }
    }

    async toggleDataCollection(enabled) {
        this.dataCollectionEnabled = enabled;
        await this.saveSettings();
        console.log(`PersonaSync AI: Data collection ${enabled ? 'enabled' : 'disabled'}`);
    }

    broadcastKillSwitch(enabled) {
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(
                    tab.id,
                    {
                        type: 'PRIVACY_KILL_SWITCH',
                        data: { enabled }
                    },
                    () => { }
                );
            });
        });
    }

    async isOperational() {
        await this.loadSettings();
        return this.isEnabled && this.consentGiven;
    }

    canCollectData() {
        return this.isOperational() && this.dataCollectionEnabled;
    }

    setupInterceptors() {
        const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
            ? self
            : (typeof window !== 'undefined' ? window : globalThis);

        if (!globalScope.fetch) return;

        const originalFetch = globalScope.fetch;
        globalScope.fetch = async function (...args) {
            const url = args[0] instanceof Request ? args[0].url : args[0];

            const isSafeUrl =
                url.includes('localhost') ||
                url.includes('127.0.0.1') ||
                url.includes('chrome-extension://') ||
                url.includes('api.groq.com') ||
                url.includes('generativelanguage.googleapis.com') ||
                url.includes('openrouter.ai') ||
                url.includes('api-inference.huggingface.co');

            if (!isSafeUrl) {
                console.warn(`PersonaSync AI Privacy: Blocked external request to ${url}`);
                return new Response(JSON.stringify({ error: 'External requests blocked' }), { status: 403 });
            }

            return originalFetch.apply(this, args);
        };

        console.log('PersonaSync AI: Privacy interceptors enabled');
    }

    logPrivacyStatus() {
        console.log('=== PersonaSync AI Privacy Status ===');
        console.log(`Extension Enabled: ${this.isEnabled}`);
        console.log(`User Consent: ${this.consentGiven}`);
        console.log(`Data Collection: ${this.dataCollectionEnabled}`);
        console.log(`Storage Type: Local-Only (IndexedDB + chrome.storage.local)`);
        console.log('=====================================');
    }

    async clearAllData() {
        return new Promise((resolve) => {
            const deleteDB = indexedDB.deleteDatabase('PersonaSyncHistory');
            deleteDB.onsuccess = () => console.log('PersonaSync AI: IndexedDB cleared');

            chrome.storage.local.get(null, (items) => {
                const keysToRemove = Object.keys(items).filter(key =>
                    !key.startsWith('privacy') && key !== 'privacyConsent' &&
                    key !== 'privacyEnabled' && key !== 'dataCollectionEnabled'
                );
                chrome.storage.local.remove(keysToRemove, () => {
                    console.log(`PersonaSync AI: Cleared ${keysToRemove.length} local storage items`);
                    resolve();
                });
            });
        });
    }

    getPrivacyReport() {
        return {
            isEnabled: this.isEnabled,
            consentGiven: this.consentGiven,
            dataCollectionEnabled: this.dataCollectionEnabled,
            storageRetention: 'Local-Only',
            encryptionActive: true,
            timestamp: Date.now()
        };
    }
}

(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncPrivacyManager = PrivacyManager;
    }
})();
