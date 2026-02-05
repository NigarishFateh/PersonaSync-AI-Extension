/**
 * Approval Modal Component
 * Displays AI-generated suggestions for user approval before sending
 */

class ApprovalModal {
    constructor() {
        this.modal = null;
        this.isOpen = false;
        this.callback = null;
        this.currentSuggestion = null;
        this.init();
    }

    init() {
        // Create modal HTML
        const style = document.createElement('style');
        style.id = 'persona-sync-approval-styles';
        style.textContent = `
            .persona-sync-approval-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background-color: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 999999;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }

            .persona-sync-approval-modal {
                background: white;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
                max-width: 450px;
                width: 90%;
                padding: 24px;
                animation: slideUp 0.3s ease-out;
            }

            @keyframes slideUp {
                from {
                    opacity: 0;
                    transform: translateY(20px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            .approval-header {
                display: flex;
                align-items: center;
                margin-bottom: 16px;
                gap: 8px;
            }

            .approval-header h3 {
                margin: 0;
                font-size: 18px;
                font-weight: 600;
                color: #1a1a1a;
            }

            .approval-icon {
                font-size: 24px;
            }

            .suggestion-label {
                font-size: 12px;
                font-weight: 600;
                color: #999;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-bottom: 8px;
            }

            .suggestion-box {
                background: #f5f5f5;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                padding: 16px;
                margin-bottom: 16px;
                min-height: 60px;
                max-height: 200px;
                overflow-y: auto;
            }

            .suggestion-text {
                font-size: 16px;
                line-height: 1.5;
                color: #1a1a1a;
                word-wrap: break-word;
            }

            .edit-area-label {
                font-size: 12px;
                font-weight: 600;
                color: #999;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-top: 16px;
                margin-bottom: 8px;
            }

            .edit-textarea {
                width: 100%;
                padding: 12px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                font-family: inherit;
                font-size: 14px;
                resize: vertical;
                min-height: 80px;
                max-height: 200px;
                box-sizing: border-box;
                transition: border-color 0.2s;
            }

            .edit-textarea:focus {
                outline: none;
                border-color: #007bff;
            }

            .controls {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
                margin-top: 20px;
            }

            .btn-approval {
                padding: 12px 20px;
                border: none;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s;
            }

            .btn-approve {
                background-color: #28a745;
                color: white;
            }

            .btn-approve:hover {
                background-color: #218838;
                transform: translateY(-1px);
                box-shadow: 0 4px 8px rgba(40, 167, 69, 0.3);
            }

            .btn-reject {
                background-color: #dc3545;
                color: white;
            }

            .btn-reject:hover {
                background-color: #c82333;
                transform: translateY(-1px);
                box-shadow: 0 4px 8px rgba(220, 53, 69, 0.3);
            }

            .char-count {
                font-size: 12px;
                color: #999;
                margin-top: 8px;
                text-align: right;
            }

            .toggle-edit-btn {
                background: none;
                border: none;
                color: #007bff;
                cursor: pointer;
                font-size: 12px;
                font-weight: 600;
                padding: 4px 0;
                margin-top: 8px;
                text-decoration: underline;
            }

            .toggle-edit-btn:hover {
                color: #0056b3;
            }

            .edit-mode-hidden {
                display: none;
            }
        `;

        // Inject styles safely
        this.injectStyles(style);
    }

    injectStyles(styleElement) {
        if (document.head) {
            document.head.appendChild(styleElement);
        } else {
            // If head not ready, try documentElement or wait for head
            const target = document.documentElement || document.head;
            if (target) {
                target.appendChild(styleElement);
            } else {
                // Last resort: wait for any element to append to
                const observer = new MutationObserver(() => {
                    const head = document.head || document.documentElement;
                    if (head) {
                        head.appendChild(styleElement);
                        observer.disconnect();
                    }
                });
                observer.observe(document, { childList: true, subtree: true });
            }
        }
    }

    show(suggestion, onApprove, onReject) {
        if (this.isOpen) return;

        this.currentSuggestion = suggestion;
        this.callback = { onApprove, onReject };

        // Create overlay
        const overlay = document.createElement('div');
        overlay.className = 'persona-sync-approval-overlay';

        // Create modal
        const modal = document.createElement('div');
        modal.className = 'persona-sync-approval-modal';

        // Header
        const header = document.createElement('div');
        header.className = 'approval-header';
        header.innerHTML = `
            <span class="approval-icon">🤖</span>
            <h3>Suggested Reply</h3>
        `;

        // Suggestion display
        const suggestionLabel = document.createElement('div');
        suggestionLabel.className = 'suggestion-label';
        suggestionLabel.textContent = 'AI Suggestion';

        const suggestionBox = document.createElement('div');
        suggestionBox.className = 'suggestion-box';
        const suggestionText = document.createElement('div');
        suggestionText.className = 'suggestion-text';
        suggestionText.textContent = suggestion;
        suggestionBox.appendChild(suggestionText);

        // Toggle edit button
        const toggleEditBtn = document.createElement('button');
        toggleEditBtn.className = 'toggle-edit-btn';
        toggleEditBtn.textContent = '✏️ Edit Reply';

        // Edit area (hidden by default)
        const editLabel = document.createElement('div');
        editLabel.className = 'edit-area-label edit-mode-hidden';
        editLabel.textContent = 'Your Message';

        const textarea = document.createElement('textarea');
        textarea.className = 'edit-textarea edit-mode-hidden';
        textarea.value = suggestion;
        textarea.placeholder = 'Edit your message here...';

        const charCount = document.createElement('div');
        charCount.className = 'char-count edit-mode-hidden';
        charCount.textContent = `${suggestion.length} characters`;

        // Toggle edit mode
        let editMode = false;
        toggleEditBtn.addEventListener('click', () => {
            editMode = !editMode;
            toggleEditBtn.textContent = editMode ? '✓ Done Editing' : '✏️ Edit Reply';
            editLabel.classList.toggle('edit-mode-hidden');
            textarea.classList.toggle('edit-mode-hidden');
            charCount.classList.toggle('edit-mode-hidden');
            suggestionBox.classList.toggle('edit-mode-hidden');
            suggestionLabel.classList.toggle('edit-mode-hidden');

            if (editMode) {
                textarea.focus();
            }
        });

        // Update character count
        textarea.addEventListener('input', () => {
            charCount.textContent = `${textarea.value.length} characters`;
        });

        // Controls
        const controls = document.createElement('div');
        controls.className = 'controls';

        const rejectBtn = document.createElement('button');
        rejectBtn.className = 'btn-approval btn-reject';
        rejectBtn.textContent = '✗ Reject';
        rejectBtn.addEventListener('click', () => {
            this.close();
            if (this.callback.onReject) {
                this.callback.onReject();
            }
        });

        const approveBtn = document.createElement('button');
        approveBtn.className = 'btn-approval btn-approve';
        approveBtn.textContent = '✓ Send';
        approveBtn.addEventListener('click', () => {
            const finalMessage = editMode ? textarea.value : suggestion;
            this.close();
            if (this.callback.onApprove) {
                this.callback.onApprove(finalMessage);
            }
        });

        controls.appendChild(rejectBtn);
        controls.appendChild(approveBtn);

        // Assemble modal
        modal.appendChild(header);
        modal.appendChild(suggestionLabel);
        modal.appendChild(suggestionBox);
        modal.appendChild(toggleEditBtn);
        modal.appendChild(editLabel);
        modal.appendChild(textarea);
        modal.appendChild(charCount);
        modal.appendChild(controls);

        // Assemble overlay
        overlay.appendChild(modal);

        // Close on overlay click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                this.close();
                if (this.callback.onReject) {
                    this.callback.onReject();
                }
            }
        });

        // Dispatch safely
        const appendToBody = () => {
            if (document.body) {
                document.body.appendChild(overlay);
                return true;
            }
            return false;
        };

        if (!appendToBody()) {
            const observer = new MutationObserver(() => {
                if (appendToBody()) {
                    observer.disconnect();
                }
            });
            observer.observe(document.documentElement || document, { childList: true, subtree: true });
        }

        this.modal = overlay;
        this.isOpen = true;
    }

    close() {
        if (this.modal) {
            this.modal.remove();
            this.modal = null;
        }
        this.isOpen = false;
        this.callback = null;
        this.currentSuggestion = null;
    }

    isVisible() {
        return this.isOpen;
    }
}

// Export globally
window.PersonaSyncApprovalModal = ApprovalModal;
