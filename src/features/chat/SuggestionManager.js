/**
 * Suggestion Manager
 */

class SuggestionManager {
    constructor() {
        this.approvalService = null;
        this.approvalMode = 'auto-send';
        this.init();
    }

    async init() {
        let attempts = 0;
        while (!window.PersonaSyncApprovalService && attempts < 50) {
            await new Promise(r => setTimeout(r, 100));
            attempts++;
        }
        if (window.PersonaSyncApprovalService) this.approvalService = new window.PersonaSyncApprovalService();

        chrome.storage.sync.get(['approvalMode'], (data) => { this.approvalMode = data.approvalMode || 'auto-send'; });

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'SHOW_SUGGESTION') {
                this.showSuggestion(message.data).then(res => sendResponse({ success: true, data: res }));
                return true;
            }
        });
    }

    async requestSuggestion(data) {
        this.showThinkingIndicator();
        chrome.storage.sync.get(['uiPrefs'], (prefs) => {
            const selectedModel = (prefs.uiPrefs && prefs.uiPrefs.selectedModel) || 'phi3';
            chrome.runtime.sendMessage({ type: 'GENERATE_REPLY', data: { ...data, selectedModel } }, (response) => {
                this.hideThinkingIndicator();
                if (response?.success && response.data?.success) this.showSuggestion(response.data);
            });
        });
    }

    showThinkingIndicator() {
        if (document.getElementById('persona-sync-thinking')) return;
        const indicator = document.createElement('div');
        indicator.id = 'persona-sync-thinking';
        indicator.style.cssText = `position: fixed; bottom: 80px; right: 20px; background: #202124; color: #e8eaed; padding: 10px 16px; border-radius: 20px; font-size: 13px; z-index: 10000; display: flex; align-items: center; gap: 8px; border: 1px solid #3c4043;`;
        indicator.innerHTML = `<span>AI is syncing...</span>`;
        document.body.appendChild(indicator);
    }

    hideThinkingIndicator() {
        const indicator = document.getElementById('persona-sync-thinking');
        if (indicator) setTimeout(() => indicator.remove(), 1000);
    }

    async showSuggestion(data) {
        const { suggestion, platform, conversationId, sender } = data;
        const storage = await new Promise(resolve => chrome.storage.sync.get(['approvalMode'], resolve));
        this.approvalMode = storage.approvalMode || 'auto-send';

        if (this.approvalMode === 'manual' && this.approvalService?.modal) {
            return new Promise(resolve => {
                this.approvalService.modal.show(suggestion, (approved) => {
                    this.sendApprovedMessage({ platform, conversationId, message: approved, sender, originalSuggestion: suggestion });
                    resolve({ approved: true, message: approved });
                }, () => resolve({ approved: false }));
            });
        }

        this.sendApprovedMessage({ platform, conversationId, message: suggestion, sender, originalSuggestion: suggestion });
        return { approved: true, message: suggestion };
    }

    sendApprovedMessage(data) {
        if (data.originalSuggestion && data.message) {
            chrome.runtime.sendMessage({ type: 'RECORD_FEEDBACK', data: { platform: data.platform, conversationId: data.conversationId, original: data.originalSuggestion, sent: data.message } });
        }
        chrome.runtime.sendMessage({ type: 'APPROVE_MESSAGE', data }, (response) => {
            if (response?.success) console.log('Message sent');
        });
    }
}

window.PersonaSyncSuggestionManager = SuggestionManager;
