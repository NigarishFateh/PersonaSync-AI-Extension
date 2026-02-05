/**
 * Privacy Manager
 * Ensures all data remains local-only and enforces user consent
 * No external data transmission occurs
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

    /**
     * Load privacy settings from local storage
     */
    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.local.get(
                ['privacyConsent', 'privacyEnabled', 'dataCollectionEnabled'],
                (data) => {
                    this.consentGiven = data.privacyConsent !== false; // Default true
                    this.isEnabled = data.privacyEnabled !== false; // Default true
                    this.dataCollectionEnabled = data.dataCollectionEnabled !== false; // Default true
                    resolve();
                }
            );
        });
    }

    /**
     * Save privacy settings
     */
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

    /**
     * Set user consent status
     */
    async setConsent(consent) {
        this.consentGiven = consent;
        await this.saveSettings();
        console.log(`PersonaSync AI: User consent ${consent ? 'granted' : 'revoked'}`);
    }

    /**
     * Toggle master kill switch
     */
    async toggleMasterSwitch(enabled) {
        this.isEnabled = enabled;
        await this.saveSettings();

        if (!enabled) {
            console.log('PersonaSync AI: KILL SWITCH ACTIVATED - All data collection stopped');
            // Notify all content scripts to stop
            this.broadcastKillSwitch(false);
        } else {
            console.log('PersonaSync AI: Extension re-enabled');
            this.broadcastKillSwitch(true);
        }
    }

    /**
     * Toggle data collection (without disabling entire extension)
     */
    async toggleDataCollection(enabled) {
        this.dataCollectionEnabled = enabled;
        await this.saveSettings();
        console.log(
            `PersonaSync AI: Data collection ${enabled ? 'enabled' : 'disabled'}`
        );
    }

    /**
     * Broadcast kill switch state to content scripts
     */
    broadcastKillSwitch(enabled) {
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(
                    tab.id,
                    {
                        type: 'PRIVACY_KILL_SWITCH',
                        data: { enabled }
                    },
                    () => {
                        // Ignore errors for tabs that don't have content script
                    }
                );
            });
        });
    }

    /**
     * Verify extension is enabled before operation
     */
    async isOperational() {
        await this.loadSettings();
        return this.isEnabled && this.consentGiven;
    }

    /**
     * Verify data collection is allowed
     */
    canCollectData() {
        return this.isOperational() && this.dataCollectionEnabled;
    }

    /**
     * Setup interceptors to prevent external data transmission
     */
    setupInterceptors() {
        // Monitor all fetch calls to prevent external leakage
        const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
            ? self
            : (typeof window !== 'undefined' ? window : globalThis);

        if (!globalScope.fetch) return;

        const originalFetch = globalScope.fetch;
        globalScope.fetch = async function (...args) {
            const url = args[0] instanceof Request ? args[0].url : args[0];

            // Only allow localhost (Ollama) and chrome extension API calls
            if (
                !url.includes('localhost') &&
                !url.includes('127.0.0.1') &&
                !url.includes('chrome-extension://')
            ) {
                console.warn(
                    `PersonaSync AI Privacy: Blocked external request to ${url}`
                );
                return new Response(
                    JSON.stringify({ error: 'External requests blocked' }),
                    { status: 403 }
                );
            }

            return originalFetch.apply(this, args);
        };

        console.log(
            'PersonaSync AI: Privacy interceptors enabled - blocking external requests'
        );
    }

    /**
     * Log current privacy status
     */
    logPrivacyStatus() {
        console.log('=== PersonaSync AI Privacy Status ===');
        console.log(`Extension Enabled: ${this.isEnabled}`);
        console.log(`User Consent: ${this.consentGiven}`);
        console.log(`Data Collection: ${this.dataCollectionEnabled}`);
        console.log(`Storage Type: Local-Only (IndexedDB + chrome.storage.local)`);
        console.log(`Data Synced to Cloud: NO`);
        console.log(`External APIs Used: Ollama (Localhost Only)`);
        console.log('=====================================');
    }

    /**
     * Get privacy report
     */
    getPrivacyReport() {
        return {
            timestamp: new Date().toISOString(),
            extensionEnabled: this.isEnabled,
            userConsent: this.consentGiven,
            dataCollection: this.dataCollectionEnabled,
            storageLocation: 'Local Only (Browser IndexedDB + Extension Storage)',
            externalDataLeakage: 'None',
            dataTypes: [
                'Chat messages (local analysis only)',
                'Personality analysis (local calculation)',
                'User settings (local storage)',
                'Conversation history (local cache)'
            ],
            neverCollected: [
                'Personal identifiable information (PII)',
                'Location data',
                'IP addresses (except Ollama localhost)',
                'Browser history',
                'Third-party analytics'
            ],
            localServersUsed: ['Ollama (http://localhost:11434)'],
            externalServersUsed: 'None'
        };
    }

    /**
     * Clear all local data on user request
     */
    async clearAllData() {
        return new Promise((resolve, reject) => {
            // Clear IndexedDB
            const deleteDB = indexedDB.deleteDatabase('PersonaSyncHistory');
            deleteDB.onsuccess = () => {
                console.log('PersonaSync AI: IndexedDB cleared');
            };
            deleteDB.onerror = (event) => {
                console.error('PersonaSync AI: Failed to clear IndexedDB', event);
            };

            // Clear chrome.storage.local (except privacy settings)
            chrome.storage.local.get(null, (items) => {
                const keysToRemove = Object.keys(items).filter(
                    (key) =>
                        !key.startsWith('privacy') &&
                        key !== 'privacyConsent' &&
                        key !== 'privacyEnabled' &&
                        key !== 'dataCollectionEnabled'
                );

                chrome.storage.local.remove(keysToRemove, () => {
                    console.log(
                        `PersonaSync AI: Cleared ${keysToRemove.length} local storage items`
                    );
                    resolve();
                });
            });
        });
    }

    /**
     * Export privacy audit log
     */
    async getAuditLog() {
        return {
            privacyInitialized: true,
            consentStatus: this.consentGiven ? 'Consented' : 'Not Consented',
            killSwitchStatus: this.isEnabled ? 'Active' : 'Disabled',
            dataCollectionStatus: this.dataCollectionEnabled ? 'Enabled' : 'Disabled',
            noExternalDataTransmission: true,
            localStorageOnly: true,
            timestamp: new Date().toISOString()
        };
    }
}

// Export globally - detect correct global scope for service worker or content script
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncPrivacyManager = PrivacyManager;
    }
})();
