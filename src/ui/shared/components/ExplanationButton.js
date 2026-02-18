/**
 * Explanation Button Component
 * Provides "Why this reply?" functionality with transparent AI reasoning
 */

class ExplanationButton {
    constructor() {
        this.isVisible = false;
        this.currentExplanation = null;
        this.currentReplyData = null;
        this.buttonElement = null;
        this.modalElement = null;
        this.replyService = null;
        this.isInitialized = false;
    }

    /**
     * Initialize the explanation button
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Get ReplyService instance
            this.replyService = this.getReplyServiceInstance();
            
            // Create UI elements
            this.createButton();
            this.createModal();
            
            // Bind events
            this.bindEvents();
            
            this.isInitialized = true;
            console.log('ExplanationButton: Initialized successfully');
        } catch (error) {
            console.error('ExplanationButton: Initialization failed:', error);
            this.isInitialized = true; // Continue with basic functionality
        }
    }

    /**
     * Get ReplyService instance
     */
    getReplyServiceInstance() {
        const globalScope = (typeof self !== 'undefined' && 
            (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
            ? self : (typeof window !== 'undefined' ? window : globalThis);

        if (globalScope && globalScope.ReplyService) {
            return globalScope.ReplyService;
        }

        // Create a minimal ReplyService-like object for testing
        return {
            getExplanation: async (data) => 'This response was generated based on the conversation context.',
            getSimpleExplanation: async (data) => 'I adapted to your communication style.',
            getDetailedExplanation: async (data) => ({
                primary_reason: 'I analyzed the conversation context.',
                tone_analysis: 'I matched the conversation tone.',
                context_analysis: 'I considered the message flow.'
            })
        };
    }

    /**
     * Create the explanation button
     */
    createButton() {
        // Check if button already exists
        if (document.getElementById('persona-sync-explanation-button')) {
            return;
        }

        const button = document.createElement('button');
        button.id = 'persona-sync-explanation-button';
        button.className = 'persona-sync-explanation-button';
        button.innerHTML = `
            <span class="button-icon">❓</span>
            <span class="button-text">Why this reply?</span>
        `;

        // Add styles
        this.addStyles();

        // Insert into page
        this.insertButtonIntoPage(button);
        
        this.buttonElement = button;
    }

    /**
     * Create the explanation modal
     */
    createModal() {
        // Check if modal already exists
        if (document.getElementById('persona-sync-explanation-modal')) {
            return;
        }

        const modal = document.createElement('div');
        modal.id = 'persona-sync-explanation-modal';
        modal.className = 'persona-sync-explanation-modal';
        modal.innerHTML = `
            <div class="modal-overlay"></div>
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">
                        <span class="title-icon">❓</span>
                        Why this reply?
                    </h3>
                    <button class="modal-close" aria-label="Close">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18 6L6 18M6 6l12 12"/>
                        </svg>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="explanation-content">
                        <div class="explanation-loading">
                            <div class="loading-spinner"></div>
                            <p>Analyzing response...</p>
                        </div>
                        <div class="explanation-result" style="display: none;">
                            <div class="explanation-text"></div>
                            <div class="explanation-details">
                                <h4>Details</h4>
                                <div class="detail-items"></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="detail-toggle" aria-label="Show details">
                        <span class="toggle-text">Show Details</span>
                        <span class="toggle-icon">▼</span>
                    </button>
                    <button class="modal-action" aria-label="Got it">Got it</button>
                </div>
            </div>
        `;

        // Insert into page
        document.body.appendChild(modal);
        
        this.modalElement = modal;
    }

    /**
     * Add CSS styles
     */
    addStyles() {
        const styleId = 'persona-sync-explanation-styles';
        if (document.getElementById(styleId)) return;

        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .persona-sync-explanation-button {
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                border-radius: 25px;
                padding: 12px 20px;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                box-shadow: 0 4px 20px rgba(102, 126, 234, 0.3);
                transition: all 0.3s ease;
                z-index: 9999;
                display: flex;
                align-items: center;
                gap: 8px;
                opacity: 0;
                transform: translateY(20px);
                pointer-events: none;
            }

            .persona-sync-explanation-button.visible {
                opacity: 1;
                transform: translateY(0);
                pointer-events: auto;
            }

            .persona-sync-explanation-button:hover {
                transform: translateY(-2px);
                box-shadow: 0 6px 25px rgba(102, 126, 234, 0.4);
            }

            .persona-sync-explanation-button:active {
                transform: translateY(0);
            }

            .button-icon {
                font-size: 16px;
                line-height: 1;
            }

            .button-text {
                font-size: 14px;
                line-height: 1;
            }

            .persona-sync-explanation-modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 10000;
                display: none;
                align-items: center;
                justify-content: center;
                animation: fadeIn 0.3s ease;
            }

            .persona-sync-explanation-modal.visible {
                display: flex;
            }

            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }

            .modal-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                backdrop-filter: blur(4px);
            }

            .modal-content {
                background: white;
                border-radius: 16px;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                max-width: 500px;
                width: 90%;
                max-height: 80vh;
                overflow: hidden;
                animation: slideUp 0.3s ease;
                position: relative;
            }

            @keyframes slideUp {
                from {
                    transform: translateY(50px);
                    opacity: 0;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
            }

            .modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 20px 24px;
                border-bottom: 1px solid #e1e5e9;
                background: #f8f9fa;
            }

            .modal-title {
                display: flex;
                align-items: center;
                gap: 8px;
                margin: 0;
                font-size: 18px;
                font-weight: 600;
                color: #2c3e50;
            }

            .title-icon {
                font-size: 20px;
            }

            .modal-close {
                background: none;
                border: none;
                color: #6c757d;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: all 0.2s ease;
            }

            .modal-close:hover {
                background: #e9ecef;
                color: #495057;
            }

            .modal-body {
                padding: 24px;
                max-height: 400px;
                overflow-y: auto;
            }

            .explanation-loading {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 40px 20px;
                text-align: center;
                color: #6c757d;
            }

            .loading-spinner {
                width: 32px;
                height: 32px;
                border: 3px solid #e9ecef;
                border-top: 3px solid #667eea;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin-bottom: 16px;
            }

            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }

            .explanation-result {
                animation: fadeIn 0.5s ease;
            }

            .explanation-text {
                font-size: 16px;
                line-height: 1.6;
                color: #2c3e50;
                margin-bottom: 24px;
                padding: 16px;
                background: #f8f9fa;
                border-radius: 8px;
                border-left: 4px solid #667eea;
            }

            .explanation-details {
                margin-top: 20px;
            }

            .explanation-details h4 {
                font-size: 14px;
                font-weight: 600;
                color: #495057;
                margin: 0 0 12px 0;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }

            .detail-items {
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .detail-item {
                display: flex;
                align-items: flex-start;
                gap: 12px;
                padding: 12px;
                background: #f8f9fa;
                border-radius: 8px;
            }

            .detail-icon {
                width: 20px;
                height: 20px;
                background: #667eea;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
                font-size: 12px;
                flex-shrink: 0;
                margin-top: 2px;
            }

            .detail-content {
                flex: 1;
            }

            .detail-label {
                font-size: 12px;
                font-weight: 600;
                color: #495057;
                margin: 0 0 4px 0;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }

            .detail-text {
                font-size: 14px;
                color: #6c757d;
                margin: 0;
                line-height: 1.4;
            }

            .modal-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px 24px;
                border-top: 1px solid #e1e5e9;
                background: #f8f9fa;
            }

            .detail-toggle {
                background: none;
                border: 1px solid #dee2e6;
                color: #495057;
                padding: 8px 16px;
                border-radius: 6px;
                font-size: 14px;
                cursor: pointer;
                transition: all 0.2s ease;
                display: flex;
                align-items: center;
                gap: 6px;
            }

            .detail-toggle:hover {
                background: #e9ecef;
                border-color: #adb5bd;
            }

            .detail-toggle.expanded .toggle-icon {
                transform: rotate(180deg);
            }

            .modal-action {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                padding: 10px 24px;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
            }

            .modal-action:hover {
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
            }

            /* Mobile responsive */
            @media (max-width: 768px) {
                .persona-sync-explanation-button {
                    bottom: 16px;
                    right: 16px;
                    padding: 10px 16px;
                    font-size: 13px;
                }

                .modal-content {
                    width: 95%;
                    margin: 20px;
                }

                .modal-header,
                .modal-body,
                .modal-footer {
                    padding: 16px 20px;
                }

                .explanation-text {
                    font-size: 15px;
                    padding: 12px;
                }
            }

            /* Dark mode support */
            @media (prefers-color-scheme: dark) {
                .modal-content {
                    background: #2c3e50;
                    color: #ecf0f1;
                }

                .modal-header {
                    background: #34495e;
                    border-color: #495057;
                }

                .modal-title {
                    color: #ecf0f1;
                }

                .modal-close {
                    color: #bdc3c7;
                }

                .modal-close:hover {
                    background: #495057;
                    color: #ecf0f1;
                }

                .explanation-text {
                    color: #ecf0f1;
                    background: #34495e;
                    border-left-color: #667eea;
                }

                .explanation-details h4 {
                    color: #bdc3c7;
                }

                .detail-item {
                    background: #34495e;
                }

                .detail-label {
                    color: #bdc3c7;
                }

                .detail-text {
                    color: #95a5a6;
                }

                .modal-footer {
                    background: #34495e;
                    border-color: #495057;
                }

                .detail-toggle {
                    background: #495057;
                    border-color: #6c757d;
                    color: #ecf0f1;
                }

                .detail-toggle:hover {
                    background: #6c757d;
                    border-color: #95a5a6;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /**
     * Insert button into page
     */
    insertButtonIntoPage(button) {
        // Try to insert into a suitable location
        const targetSelectors = [
            'body',
            '.app-container',
            '.main-content',
            '.chat-container',
            '#app'
        ];

        for (const selector of targetSelectors) {
            const target = document.querySelector(selector);
            if (target) {
                target.appendChild(button);
                return;
            }
        }

        // Fallback to body
        document.body.appendChild(button);
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        if (this.buttonElement) {
            this.buttonElement.addEventListener('click', () => {
                this.showExplanation();
            });
        }

        if (this.modalElement) {
            // Close button
            const closeBtn = this.modalElement.querySelector('.modal-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    this.hideModal();
                });
            }

            // Overlay click
            const overlay = this.modalElement.querySelector('.modal-overlay');
            if (overlay) {
                overlay.addEventListener('click', () => {
                    this.hideModal();
                });
            }

            // Action button
            const actionBtn = this.modalElement.querySelector('.modal-action');
            if (actionBtn) {
                actionBtn.addEventListener('click', () => {
                    this.hideModal();
                });
            }

            // Details toggle
            const detailToggle = this.modalElement.querySelector('.detail-toggle');
            if (detailToggle) {
                detailToggle.addEventListener('click', () => {
                    this.toggleDetails();
                });
            }

            // Escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.modalElement.classList.contains('visible')) {
                    this.hideModal();
                }
            });
        }
    }

    /**
     * Show the explanation button
     */
    showButton(replyData) {
        this.currentReplyData = replyData;
        
        if (this.buttonElement) {
            this.buttonElement.classList.add('visible');
            this.isVisible = true;
        }
    }

    /**
     * Hide the explanation button
     */
    hideButton() {
        if (this.buttonElement) {
            this.buttonElement.classList.remove('visible');
            this.isVisible = false;
        }
        
        this.currentReplyData = null;
        this.currentExplanation = null;
    }

    /**
     * Show explanation modal
     */
    async showExplanation() {
        if (!this.modalElement || !this.currentReplyData) {
            return;
        }

        // Show modal
        this.modalElement.classList.add('visible');

        // Reset content
        this.resetModalContent();

        // Generate explanation
        try {
            const explanation = await this.replyService.getDetailedExplanation(this.currentReplyData);
            this.displayExplanation(explanation);
        } catch (error) {
            console.error('Error generating explanation:', error);
            this.displayError();
        }
    }

    /**
     * Hide explanation modal
     */
    hideModal() {
        if (this.modalElement) {
            this.modalElement.classList.remove('visible');
        }
    }

    /**
     * Reset modal content
     */
    resetModalContent() {
        if (!this.modalElement) return;

        const loading = this.modalElement.querySelector('.explanation-loading');
        const result = this.modalElement.querySelector('.explanation-result');
        
        if (loading) loading.style.display = 'flex';
        if (result) result.style.display = 'none';
        
        // Reset details toggle
        const detailToggle = this.modalElement.querySelector('.detail-toggle');
        if (detailToggle) {
            detailToggle.classList.remove('expanded');
            detailToggle.querySelector('.toggle-text').textContent = 'Show Details';
        }
    }

    /**
     * Display explanation in modal
     */
    displayExplanation(explanation) {
        if (!this.modalElement) return;

        const loading = this.modalElement.querySelector('.explanation-loading');
        const result = this.modalElement.querySelector('.explanation-result');
        const textElement = this.modalElement.querySelector('.explanation-text');
        const detailsContainer = this.modalElement.querySelector('.detail-items');

        // Hide loading, show result
        if (loading) loading.style.display = 'none';
        if (result) result.style.display = 'block';

        // Set main explanation text
        if (textElement && explanation.primary_reason) {
            textElement.textContent = explanation.primary_reason;
        }

        // Set detailed breakdown
        if (detailsContainer) {
            detailsContainer.innerHTML = '';

            const details = [
                { label: 'Tone', text: explanation.tone_analysis },
                { label: 'Context', text: explanation.context_analysis },
                { label: 'Personality', text: explanation.personality_factors },
                { label: 'Mood', text: explanation.mood_consideration },
                { label: 'Relationship', text: explanation.relationship_adaptation },
                { label: 'Style', text: explanation.style_preset_influence },
                { label: 'Platform', text: explanation.platform_adaptation }
            ];

            details.forEach(detail => {
                if (detail.text) {
                    const item = document.createElement('div');
                    item.className = 'detail-item';
                    item.innerHTML = `
                        <div class="detail-icon">ℹ️</div>
                        <div class="detail-content">
                            <div class="detail-label">${detail.label}</div>
                            <div class="detail-text">${detail.text}</div>
                        </div>
                    `;
                    detailsContainer.appendChild(item);
                }
            });
        }

        this.currentExplanation = explanation;
    }

    /**
     * Display error message
     */
    displayError() {
        if (!this.modalElement) return;

        const loading = this.modalElement.querySelector('.explanation-loading');
        const result = this.modalElement.querySelector('.explanation-result');
        const textElement = this.modalElement.querySelector('.explanation-text');

        if (loading) loading.style.display = 'none';
        if (result) result.style.display = 'block';
        if (textElement) {
            textElement.textContent = 'I apologize, but I couldn\'t generate an explanation right now. Please try again later.';
        }
    }

    /**
     * Toggle details section
     */
    toggleDetails() {
        if (!this.modalElement) return;

        const detailToggle = this.modalElement.querySelector('.detail-toggle');
        const detailsSection = this.modalElement.querySelector('.explanation-details');

        if (detailToggle && detailsSection) {
            const isExpanded = detailToggle.classList.contains('expanded');
            
            if (isExpanded) {
                detailToggle.classList.remove('expanded');
                detailToggle.querySelector('.toggle-text').textContent = 'Show Details';
                detailsSection.style.display = 'none';
            } else {
                detailToggle.classList.add('expanded');
                detailToggle.querySelector('.toggle-text').textContent = 'Hide Details';
                detailsSection.style.display = 'block';
            }
        }
    }

    /**
     * Update button position (for dynamic layouts)
     */
    updatePosition(position = 'bottom-right') {
        if (!this.buttonElement) return;

        // Remove existing position classes
        this.buttonElement.style.removeProperty('top');
        this.buttonElement.style.removeProperty('bottom');
        this.buttonElement.style.removeProperty('left');
        this.buttonElement.style.removeProperty('right');

        // Apply new position
        switch (position) {
            case 'top-right':
                this.buttonElement.style.top = '20px';
                this.buttonElement.style.right = '20px';
                break;
            case 'top-left':
                this.buttonElement.style.top = '20px';
                this.buttonElement.style.left = '20px';
                break;
            case 'bottom-left':
                this.buttonElement.style.bottom = '20px';
                this.buttonElement.style.left = '20px';
                break;
            case 'bottom-right':
            default:
                this.buttonElement.style.bottom = '20px';
                this.buttonElement.style.right = '20px';
                break;
        }
    }

    /**
     * Get component statistics
     */
    getStats() {
        return {
            isVisible: this.isVisible,
            hasCurrentExplanation: !!this.currentExplanation,
            hasReplyData: !!this.currentReplyData,
            isInitialized: this.isInitialized
        };
    }

    /**
     * Destroy the component
     */
    destroy() {
        if (this.buttonElement) {
            this.buttonElement.remove();
        }
        
        if (this.modalElement) {
            this.modalElement.remove();
        }

        // Remove styles
        const styleElement = document.getElementById('persona-sync-explanation-styles');
        if (styleElement) {
            styleElement.remove();
        }

        this.isInitialized = false;
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncExplanationButton = ExplanationButton;
        console.log('PersonaSync AI: Explanation Button loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ExplanationButton;
    }
})();
