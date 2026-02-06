/**
 * Activity Logger
 * Audits all AI actions and behavioral changes
 */

class ActivityLogger {
    constructor() {
        this.storageKey = 'PersonaSyncAuditLog';
    }

    async log(action, details = {}) {
        const entry = {
            timestamp: new Date().toISOString(),
            action,
            details,
            platform: details.platform || 'unknown'
        };

        return new Promise((resolve) => {
            chrome.storage.local.get([this.storageKey], (data) => {
                const logs = data[this.storageKey] || [];
                logs.push(entry);

                // Keep only last 500 entries
                if (logs.length > 500) logs.shift();

                chrome.storage.local.set({ [this.storageKey]: logs }, resolve);
            });
        });
    }

    async getLogs() {
        return new Promise((resolve) => {
            chrome.storage.local.get([this.storageKey], (data) => resolve(data[this.storageKey] || []));
        });
    }

    async clearLogs() {
        return new Promise((resolve) => {
            chrome.storage.local.remove([this.storageKey], resolve);
        });
    }
}

// Global instance for background
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncAudit = new ActivityLogger();
    }
})();
