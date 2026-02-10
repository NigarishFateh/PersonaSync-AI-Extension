/**
 * Content Script Error Boundary
 * Logic moved from older errorBoundary.js
 */

const recoveryHandler = window.PersonaSyncRecoveryHandler || null;

class SafePlatformDetector {
    constructor() {
        this.detector = null;
    }

    async initialize() {
        // Retry logic to wait for PlatformDetector.js to load
        for (let i = 0; i < 5; i++) {
            if (window.PersonaSyncDetector) {
                this.detector = window.PersonaSyncDetector;
                break;
            }
            await new Promise(r => setTimeout(r, 100 * (i + 1)));
        }
    }

    async detectPlatform() {
        try {
            if (!this.detector) return null;
            return await this.detector.detectPlatform();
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
        if (window.PersonaSyncMessageObserver) {
            this.observer = new window.PersonaSyncMessageObserver(config);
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
            await this.platformDetector.initialize();
            await this.messageObserver.initialize();

            const platform = await this.platformDetector.detectPlatform();
            if (!platform) console.warn('[PersonaSync] Platform not detected');

            this.initialized = true;
        } catch (e) {
            recoveryHandler?.logError('contentScriptInit', e, true);
        }
    }
}

// Start initialization
(async function () {
    if (window.PersonaSyncContentBoundary) return;

    const boundary = new ContentScriptBoundary();
    window.PersonaSyncContentBoundary = boundary;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => boundary.initialize());
    } else {
        await boundary.initialize();
    }
})();
