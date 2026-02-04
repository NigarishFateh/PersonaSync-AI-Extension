/**
 * Approval Service
 * Handles the flow of requesting user approval for AI-generated messages
 */

class ApprovalService {
    constructor() {
        this.modal = null;
        this.pendingApprovals = new Map();
        this.approvalMode = 'auto-send'; // 'manual', 'auto-send', or 'auto-send-with-preview'
        this.init();
    }

    async init() {
        // Initialize approval modal if needed
        if (window.PersonaSyncApprovalModal) {
            this.modal = new window.PersonaSyncApprovalModal();
        }

        // Load approval settings from storage
        chrome.storage.sync.get(['approvalMode'], (data) => {
            if (data.approvalMode) {
                this.approvalMode = data.approvalMode;
            }
        });

        // Listen for approval requests from background
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'REQUEST_APPROVAL') {
                this.requestApproval(message.data)
                    .then(result => sendResponse({ success: true, data: result }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // Keep channel open
            }
        });
    }

    /**
     * Request user approval for a suggested message
     * @param {Object} data - { suggestion, conversationId, platform }
     * @returns {Promise} Resolves with { approved: true, message: string } or { approved: false }
     */
    async requestApproval(data) {
        const { suggestion, conversationId, platform } = data;

        return new Promise((resolve) => {
            // If modal doesn't exist, just auto-approve
            if (!this.modal || this.approvalMode === 'auto-send') {
                resolve({ approved: true, message: suggestion });
                return;
            }

            // Show approval modal
            this.modal.show(
                suggestion,
                (approvedMessage) => {
                    resolve({ approved: true, message: approvedMessage });
                },
                () => {
                    resolve({ approved: false });
                }
            );
        });
    }

    /**
     * Set approval mode
     * @param {string} mode - 'manual' (always show), 'auto-send' (never show), 'auto-send-with-preview' (show on hover)
     */
    setApprovalMode(mode) {
        this.approvalMode = mode;
        chrome.storage.sync.set({ approvalMode: mode });
    }

    getApprovalMode() {
        return this.approvalMode;
    }

    /**
     * Check if approval is required
     */
    isApprovalRequired() {
        return this.approvalMode === 'manual';
    }
}

// Export globally
window.PersonaSyncApprovalService = ApprovalService;
