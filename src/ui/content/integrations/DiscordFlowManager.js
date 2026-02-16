/**
 * Discord Integration Flow Manager
 * Ensures all components work together with updated selectors and CSS
 */

class DiscordFlowManager {
    constructor() {
        this.isInitialized = false;
        this.selectorsValid = false;
        this.retryCount = 0;
        this.maxRetries = 5;
    }

    async init() {
        if (this.isInitialized) return;
        
        console.log('PersonaSync AI: [DiscordFlow] Initializing Discord integration flow...');
        
        // 1. Validate Discord DOM is ready
        await this.waitForDiscordDOM();
        
        // 2. Validate critical selectors
        await this.validateDiscordSelectors();
        
        // 3. Initialize components
        await this.initializeComponents();
        
        this.isInitialized = true;
        console.log('PersonaSync AI: [DiscordFlow] Discord integration flow initialized successfully');
    }

    async waitForDiscordDOM() {
        const maxAttempts = 50;
        let attempts = 0;

        while (attempts < maxAttempts) {
            // Check for Discord app mount
            const appMount = document.getElementById('app-mount') ||
                document.querySelector('[class^="app_"]') ||
                document.querySelector('[class*="appMount_"]');

            if (appMount) {
                console.log('PersonaSync AI: [DiscordFlow] Discord DOM ready');
                return true;
            }

            await new Promise(resolve => setTimeout(resolve, 200));
            attempts++;
        }

        console.warn('PersonaSync AI: [DiscordFlow] Discord DOM not detected after timeout, proceeding anyway');
        return false;
    }

    async validateDiscordSelectors() {
        console.log('PersonaSync AI: [DiscordFlow] Validating Discord selectors...');
        
        const discordSelectors = [
            'div[role="textbox"][contenteditable="true"]',
            '[data-slate-editor="true"]',
            '[class*="slateTextArea_"] [contenteditable="true"]',
            '[contenteditable="true"]',
            '[class*="textArea_"] textarea',
            '[class*="chatInput_"] textarea',
            'div[contenteditable="true"][data-testid="chat-input"]',
            'div[contenteditable="true"][aria-label*="Message"]',
            'textarea[placeholder*="Message"]',
            'form[class*="chat_"] textarea',
            'div[class*="channelTextArea_"] textarea',
            'div[class*="form_"] [contenteditable="true"]'
        ];

        for (const selector of discordSelectors) {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
                this.selectorsValid = true;
                console.log(`PersonaSync AI: [DiscordFlow] Selector valid: ${selector} (${elements.length} elements)`);
                return true;
            }
        }

        console.error('PersonaSync AI: [DiscordFlow] No valid Discord selectors found');
        this.selectorsValid = false;
        return false;
    }

    async initializeComponents() {
        console.log('PersonaSync AI: [DiscordFlow] Initializing Discord components...');
        
        // Initialize AttachmentUI with Discord-specific config
        if (window.PersonaSyncAttachmentUI) {
            console.log('PersonaSync AI: [DiscordFlow] Initializing AttachmentUI...');
            // AttachmentUI will automatically detect Discord and use enhanced selectors
        }

        // Initialize Enhanced Message Observer
        if (window.PersonaSyncEnhancedMessageObserver) {
            const discordConfig = {
                platform: 'discord',
                selectors: {
                    messageItem: '[data-list-item-id^="chat-messages-"], [data-message-id], li[class*="messageListItem_"]',
                    input: 'div[role="textbox"][contenteditable="true"], [data-slate-editor="true"], [class*="slateTextArea_"] [contenteditable="true"], [contenteditable="true"], [class*="textArea_"] textarea, [class*="chatInput_"] textarea, div[contenteditable="true"][data-testid="chat-input"], div[contenteditable="true"][aria-label*="Message"], textarea[placeholder*="Message"], form[class*="chat_"] textarea, div[class*="channelTextArea_"] textarea, div[class*="form_"] [contenteditable="true"]',
                    sendBtn: 'button[aria-label="Send Message"], [role="button"][aria-label="Send Message"], [class*="sendButton_"]'
                },
                pollInterval: 1000,
                parser: this.parseDiscordMessage.bind(this),
                onMessage: this.handleDiscordMessage.bind(this)
            };
            
            await window.PersonaSyncEnhancedMessageObserver.startObserving(discordConfig);
        }

        // Initialize Discord Adapter
        if (window.PersonaSyncDiscordAdapter) {
            console.log('PersonaSync AI: [DiscordFlow] Initializing DiscordAdapter...');
            await window.PersonaSyncDiscordAdapter.init();
        }

        // Initialize Suggestion Manager
        if (window.PersonaSyncSuggestionManager) {
            console.log('PersonaSync AI: [DiscordFlow] SuggestionManager already initialized');
        }

        console.log('PersonaSync AI: [DiscordFlow] All Discord components initialized');
    }

    parseDiscordMessage(node) {
        try {
            // Enhanced Discord message parsing
            const content = node.querySelector('[class*="messageContent_"]') ||
                node.querySelector('[id^="message-content-"]') ||
                node.querySelector('[class*="markup_"]') ||
                node.querySelector('[class*="messageText_"]') ||
                node.querySelector('[class*="content_"]') ||
                node.querySelector('[data-slate-object="true"]') ||
                node.querySelector('[class*="message_"] [class*="content"]') ||
                node.querySelector('[data-message-id] div[class*="content"]');

            const senderNode = node.querySelector('[class*="username_"]') ||
                node.querySelector('[class*="headerText_"] span') ||
                node.querySelector('[class*="headerText_"]') ||
                node.querySelector('[data-username]') ||
                node.querySelector('.username') ||
                node.querySelector('span[class*="name_"]') ||
                node.querySelector('[class*="user_"] [class*="name"]');

            const timestamp = node.querySelector('time') ||
                node.querySelector('[data-timestamp]') ||
                node.querySelector('[class*="timestamp_"]') ||
                node.getAttribute('data-timestamp') ||
                Date.now();

            return {
                sender: senderNode?.textContent?.trim() || 'Unknown',
                text: content?.textContent?.trim() || '',
                timestamp,
                isOutgoing: this.isDiscordOutgoingMessage(node),
                element: node
            };
        } catch (error) {
            console.error('PersonaSync AI: [DiscordFlow] Error parsing Discord message:', error);
            return {
                sender: 'Unknown',
                text: '',
                timestamp: Date.now(),
                isOutgoing: false,
                element: node
            };
        }
    }

    isDiscordOutgoingMessage(node) {
        // Enhanced logic to detect outgoing Discord messages
        const selfUserId = this.getDiscordSelfUserId();
        const senderUserId = this.getDiscordSenderUserId(node);

        if (selfUserId && senderUserId) {
            return selfUserId === senderUserId;
        }

        // Fallback to name matching
        const selfIdentity = this.getDiscordSelfIdentity();
        const sender = this.getDiscordSenderName(node);
        
        if (selfIdentity && sender) {
            return sender === selfIdentity ||
                (selfIdentity.includes('#') && sender === selfIdentity.split('#')[0]);
        }

        return false;
    }

    getDiscordSelfUserId() {
        // Extract self user ID from Discord account panel
        const accountPanel = document.querySelector('section[aria-label="User area"]');
        if (accountPanel) {
            const avatar = accountPanel.querySelector('img[class*="avatar_"]');
            if (avatar && avatar.src) {
                const idMatch = avatar.src.match(/avatars\/(\d+)\//);
                return idMatch ? idMatch[1] : null;
            }
        }
        return null;
    }

    getDiscordSenderUserId(node) {
        // Extract sender user ID from message node
        const avatar = node.querySelector('img[class*="avatar_"]');
        if (avatar && avatar.src) {
            const idMatch = avatar.src.match(/avatars\/(\d+)\//);
            return idMatch ? idMatch[1] : null;
        }
        return null;
    }

    getDiscordSelfIdentity() {
        // Extract self identity from Discord account panel
        const accountPanel = document.querySelector('section[aria-label="User area"]');
        if (accountPanel) {
            const nameEl = accountPanel.querySelector('[class*="title_"]') ||
                accountPanel.querySelector('.username') ||
                accountPanel.querySelector('[class*="nameTag_"] span');

            return nameEl ? nameEl.textContent.trim() : null;
        }
        return null;
    }

    getDiscordSenderName(node) {
        // Extract sender name from message node
        const senderNode = node.querySelector('[class*="username_"]') ||
            node.querySelector('[class*="headerText_"] span') ||
            node.querySelector('[class*="headerText_"]') ||
            node.querySelector('[data-username]') ||
            node.querySelector('.username') ||
            node.querySelector('span[class*="name_"]');

        return senderNode ? senderNode.textContent.trim() : null;
    }

    async handleDiscordMessage(messageData) {
        // Enhanced Discord message handling
        console.log(`PersonaSync AI: [DiscordFlow] Processing Discord message:`, {
            sender: messageData.sender,
            text: messageData.text?.substring(0, 50) + '...',
            isOutgoing: messageData.isOutgoing
        });

        // Store message if needed
        if (window.PersonaSyncMessageStorage) {
            await window.PersonaSyncMessageStorage.storeMessage(messageData);
        }
    }

    async retryInitialization() {
        if (this.retryCount >= this.maxRetries) {
            console.error('PersonaSync AI: [DiscordFlow] Max initialization retries reached');
            return false;
        }

        this.retryCount++;
        console.log(`PersonaSync AI: [DiscordFlow] Retrying initialization (${this.retryCount}/${this.maxRetries})...`);
        
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        return this.init();
    }

    getStats() {
        return {
            initialized: this.isInitialized,
            selectorsValid: this.selectorsValid,
            retryCount: this.retryCount,
            platform: 'discord'
        };
    }
}

// Export for global use
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncDiscordFlowManager = new DiscordFlowManager();
        console.log('PersonaSync AI: [DiscordFlow] Discord Flow Manager loaded');
    }
})();
