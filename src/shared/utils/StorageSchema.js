/**
 * PersonaSync AI - Storage Schema & Migration Utility
 * Standardizes where and how settings are stored to prevent state drift.
 */

(function () {
    'use strict';

    const StorageSchema = {
        // Default values for sync storage (cross-device settings)
        SYNC_DEFAULTS: {
            uiPrefs: {
                styleOverride: 'auto',
                emojiIntensity: 50,
                responseSpeed: 50,
                userTonePreference: 'casual',
                replyLengthPreference: 50,
                activeVoice: 'personal',
                crossPlatformContext: true,
                platforms: {
                    whatsapp: true,
                    discord: true,
                    google_chat: true,
                    instagram: true
                },
                selectedModel: 'smart'
            },
            approvalMode: 'auto-send', // 'auto-send', 'smart', 'manual'
            language: 'auto',
            safetyPolicy: 'standard' // 'standard', 'loose', 'strict'
        },

        // Default values for local storage (device-specific or large data)
        LOCAL_DEFAULTS: {
            onboardingComplete: false,
            privacyEnabled: true,
            dataCollectionEnabled: true,
            personalityLocked: false,
            memorySettings: {
                retentionDays: 30,
                maxCount: 2000
            },
            disabledChats: [] // Format: ["platform:id", ...]
        },

        /**
         * Initialize storage with defaults if keys are missing
         */
        async initialize() {
            // Initialize Sync
            const syncData = await new Promise(resolve => chrome.storage.sync.get(null, resolve));
            const syncUpdates = {};

            Object.keys(this.SYNC_DEFAULTS).forEach(key => {
                if (syncData[key] === undefined) {
                    syncUpdates[key] = this.SYNC_DEFAULTS[key];
                }
            });

            if (Object.keys(syncUpdates).length > 0) {
                await new Promise(resolve => chrome.storage.sync.set(syncUpdates, resolve));
                console.log('PersonaSync AI: Initialized sync storage defaults');
            }

            // Initialize Local
            const localData = await new Promise(resolve => chrome.storage.local.get(null, resolve));
            const localUpdates = {};

            Object.keys(this.LOCAL_DEFAULTS).forEach(key => {
                if (localData[key] === undefined) {
                    localUpdates[key] = this.LOCAL_DEFAULTS[key];
                }
            });

            if (Object.keys(localUpdates).length > 0) {
                await new Promise(resolve => chrome.storage.local.set(localUpdates, resolve));
                console.log('PersonaSync AI: Initialized local storage defaults');
            }
        },

        /**
         * Migrate legacy keys to the new structure
         */
        async migrate() {
            const localData = await new Promise(resolve => chrome.storage.local.get(null, resolve));

            // Example: Migrate old 'isEnabled' to 'privacyEnabled'
            if (localData.isEnabled !== undefined) {
                await chrome.storage.local.set({ privacyEnabled: localData.isEnabled });
                await chrome.storage.local.remove('isEnabled');
                console.log('PersonaSync AI: Migrated isEnabled to privacyEnabled');
            }

            // Example: Migrate old 'settings.approvalMode' to top-level sync key
            if (localData.settings && localData.settings.approvalMode) {
                await chrome.storage.sync.set({ approvalMode: localData.settings.approvalMode });
                // We keep old settings for now to avoid breaking other components if they read it
            }

            // Force update to auto-send if currently manual (Dev Enablement)
            const syncData = await new Promise(resolve => chrome.storage.sync.get(['approvalMode'], resolve));
            if (syncData.approvalMode === 'manual') {
                await chrome.storage.sync.set({ approvalMode: 'auto-send' });
                console.log('PersonaSync AI: Automatically switched approvalMode to auto-send');
            }
        }
    };

    const globalScope = (typeof self !== 'undefined' && (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncStorage = StorageSchema;
    }
})();
