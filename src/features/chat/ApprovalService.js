/**
 * Approval Service
 */

class ApprovalService {
    constructor() {
        this.modal = null;
        this.approvalMode = 'auto-send';
        this.init();
    }

    async init() {
        if (window.PersonaSyncApprovalModal) this.modal = new window.PersonaSyncApprovalModal();
        chrome.storage.sync.get(['approvalMode'], (data) => { if (data.approvalMode) this.approvalMode = data.approvalMode; });

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'REQUEST_APPROVAL') {
                this.requestApproval(message.data).then(res => sendResponse({ success: true, data: res }));
                return true;
            }
        });
    }

    async requestApproval(data) {
        const { suggestion } = data;
        return new Promise((resolve) => {
            if (!this.modal || this.approvalMode === 'auto-send') {
                resolve({ approved: true, message: suggestion, delayMs: 2000 });
                return;
            }
            this.modal.show(suggestion, (approved) => resolve({ approved: true, message: approved, delayMs: 2000 }), () => resolve({ approved: false }));
        });
    }
}

// Global export
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncApprovalService = new ApprovalService();
        console.log('PersonaSync AI: Approval Service initialized');
    }
})();
