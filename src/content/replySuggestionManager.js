/**
 * Reply Suggestion Manager
 * Manages the display and handling of AI-suggested replies in content scripts
 */

class ReplySuggestionManager {
    constructor() {
        this.approvalService = null;
        this.approvalMode = 'auto-send';
        this.currentInputElement = null;
        this.init();
    }

    async init() {
        // Wait for approval service to be available
        let attempts = 0;
        while (!window.PersonaSyncApprovalService && attempts < 50) {
            await new Promise(r => setTimeout(r, 100));
            attempts++;
        }

        if (window.PersonaSyncApprovalService) {
            this.approvalService = new window.PersonaSyncApprovalService();
        }

        // Load approval mode
        chrome.storage.sync.get(['approvalMode'], (data) => {
            this.approvalMode = data.approvalMode || 'auto-send';
        });

        // Listen for replies from background
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'SHOW_SUGGESTION') {
                this.showSuggestion(message.data)
                    .then(result => sendResponse({ success: true, data: result }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
        });
    }

    /**
     * Request a reply suggestion for an incoming message
     * @param {Object} data - { platform, conversationId, incomingMessage, sender }
     */
    async requestSuggestion(data) {
        console.log('PersonaSync AI: Requesting reply suggestion...');

        // Get selected model from storage
        chrome.storage.sync.get(['uiPrefs'], (prefs) => {
            const selectedModel = (prefs.uiPrefs && prefs.uiPrefs.selectedModel) || 'mistral';

            chrome.runtime.sendMessage(
                {
                    type: 'GENERATE_REPLY',
                    data: {
                        ...data,
                        selectedModel
                    }
                },
                (response) => {
                    if (response && response.success) {
                        const replyData = response.data;
                        if (replyData.success) {
                            this.showSuggestion(replyData);
                        } else {
                            console.error('Reply generation failed:', replyData.error);
                        }
                    }
                }
            );
        });
    }

    /**
     * Show suggestion to user
     * @param {Object} data - { suggestion, platform, conversationId, sender }
     */
    async showSuggestion(data) {
        const { suggestion, platform, conversationId, sender, requiresApproval } = data;

        // Reload approval mode in case it changed
        chrome.storage.sync.get(['approvalMode'], (storageData) => {
            this.approvalMode = storageData.approvalMode || 'auto-send';
        });

        // If manual approval is required, show modal
        if (this.approvalMode === 'manual' && this.approvalService && this.approvalService.modal) {
            return new Promise((resolve) => {
                this.approvalService.modal.show(
                    suggestion,
                    (approvedMessage) => {
                        this.sendApprovedMessage({
                            platform,
                            conversationId,
                            message: approvedMessage,
                            sender
                        });
                        resolve({ approved: true, message: approvedMessage });
                    },
                    () => {
                        resolve({ approved: false });
                    }
                );
            });
        }
        // If auto-send with preview, insert into input with highlight
        else if (this.approvalMode === 'auto-send-with-preview') {
            this.insertSuggestionIntoInput(suggestion);
            // Show a brief notification
            this.showPreviewNotification(suggestion);
            return { approved: true, message: suggestion };
        }
        // Auto-send mode
        else {
            this.sendApprovedMessage({
                platform,
                conversationId,
                message: suggestion,
                sender
            });
            return { approved: true, message: suggestion };
        }
    }

    /**
     * Insert suggestion into message input box
     */
    insertSuggestionIntoInput(suggestion) {
        const inputElement = this.findMessageInput();
        if (inputElement) {
            inputElement.value = suggestion;
            inputElement.focus();
            // Trigger input event so platform registers the change
            inputElement.dispatchEvent(new Event('input', { bubbles: true }));
            inputElement.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    /**
     * Find the message input element (platform-specific)
     */
    findMessageInput() {
        // This should be overridden per platform or use common selectors
        const selectors = [
            '[data-testid="conversation-compose-box-input"]', // WhatsApp
            '[contenteditable="true"][role="textbox"]', // Discord/general
            'textarea[placeholder*="message" i]', // Generic
            'input[placeholder*="message" i]', // Generic
        ];

        for (const selector of selectors) {
            const el = document.querySelector(selector);
            if (el) return el;
        }
        return null;
    }

    /**
     * Send the approved message to background
     */
    sendApprovedMessage(data) {
        chrome.runtime.sendMessage(
            {
                type: 'APPROVE_MESSAGE',
                data
            },
            (response) => {
                if (response && response.success) {
                    console.log('PersonaSync AI: Message sent successfully');
                } else {
                    console.error('PersonaSync AI: Failed to send message', response?.error);
                }
            }
        );
    }

    /**
     * Show a brief preview notification
     */
    showPreviewNotification(text) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 16px 24px;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
            font-size: 14px;
            z-index: 999998;
            animation: slideIn 0.3s ease-out;
        `;
        notification.textContent = '✓ Suggestion inserted. You can edit before sending.';

        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from {
                    opacity: 0;
                    transform: translateX(20px);
                }
                to {
                    opacity: 1;
                    transform: translateX(0);
                }
            }
        `;
        document.head.appendChild(style);
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideIn 0.3s ease-out reverse';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    /**
     * Set approval mode
     */
    setApprovalMode(mode) {
        this.approvalMode = mode;
        chrome.runtime.sendMessage({
            type: 'SET_APPROVAL_MODE',
            data: { mode }
        });
    }

    /**
     * Get current approval mode
     */
    getApprovalMode() {
        return this.approvalMode;
    }
}

// Export globally
window.PersonaSyncReplySuggestionManager = ReplySuggestionManager;
