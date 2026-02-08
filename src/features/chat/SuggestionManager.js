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
        if (window.PersonaSyncApprovalService) this.approvalService = window.PersonaSyncApprovalService;

        chrome.storage.sync.get(['approvalMode'], (data) => { this.approvalMode = data.approvalMode || 'auto-send'; });

        // Add CSS animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes pulse {
                0%, 100% { opacity: 1; transform: scale(1); }
                50% { opacity: 0.8; transform: scale(1.05); }
            }
            @keyframes blink {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.3; }
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'SHOW_SUGGESTION') {
                this.showSuggestion(message.data).then(res => sendResponse({ success: true, data: res }));
                return true;
            }
        });
    }

    async requestSuggestion(data) {
        const text = data.text || data.incomingMessage || '';
        console.log('PersonaSync AI: [SuggestionManager] Requesting suggestion for:', text.substring(0, 30));
        this.showThinkingIndicator();

        const payload = {
            ...data,
            incomingMessage: text,
            conversationId: data.conversationId || data.contact || data.sender,
            selectedModel: null
        };

        chrome.storage.sync.get(['uiPrefs'], (prefs) => {
            const uiPrefs = prefs.uiPrefs || {};
            payload.selectedModel = uiPrefs.selectedModel || null;

            console.log(`PersonaSync AI: [SuggestionManager] Sending GENERATE_REPLY (Model: ${payload.selectedModel})...`);
            chrome.runtime.sendMessage({ type: 'GENERATE_REPLY', data: payload }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error('PersonaSync AI: [SuggestionManager] Runtime error:', chrome.runtime.lastError.message);
                    this.hideThinkingIndicator();
                    return;
                }
                console.log('PersonaSync AI: [SuggestionManager] Background response received:', response);
                this.hideThinkingIndicator();

                if (response?.success && response.data?.success) {
                    console.log('PersonaSync AI: [SuggestionManager] Suggestion ready:', response.data.suggestion.substring(0, 30));
                    this.showSuggestion(response.data);
                } else {
                    console.warn('PersonaSync AI: [SuggestionManager] Generation failed or returned no data', response?.error);
                }
            });
        });
    }

    showThinkingIndicator() {
        if (document.getElementById('persona-sync-thinking')) return;
        const indicator = document.createElement('div');
        indicator.id = 'persona-sync-thinking';
        indicator.style.cssText = `
            position: fixed; 
            bottom: 80px; 
            right: 20px; 
            background: linear-gradient(135deg, #7c5cff 0%, #9b7bff 100%); 
            color: white; 
            padding: 12px 20px; 
            border-radius: 25px; 
            font-size: 14px; 
            font-weight: 600; 
            z-index: 10000; 
            display: flex; 
            align-items: center; 
            gap: 10px; 
            border: 2px solid #5a4fcf; 
            box-shadow: 0 4px 20px rgba(124, 92, 255, 0.4);
            animation: pulse 2s infinite;
        `;
        indicator.innerHTML = `
            <span style="display: flex; align-items: center; gap: 8px;">
                <span style="width: 8px; height: 8px; background: white; border-radius: 50%; animation: blink 1s infinite;"></span>
                AI is thinking...
            </span>
        `;
        document.body.appendChild(indicator);
    }

    hideThinkingIndicator() {
        const indicator = document.getElementById('persona-sync-thinking');
        if (indicator) setTimeout(() => indicator.remove(), 1000);
    }

    async showSuggestion(data) {
        const { suggestion, platform, conversationId, sender } = data;
        const convId = conversationId || data.contact || data.sender;
        const storage = await new Promise(resolve => chrome.storage.sync.get(['approvalMode'], resolve));
        this.approvalMode = storage.approvalMode || 'auto-send';

        // Auto-send mode: skip UI, send immediately
        if (this.approvalMode === 'auto-send') {
            this.sendApprovedMessage({
                platform,
                conversationId: convId,
                message: suggestion,
                sender: sender || 'Unknown',
                originalSuggestion: suggestion
            });
            return { approved: true, message: suggestion };
        }

        // Create suggestion display
        const suggestionBox = document.createElement('div');
        suggestionBox.id = 'persona-sync-suggestion';
        suggestionBox.style.cssText = `
            position: fixed;
            bottom: 100px;
            right: 20px;
            background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
            color: white;
            padding: 16px 20px;
            border-radius: 12px;
            font-size: 14px;
            font-weight: 600;
            z-index: 10001;
            max-width: 300px;
            box-shadow: 0 6px 25px rgba(76, 175, 80, 0.5);
            border: 2px solid #2e7d32;
            animation: slideIn 0.3s ease-out;
        `;

        suggestionBox.innerHTML = `
            <div style="display: flex; align-items: flex-start; gap: 12px;">
                <span style="font-size: 18px;">💬</span>
                <div>
                    <div style="font-size: 11px; opacity: 0.9; margin-bottom: 4px;">AI Suggestion:</div>
                    <div style="line-height: 1.4;">${suggestion}</div>
                </div>
            </div>
            <div style="display: flex; gap: 8px; margin-top: 12px;">
                <button id="ps-accept" style="
                    background: white; 
                    color: #4CAF50; 
                    border: none; 
                    padding: 6px 12px; 
                    border-radius: 6px; 
                    font-size: 12px; 
                    font-weight: 600; 
                    cursor: pointer;
                ">✓ Accept</button>
                <button id="ps-reject" style="
                    background: rgba(255,255,255,0.2); 
                    color: white; 
                    border: 1px solid rgba(255,255,255,0.3); 
                    padding: 6px 12px; 
                    border-radius: 6px; 
                    font-size: 12px; 
                    cursor: pointer;
                ">✗ Dismiss</button>
            </div>
        `;

        // Remove existing suggestion
        const existing = document.getElementById('persona-sync-suggestion');
        if (existing) existing.remove();

        document.body.appendChild(suggestionBox);

        // Add event listeners
        document.getElementById('ps-accept').onclick = () => {
            suggestionBox.remove();
            this.sendApprovedMessage({ platform, conversationId: convId, message: suggestion, sender: sender || 'Unknown', originalSuggestion: suggestion });
        };

        document.getElementById('ps-reject').onclick = () => {
            suggestionBox.remove();
        };

        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (document.getElementById('persona-sync-suggestion')) {
                suggestionBox.remove();
            }
        }, 10000);

        if (this.approvalMode === 'manual' && this.approvalService?.modal) {
            return new Promise(resolve => {
                this.approvalService.modal.show(suggestion, (approved) => {
                    suggestionBox.remove();
                    this.sendApprovedMessage({ platform, conversationId: convId, message: approved, sender: sender || 'Unknown', originalSuggestion: suggestion });
                    resolve({ approved: true, message: approved });
                }, () => {
                    suggestionBox.remove();
                    resolve({ approved: false });
                });
            });
        }

        this.sendApprovedMessage({ platform, conversationId: convId, message: suggestion, sender: sender || 'Unknown', originalSuggestion: suggestion });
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

// Global export
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncSuggestionManager = new SuggestionManager();
        console.log('PersonaSync AI: Suggestion Manager initialized');
    }
})();
