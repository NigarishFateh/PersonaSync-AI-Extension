/**
 * Content Script Error Boundary
 * Provides safe wrappers and initialization logic for content scripts
 */

const recoveryHandler = window.PersonaSyncRecoveryHandler || null;

class SafePlatformDetector {
    constructor() {
        this.platform = null;
    }

    async initialize() {
        // Wait for PlatformController to set the platform
        for (let i = 0; i < 10; i++) {
            // Check if PlatformController has set the platform
            if (window.PERSONASYNC_PLATFORM) {
                this.platform = window.PERSONASYNC_PLATFORM;
                console.log(`[PersonaSync] Platform detected: ${this.platform}`);
                break;
            }

            // Also check URL as fallback
            const hostname = window.location.hostname;
            if (hostname.includes('whatsapp.com')) {
                this.platform = 'whatsapp';
                break;
            } else if (hostname.includes('discord.com')) {
                this.platform = 'discord';
                break;
            } else if (hostname.includes('chat.google.com')) {
                this.platform = 'google-chat';
                break;
            } else if (hostname.includes('instagram.com')) {
                this.platform = 'instagram';
                break;
            }

            await new Promise(r => setTimeout(r, 200 * (i + 1)));
        }

        if (!this.platform) {
            console.warn('[PersonaSync] Could not detect platform after retries');
        }
    }

    async detectPlatform() {
        try {
            return this.platform || window.PERSONASYNC_PLATFORM || null;
        } catch (e) {
            recoveryHandler?.logError('detectPlatform', e, false);
            return null;
        }
    }
}

class SafeMessageObserver {
    constructor() {
        this.observer = null;
    }

    async initialize(config = {}) {
        // Wait for PersonaSyncMessageObserver to be available
        for (let i = 0; i < 5; i++) {
            if (window.PersonaSyncMessageObserver) {
                this.observer = new window.PersonaSyncMessageObserver(config);
                console.log('[PersonaSync] MessageObserver initialized');
                break;
            }
            await new Promise(r => setTimeout(r, 100 * (i + 1)));
        }

        if (!this.observer) {
            console.warn('[PersonaSync] MessageObserver not available');
        }
    }

    async startObserving() {
        try {
            if (!this.observer) return false;
            return await this.observer.startObserving();
        } catch (e) {
            recoveryHandler?.logError('startObserving', e, false);
            return false;
        }
    }

    async stopObserving() {
        try {
            if (!this.observer) return false;
            return await this.observer.stopObserving();
        } catch (e) {
            recoveryHandler?.logError('stopObserving', e, false);
            return false;
        }
    }
}

class ContentScriptBoundary {
    constructor() {
        this.initialized = false;
        this.platformDetector = new SafePlatformDetector();
        this.messageObserver = new SafeMessageObserver();
    }

    async initialize() {
        try {
            console.log('[PersonaSync] Initializing content boundary');

            // Wait for platform detection
            await this.platformDetector.initialize();

            const platform = await this.platformDetector.detectPlatform();
            if (!platform) {
                console.warn('[PersonaSync] Platform not detected - extension may not function');
                // Don't throw error, let PlatformController handle initialization
            } else {
                console.log(`[PersonaSync] Content boundary initialized for platform: ${platform}`);
            }

            this.initialized = true;
        } catch (e) {
            console.error('[PersonaSync] Error in content boundary initialization:', e);
            recoveryHandler?.logError('contentScriptInit', e, true);
        }
    }
}

// Start initialization
(async function () {
    if (window.PersonaSyncContentBoundary) {
        console.log('[PersonaSync] Content boundary already initialized');
        return;
    }

    const boundary = new ContentScriptBoundary();
    window.PersonaSyncContentBoundary = boundary;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => boundary.initialize());
    } else {
        await boundary.initialize();
    }
})();
