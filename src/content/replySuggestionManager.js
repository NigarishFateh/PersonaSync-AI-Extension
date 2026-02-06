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

        // Show thinking indicator
        this.showThinkingIndicator();

        this.abortCurrentGeneration = false;

        // Get selected model from storage
        chrome.storage.sync.get(['uiPrefs'], (prefs) => {
            const selectedModel = (prefs.uiPrefs && prefs.uiPrefs.selectedModel) || 'phi3';

            // Safety check for invalidated context
            if (!chrome.runtime?.id) {
                this.hideThinkingIndicator();
                return;
            }

            chrome.runtime.sendMessage(
                {
                    type: 'GENERATE_REPLY',
                    data: {
                        ...data,
                        selectedModel
                    }
                },
                (response) => {
                    this.hideThinkingIndicator();

                    if (this.abortCurrentGeneration) {
                        console.log('PersonaSync AI: Ignoring reply as user cancelled.');
                        return;
                    }

                    if (response && response.success) {
                        const replyData = response.data;
                        if (replyData && replyData.success) {
                            console.log('PersonaSync AI: Reply generated successfully, showing suggestion.');
                            this.showSuggestion(replyData);
                        } else {
                            console.error('PersonaSync AI: Reply generation failed in background:', replyData?.error || 'Unknown error');
                        }
                    } else {
                        console.error('PersonaSync AI: Service worker failed to respond or returned error:', response?.error || 'Unknown error');
                    }
                }
            );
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
            background: #202124;
            color: #e8eaed;
            padding: 10px 16px;
            border-radius: 20px;
            font-size: 13px;
            font-weight: 500;
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 8px;
            border: 1px solid #3c4043;
            animation: fadeIn 0.3s ease;
        `;
        indicator.innerHTML = `
            <span style="font-size: 16px;">🤖</span>
            <span>AI is syncing...</span>
            <div class="persona-dots" style="margin-right: 10px;">
                <span class="dot">.</span><span class="dot">.</span><span class="dot">.</span>
            </div>
            <button id="persona-cancel-reply" style="
                background: #d93025;
                color: white;
                border: none;
                border-radius: 12px;
                padding: 2px 8px;
                font-size: 10px;
                cursor: pointer;
                font-weight: bold;
            ">CANCEL</button>
            <style>
                @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
                .persona-dots .dot { animation: blink 1.4s infinite; opacity: 0.3; }
                .persona-dots .dot:nth-child(2) { animation-delay: 0.2s; }
                .persona-dots .dot:nth-child(3) { animation-delay: 0.4s; }
                @keyframes blink { 0% { opacity: 0.3; } 50% { opacity: 1; } 100% { opacity: 0.3; } }
            </style>
        `;
        this.safeAppend(indicator, 'body');

        indicator.querySelector('#persona-cancel-reply').addEventListener('click', () => {
            this.abortCurrentGeneration = true;
            indicator.remove();
            console.log('PersonaSync AI: User cancelled reply generation.');
        });
    }

    /**
     * Safely append an element to head or body
     */
    safeAppend(element, targetName = 'body') {
        const checkAndAppend = () => {
            const target = targetName === 'head' ? document.head : document.body;
            if (target) {
                target.appendChild(element);
                return true;
            }
            return false;
        };

        if (!checkAndAppend()) {
            const observer = new MutationObserver(() => {
                if (checkAndAppend()) {
                    observer.disconnect();
                }
            });
            observer.observe(document.documentElement || document, { childList: true, subtree: true });
        }
    }

    hideThinkingIndicator() {
        const indicator = document.getElementById('persona-sync-thinking');
        if (indicator) {
            indicator.innerHTML = `
                <span style="font-size: 16px;">✅</span>
                <span>Persona Synced!</span>
            `;
            const dots = indicator.querySelector('.persona-dots');
            if (dots) dots.remove();

            setTimeout(() => {
                indicator.style.opacity = '0';
                indicator.style.transform = 'translateY(10px)';
                indicator.style.transition = 'all 0.3s ease';
                setTimeout(() => indicator.remove(), 300);
            }, 2000);
        }
    }

    showErrorIndicator(message) {
        this.hideThinkingIndicator();
        const error = document.createElement('div');
        error.id = 'persona-sync-error';
        error.style.cssText = `
            position: fixed;
            bottom: 80px;
            right: 20px;
            background: #d93025;
            color: white;
            padding: 10px 16px;
            border-radius: 20px;
            font-size: 13px;
            font-weight: 500;
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 8px;
            animation: fadeIn 0.3s ease;
        `;
        error.innerHTML = `
            <span style="font-size: 16px;">⚠️</span>
            <span>${message}</span>
        `;
        this.safeAppend(error, 'body');
        setTimeout(() => {
            error.style.opacity = '0';
            setTimeout(() => error.remove(), 300);
        }, 5000);
    }

    /**
     * Show suggestion to user
     * @param {Object} data - { suggestion, platform, conversationId, sender }
     */
    async showSuggestion(data) {
        const { suggestion, platform, conversationId, sender } = data;
        console.log(`PersonaSync AI: Processing suggestion for ${platform}: "${suggestion.substring(0, 30)}..."`);

        // Get approval mode - wait simple way to avoid callback hell if not needed
        const storage = await new Promise(resolve => chrome.storage.sync.get(['approvalMode'], resolve));
        this.approvalMode = storage.approvalMode || 'auto-send';

        console.log(`PersonaSync AI: Current approval mode is "${this.approvalMode}"`);

        // If manual approval is required, show modal
        if (this.approvalMode === 'manual') {
            if (this.approvalService && this.approvalService.modal) {
                console.log('PersonaSync AI: Showing manual approval modal');
                return new Promise((resolve) => {
                    this.approvalService.modal.show(
                        suggestion,
                        (approvedMessage) => {
                            console.log('PersonaSync AI: User approved message');
                            this.sendApprovedMessage({
                                platform,
                                conversationId,
                                message: approvedMessage,
                                sender,
                                originalSuggestion: suggestion
                            });
                            resolve({ approved: true, message: approvedMessage });
                        },
                        () => {
                            console.log('PersonaSync AI: User rejected message');
                            resolve({ approved: false });
                        }
                    );
                });
            } else {
                console.warn('PersonaSync AI: Manual mode enabled but approval service not ready. Falling back to preview.');
                this.approvalMode = 'auto-send-with-preview';
            }
        }

        // If auto-send with preview, insert into input with highlight
        if (this.approvalMode === 'auto-send-with-preview') {
            console.log('PersonaSync AI: Inserting suggestion into input (preview mode)');
            this.insertSuggestionIntoInput(suggestion);
            this.showPreviewNotification(suggestion);
            return { approved: true, message: suggestion };
        }
        // Auto-send mode
        else {
            console.log('PersonaSync AI: Auto-sending message');
            this.sendApprovedMessage({
                platform,
                conversationId,
                message: suggestion,
                sender,
                originalSuggestion: suggestion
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
        console.log('PersonaSync AI: Sending approval to background...');

        // Record feedback loop
        if (data.originalSuggestion && data.message) {
            chrome.runtime.sendMessage({
                type: 'RECORD_FEEDBACK',
                data: {
                    platform: data.platform,
                    conversationId: data.conversationId,
                    original: data.originalSuggestion,
                    sent: data.message
                }
            });
        }

        chrome.runtime.sendMessage(
            {
                type: 'APPROVE_MESSAGE',
                data: {
                    platform: data.platform,
                    conversationId: data.conversationId,
                    message: data.message,
                    sender: data.sender
                }
            },
            (response) => {
                if (response && response.success) {
                    console.log('PersonaSync AI: Message sent successfully');
                    this.showBriefToast('✓ Message sent');
                } else {
                    console.error('PersonaSync AI: Failed to send message', response?.error);
                    this.showErrorIndicator('Failed to send message');
                }
            }
        );
    }

    showBriefToast(text) {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #202124;
            color: white;
            padding: 8px 16px;
            border-radius: 4px;
            font-size: 13px;
            z-index: 1000000;
            box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            animation: fadeIn 0.2s ease;
        `;
        toast.textContent = text;
        this.safeAppend(toast, 'body');
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 200);
        }, 2000);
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
        this.safeAppend(style, 'head');
        this.safeAppend(notification, 'body');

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
