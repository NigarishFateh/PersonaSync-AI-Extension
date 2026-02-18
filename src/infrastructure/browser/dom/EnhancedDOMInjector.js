/**
 * Enhanced DOM Injector
 * Reliable DOM injection across platforms with robust error handling
 */

class EnhancedDOMInjector {
    constructor() {
        this.isInitialized = false;
        this.currentPlatform = null;
        this.activeSuggestions = new Map();
        this.injectionStrategies = new Map();
        
        // Platform-specific injection strategies
        this.platformStrategies = {
            whatsapp: {
                inputSelector: '[data-testid="conversation-panel-compose"] [contenteditable="true"]',
                sendButtonSelector: '[data-testid="compose-btn-send"]',
                suggestionContainerSelector: '[data-testid="conversation-panel-footer"]',
                insertionMethod: 'keyboard',
                retryAttempts: 3,
                retryDelay: 1000
            },
            discord: {
                inputSelector: '[role="textbox"]',
                sendButtonSelector: 'button[data-testid="send-button"]',
                suggestionContainerSelector: '[class*="channelTextArea-"]',
                insertionMethod: 'keyboard',
                retryAttempts: 5,
                retryDelay: 500
            },
            google_chat: {
                inputSelector: '[data-is-input="true"]',
                sendButtonSelector: '[data-tooltip="Send"]',
                suggestionContainerSelector: '[data-is-input-container="true"]',
                insertionMethod: 'keyboard',
                retryAttempts: 3,
                retryDelay: 800
            },
            instagram: {
                inputSelector: 'textarea[aria-label="Message"]',
                sendButtonSelector: 'button[type="submit"]',
                suggestionContainerSelector: '.x9f619.x1lliihq',
                insertionMethod: 'keyboard',
                retryAttempts: 5,
                retryDelay: 600
            }
        };
        
        // UI components
        this.suggestionUI = null;
        this.typingIndicator = null;
        
        // Performance metrics
        this.metrics = {
            injectionsAttempted: 0,
            injectionsSuccessful: 0,
            averageInjectionTime: 0,
            errors: 0,
            suggestionsAccepted: 0,
            suggestionsRejected: 0
        };
        
        // Event listeners
        this.eventListeners = new Map();
    }

    /**
     * Initialize the DOM injector
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Detect current platform
            this.currentPlatform = this._detectPlatform();
            
            if (!this.currentPlatform) {
                throw new Error('No supported platform detected');
            }
            
            // Validate platform strategy
            this._validatePlatformStrategy();
            
            // Initialize UI components
            await this._initializeUIComponents();
            
            // Set up event listeners
            this._setupEventListeners();
            
            this.isInitialized = true;
            console.log(`🎯 Enhanced DOM Injector initialized for ${this.currentPlatform}`);
            
        } catch (error) {
            console.error('❌ DOM Injector initialization failed:', error);
            throw error;
        }
    }

    /**
     * Detect current platform
     */
    _detectPlatform() {
        const hostname = window.location.hostname;
        
        if (hostname.includes('web.whatsapp.com')) {
            return 'whatsapp';
        } else if (hostname.includes('discord.com')) {
            return 'discord';
        } else if (hostname.includes('chat.google.com')) {
            return 'google_chat';
        } else if (hostname.includes('instagram.com')) {
            return 'instagram';
        }
        
        return null;
    }

    /**
     * Validate platform strategy
     */
    _validatePlatformStrategy() {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        if (!strategy) {
            throw new Error(`No strategy found for platform: ${this.currentPlatform}`);
        }
        
        // Test selectors
        const requiredSelectors = ['inputSelector', 'sendButtonSelector'];
        for (const selector of requiredSelectors) {
            const element = document.querySelector(strategy[selector]);
            if (!element) {
                console.warn(`⚠️ Selector not found: ${strategy[selector]} for ${this.currentPlatform}`);
            }
        }
        
        console.log(`✅ Platform strategy validated for ${this.currentPlatform}`);
    }

    /**
     * Initialize UI components
     */
    async _initializeUIComponents() {
        // Create suggestion UI
        this.suggestionUI = new SuggestionUIComponent();
        await this.suggestionUI.initialize();
        
        // Create typing indicator
        this.typingIndicator = new TypingIndicatorComponent();
        await this.typingIndicator.initialize();
        
        console.log('🎨 UI components initialized');
    }

    /**
     * Set up event listeners
     */
    _setupEventListeners() {
        // Listen for DOM changes
        const observer = new MutationObserver((mutations) => {
            this._handleDOMChanges(mutations);
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'data-testid']
        });
        
        // Listen for keyboard events
        document.addEventListener('keydown', (e) => {
            this._handleKeyboardEvent(e);
        });
        
        // Listen for focus changes
        document.addEventListener('focusin', (e) => {
            this._handleFocusChange(e);
        });
        
        console.log('🔗 Event listeners set up');
    }

    /**
     * Inject suggestion into DOM
     */
    async injectSuggestion(suggestionData, messageData) {
        const startTime = performance.now();
        
        try {
            this.metrics.injectionsAttempted++;
            
            // Validate input
            if (!suggestionData.reply || !messageData.conversationId) {
                throw new Error('Invalid suggestion data');
            }
            
            // Get input element
            const inputElement = await this._getInputElement();
            if (!inputElement) {
                throw new Error('Input element not found');
            }
            
            // Create suggestion UI
            const suggestionId = this._generateSuggestionId(messageData);
            const suggestionElement = await this._createSuggestionElement(suggestionData, suggestionId);
            
            // Insert suggestion into DOM
            await this._insertSuggestionIntoDOM(suggestionElement, messageData);
            
            // Store active suggestion
            this.activeSuggestions.set(suggestionId, {
                data: suggestionData,
                messageData: messageData,
                element: suggestionElement,
                createdAt: Date.now()
            });
            
            // Update metrics
            const endTime = performance.now();
            this._updateMetrics(endTime - startTime, true);
            
            console.log(`✅ Suggestion injected in ${(endTime - startTime).toFixed(2)}ms`);
            
            return {
                success: true,
                suggestionId: suggestionId,
                injectionTime: endTime - startTime
            };
            
        } catch (error) {
            console.error('❌ Suggestion injection failed:', error);
            this._updateMetrics(0, false);
            
            // Retry logic
            return await this._retryInjection(suggestionData, messageData, error);
        }
    }

    /**
     * Get input element
     */
    async _getInputElement() {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        // Try to find input element
        let inputElement = document.querySelector(strategy.inputSelector);
        
        // If not found, wait and retry
        if (!inputElement) {
            await this._waitForElement(strategy.inputSelector, 3000);
            inputElement = document.querySelector(strategy.inputSelector);
        }
        
        return inputElement;
    }

    /**
     * Wait for element to appear
     */
    async _waitForElement(selector, timeout = 3000) {
        return new Promise((resolve) => {
            const startTime = Date.now();
            
            const checkElement = () => {
                const element = document.querySelector(selector);
                if (element) {
                    resolve(element);
                    return;
                }
                
                if (Date.now() - startTime > timeout) {
                    resolve(null);
                    return;
                }
                
                setTimeout(checkElement, 100);
            };
            
            checkElement();
        });
    }

    /**
     * Create suggestion element
     */
    async _createSuggestionElement(suggestionData, suggestionId) {
        const element = document.createElement('div');
        element.id = `personasync-suggestion-${suggestionId}`;
        element.className = 'personasync-suggestion';
        element.setAttribute('data-suggestion-id', suggestionId);
        
        // Create suggestion content
        const content = document.createElement('div');
        content.className = 'personasync-suggestion-content';
        content.innerHTML = `
            <div class="personasync-suggestion-text">${this._escapeHtml(suggestionData.reply)}</div>
            <div class="personasync-suggestion-meta">
                <span class="personasync-confidence">Confidence: ${Math.round(suggestionData.confidence * 100)}%</span>
                <span class="personasync-delay">Delay: ${Math.round(suggestionData.delay / 1000)}s</span>
            </div>
            <div class="personasync-suggestion-actions">
                <button class="personasync-accept" data-action="accept">Accept</button>
                <button class="personasync-edit" data-action="edit">Edit</button>
                <button class="personasync-reject" data-action="reject">Reject</button>
                <button class="personasync-explain" data-action="explain">Why?</button>
            </div>
            ${suggestionData.explanation ? `
                <div class="personasync-explanation" style="display: none;">
                    <div class="personasync-explanation-text">${suggestionData.explanation}</div>
                </div>
            ` : ''}
        `;
        
        element.appendChild(content);
        
        // Add styles
        this._addSuggestionStyles();
        
        // Set up event listeners
        this._setupSuggestionEventListeners(element, suggestionData);
        
        return element;
    }

    /**
     * Insert suggestion into DOM
     */
    async _insertSuggestionIntoDOM(suggestionElement, messageData) {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        // Find insertion point
        let insertionPoint = document.querySelector(strategy.suggestionContainerSelector);
        
        if (!insertionPoint) {
            // Fallback to input element's parent
            const inputElement = await this._getInputElement();
            insertionPoint = inputElement?.parentElement;
        }
        
        if (!insertionPoint) {
            throw new Error('Could not find insertion point');
        }
        
        // Insert suggestion
        insertionPoint.appendChild(suggestionElement);
        
        // Animate in
        requestAnimationFrame(() => {
            suggestionElement.classList.add('personasync-suggestion-visible');
        });
    }

    /**
     * Set up suggestion event listeners
     */
    _setupSuggestionEventListeners(element, suggestionData) {
        const buttons = element.querySelectorAll('button[data-action]');
        
        buttons.forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                const action = button.getAttribute('data-action');
                const suggestionId = element.getAttribute('data-suggestion-id');
                
                this._handleSuggestionAction(action, suggestionId, suggestionData);
            });
        });
    }

    /**
     * Handle suggestion action
     */
    async _handleSuggestionAction(action, suggestionId, suggestionData) {
        const activeSuggestion = this.activeSuggestions.get(suggestionId);
        
        if (!activeSuggestion) return;
        
        try {
            switch (action) {
                case 'accept':
                    await this._acceptSuggestion(activeSuggestion);
                    this.metrics.suggestionsAccepted++;
                    break;
                    
                case 'edit':
                    await this._editSuggestion(activeSuggestion);
                    break;
                    
                case 'reject':
                    await this._rejectSuggestion(activeSuggestion);
                    this.metrics.suggestionsRejected++;
                    break;
                    
                case 'explain':
                    await this._showExplanation(activeSuggestion);
                    break;
            }
            
        } catch (error) {
            console.error(`❌ Error handling suggestion action ${action}:`, error);
        }
    }

    /**
     * Accept suggestion
     */
    async _acceptSuggestion(activeSuggestion) {
        const { data, messageData } = activeSuggestion;
        
        // Get input element
        const inputElement = await this._getInputElement();
        if (!inputElement) {
            throw new Error('Input element not found');
        }
        
        // Apply delay if specified
        if (data.delay && data.delay > 0) {
            await this._showTypingIndicator(data.delay);
            await this._delay(data.delay);
        }
        
        // Type the message
        await this._typeMessage(inputElement, data.reply);
        
        // Send the message
        await this._sendMessage();
        
        // Remove suggestion
        await this._removeSuggestion(activeSuggestion);
        
        console.log('✅ Suggestion accepted and sent');
    }

    /**
     * Edit suggestion
     */
    async _editSuggestion(activeSuggestion) {
        const { data } = activeSuggestion;
        
        // Get input element
        const inputElement = await this._getInputElement();
        if (!inputElement) {
            throw new Error('Input element not found');
        }
        
        // Insert the suggestion text for editing
        await this._typeMessage(inputElement, data.reply);
        
        // Focus input element
        inputElement.focus();
        
        // Remove suggestion
        await this._removeSuggestion(activeSuggestion);
        
        console.log('✏️ Suggestion ready for editing');
    }

    /**
     * Reject suggestion
     */
    async _rejectSuggestion(activeSuggestion) {
        await this._removeSuggestion(activeSuggestion);
        console.log('❌ Suggestion rejected');
    }

    /**
     * Show explanation
     */
    async _showExplanation(activeSuggestion) {
        const { element, data } = activeSuggestion;
        
        const explanationDiv = element.querySelector('.personasync-explanation');
        if (explanationDiv) {
            const isVisible = explanationDiv.style.display !== 'none';
            explanationDiv.style.display = isVisible ? 'none' : 'block';
        }
    }

    /**
     * Show typing indicator
     */
    async _showTypingIndicator(duration) {
        if (this.typingIndicator) {
            await this.typingIndicator.show(duration);
        }
    }

    /**
     * Type message into input element
     */
    async _typeMessage(inputElement, message) {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        if (strategy.insertionMethod === 'keyboard') {
            await this._typeWithKeyboard(inputElement, message);
        } else {
            await this._typeWithDirectInsertion(inputElement, message);
        }
    }

    /**
     * Type with keyboard simulation
     */
    async _typeWithKeyboard(inputElement, message) {
        // Clear existing content
        inputElement.focus();
        inputElement.select();
        
        // Type character by character with natural delays
        for (let i = 0; i < message.length; i++) {
            const char = message[i];
            
            // Dispatch keyboard events
            await this._dispatchKeyboardEvent(inputElement, 'keydown', char);
            await this._dispatchKeyboardEvent(inputElement, 'keypress', char);
            
            // Insert character
            document.execCommand('insertText', false, char);
            
            await this._dispatchKeyboardEvent(inputElement, 'keyup', char);
            
            // Natural typing delay
            await this._delay(50 + Math.random() * 100);
        }
        
        // Trigger input event
        const inputEvent = new Event('input', { bubbles: true });
        inputElement.dispatchEvent(inputEvent);
    }

    /**
     * Type with direct insertion
     */
    async _typeWithDirectInsertion(inputElement, message) {
        inputElement.focus();
        inputElement.value = message;
        
        const inputEvent = new Event('input', { bubbles: true });
        inputElement.dispatchEvent(inputEvent);
    }

    /**
     * Dispatch keyboard event
     */
    async _dispatchKeyboardEvent(element, type, char) {
        const event = new KeyboardEvent(type, {
            key: char,
            code: `Key${char.toUpperCase()}`,
            keyCode: char.charCodeAt(0),
            which: char.charCodeAt(0),
            bubbles: true,
            cancelable: true
        });
        
        element.dispatchEvent(event);
    }

    /**
     * Send message
     */
    async _sendMessage() {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        // Find send button
        const sendButton = document.querySelector(strategy.sendButtonSelector);
        
        if (!sendButton) {
            throw new Error('Send button not found');
        }
        
        // Click send button
        sendButton.click();
        
        // Wait a moment for send to complete
        await this._delay(500);
    }

    /**
     * Remove suggestion
     */
    async _removeSuggestion(activeSuggestion) {
        const { element, suggestionId } = activeSuggestion;
        
        // Animate out
        element.classList.remove('personasync-suggestion-visible');
        
        // Remove after animation
        setTimeout(() => {
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
        }, 300);
        
        // Remove from active suggestions
        this.activeSuggestions.delete(suggestionId);
    }

    /**
     * Retry injection
     */
    async _retryInjection(suggestionData, messageData, originalError) {
        const strategy = this.platformStrategies[this.currentPlatform];
        
        console.warn(`⚠️ Retrying injection due to: ${originalError.message}`);
        
        for (let attempt = 1; attempt <= strategy.retryAttempts; attempt++) {
            try {
                console.log(`🔄 Retry attempt ${attempt}/${strategy.retryAttempts}`);
                
                // Wait before retry
                await this._delay(strategy.retryDelay * attempt);
                
                // Try injection again
                return await this.injectSuggestion(suggestionData, messageData);
                
            } catch (retryError) {
                console.error(`❌ Retry ${attempt} failed:`, retryError.message);
                
                if (attempt === strategy.retryAttempts) {
                    throw new Error(`All retry attempts failed. Last error: ${retryError.message}`);
                }
            }
        }
    }

    /**
     * Handle DOM changes
     */
    _handleDOMChanges(mutations) {
        mutations.forEach(mutation => {
            if (mutation.type === 'childList') {
                // Check if input element was added/removed
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const strategy = this.platformStrategies[this.currentPlatform];
                        if (node.matches && node.matches(strategy.inputSelector)) {
                            this._handleInputElementAdded(node);
                        }
                    }
                });
            }
        });
    }

    /**
     * Handle input element added
     */
    _handleInputElementAdded(inputElement) {
        console.log('📝 Input element added to DOM');
        
        // Clear any old suggestions
        this._clearOldSuggestions();
    }

    /**
     * Handle keyboard events
     */
    _handleKeyboardEvent(event) {
        // Handle escape key to dismiss suggestions
        if (event.key === 'Escape') {
            this._clearAllSuggestions();
        }
    }

    /**
     * Handle focus changes
     */
    _handleFocusChange(event) {
        const target = event.target;
        const strategy = this.platformStrategies[this.currentPlatform];
        
        // If focus moves to input, clear old suggestions
        if (target.matches && target.matches(strategy.inputSelector)) {
            this._clearOldSuggestions();
        }
    }

    /**
     * Clear old suggestions
     */
    _clearOldSuggestions() {
        const now = Date.now();
        const maxAge = 30000; // 30 seconds
        
        for (const [suggestionId, suggestion] of this.activeSuggestions) {
            if (now - suggestion.createdAt > maxAge) {
                this._removeSuggestion(suggestion);
            }
        }
    }

    /**
     * Clear all suggestions
     */
    _clearAllSuggestions() {
        for (const [suggestionId, suggestion] of this.activeSuggestions) {
            this._removeSuggestion(suggestion);
        }
    }

    /**
     * Generate suggestion ID
     */
    _generateSuggestionId(messageData) {
        const timestamp = Date.now();
        const conversationId = messageData.conversationId || 'unknown';
        return `${conversationId}-${timestamp}`;
    }

    /**
     * Escape HTML
     */
    _escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Add suggestion styles
     */
    _addSuggestionStyles() {
        const styleId = 'personasync-suggestion-styles';
        if (document.getElementById(styleId)) return;
        
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .personasync-suggestion {
                position: relative;
                background: #f8f9fa;
                border: 1px solid #dee2e6;
                border-radius: 8px;
                margin: 8px 0;
                padding: 12px;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
                opacity: 0;
                transform: translateY(10px);
                transition: all 0.3s ease;
                max-width: 100%;
                word-wrap: break-word;
            }
            
            .personasync-suggestion.personasync-suggestion-visible {
                opacity: 1;
                transform: translateY(0);
            }
            
            .personasync-suggestion-content {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            
            .personasync-suggestion-text {
                font-weight: 500;
                color: #2c3e50;
                line-height: 1.4;
            }
            
            .personasync-suggestion-meta {
                display: flex;
                gap: 12px;
                font-size: 12px;
                color: #6c757d;
            }
            
            .personasync-suggestion-actions {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
            }
            
            .personasync-suggestion-actions button {
                padding: 6px 12px;
                border: none;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
            }
            
            .personasync-accept {
                background: #28a745;
                color: white;
            }
            
            .personasync-accept:hover {
                background: #218838;
            }
            
            .personasync-edit {
                background: #ffc107;
                color: #212529;
            }
            
            .personasync-edit:hover {
                background: #e0a800;
            }
            
            .personasync-reject {
                background: #dc3545;
                color: white;
            }
            
            .personasync-reject:hover {
                background: #c82333;
            }
            
            .personasync-explain {
                background: #6c757d;
                color: white;
            }
            
            .personasync-explain:hover {
                background: #5a6268;
            }
            
            .personasync-explanation {
                margin-top: 8px;
                padding: 8px;
                background: #e9ecef;
                border-radius: 4px;
                font-size: 12px;
                color: #495057;
            }
            
            /* Dark mode support */
            @media (prefers-color-scheme: dark) {
                .personasync-suggestion {
                    background: #2c3e50;
                    border-color: #495057;
                    color: #ecf0f1;
                }
                
                .personasync-suggestion-text {
                    color: #ecf0f1;
                }
                
                .personasync-suggestion-meta {
                    color: #bdc3c7;
                }
                
                .personasync-explanation {
                    background: #34495e;
                    color: #bdc3c7;
                }
            }
            
            /* Mobile responsive */
            @media (max-width: 768px) {
                .personasync-suggestion {
                    margin: 4px 0;
                    padding: 8px;
                    font-size: 13px;
                }
                
                .personasync-suggestion-actions {
                    gap: 4px;
                }
                
                .personasync-suggestion-actions button {
                    padding: 4px 8px;
                    font-size: 11px;
                }
            }
        `;
        
        document.head.appendChild(style);
    }

    /**
     * Delay helper
     */
    _delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Update performance metrics
     */
    _updateMetrics(injectionTime, success) {
        if (success) {
            this.metrics.injectionsSuccessful++;
        } else {
            this.metrics.errors++;
        }
        
        // Update average injection time
        this.metrics.averageInjectionTime = 
            (this.metrics.averageInjectionTime * (this.metrics.injectionsAttempted - 1) + injectionTime) / 
            this.metrics.injectionsAttempted;
    }

    /**
     * Get performance metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            successRate: this.metrics.injectionsAttempted > 0 ? 
                this.metrics.injectionsSuccessful / this.metrics.injectionsAttempted : 0,
            acceptanceRate: this.metrics.suggestionsAccepted + this.metrics.suggestionsRejected > 0 ? 
                this.metrics.suggestionsAccepted / (this.metrics.suggestionsAccepted + this.metrics.suggestionsRejected) : 0,
            activeSuggestions: this.activeSuggestions.size,
            currentPlatform: this.currentPlatform
        };
    }

    /**
     * Get active suggestions
     */
    getActiveSuggestions() {
        return Array.from(this.activeSuggestions.entries()).map(([id, suggestion]) => ({
            id,
            data: suggestion.data,
            createdAt: suggestion.createdAt,
            age: Date.now() - suggestion.createdAt
        }));
    }

    /**
     * Clear all active suggestions
     */
    clearAllSuggestions() {
        this._clearAllSuggestions();
    }

    /**
     * Destroy the injector
     */
    async destroy() {
        // Clear all suggestions
        this.clearAllSuggestions();
        
        // Destroy UI components
        if (this.suggestionUI) {
            await this.suggestionUI.destroy();
        }
        
        if (this.typingIndicator) {
            await this.typingIndicator.destroy();
        }
        
        // Clear references
        this.activeSuggestions.clear();
        this.eventListeners.clear();
        
        this.isInitialized = false;
        console.log('🗑️ Enhanced DOM Injector destroyed');
    }
}

// UI Components
class SuggestionUIComponent {
    async initialize() {
        // Initialize suggestion UI
    }
    
    async destroy() {
        // Cleanup suggestion UI
    }
}

class TypingIndicatorComponent {
    async initialize() {
        // Initialize typing indicator
    }
    
    async show(duration) {
        // Show typing indicator for specified duration
    }
    
    async destroy() {
        // Cleanup typing indicator
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.EnhancedDOMInjector = EnhancedDOMInjector;
        console.log('PersonaSync AI: Enhanced DOM Injector loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = EnhancedDOMInjector;
    }
})();
