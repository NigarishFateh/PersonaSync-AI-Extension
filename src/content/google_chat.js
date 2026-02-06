// Google Chat Content Script
// Handles Google Chat-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: Google Chat content script loaded');
    console.log("PersonaSync loaded");

    // Google Chat-specific selectors
    const SELECTORS = {
        messageList: [
            '[role="log"]',
            '[role="list"]'
        ],
        messageItem: [
            '[data-topic-id]',
            '[role="row"]',
            '[data-id*="msg-"]'
        ],
        messageContent: '[jsname="bgckF"]',
        textInput: '[aria-label*="message" i]',
        chatTitle: [
            '[data-member-id]',
            'div[role="main"] header h1',
            'div[role="main"] header [data-name]',
            '[aria-selected="true"] [data-name]',
            'header [role="button"] span'
        ],
        senderName: '[data-sender-name]'
    };

    class GoogleChatIntegration {
        constructor() {
            this.currentChat = null;
            this.messageObserverId = null;
            this.suggestionManager = window.PersonaSyncReplySuggestionManager ? new window.PersonaSyncReplySuggestionManager() : null;
            this.init();
        }

        async init() {
            console.log('PersonaSync AI: Initializing Google Chat integration');

            try {
                // Initial identification
                this.updateCurrentChat();

                // Wait for Google Chat to fully load
                await window.PersonaSyncObserver.waitForElement(SELECTORS.messageList, 15000);
                console.log('PersonaSync AI: Google Chat UI loaded');

                // Monitor chat changes
                this.observeChatChanges();

                // Periodic check for URL changes (important for SPAs)
                setInterval(() => this.updateCurrentChat(), 5000);

                // Initialize Generic Message Observer
                this.messageObserver = new window.PersonaSyncMessageObserver({
                    platform: 'google_chat',
                    selectors: {
                        messageList: SELECTORS.messageList,
                        messageItem: SELECTORS.messageItem
                    },
                    parser: (messageElement) => this.parseMessage(messageElement),
                    onMessage: (data) => this.handleIncomingMessage(data)
                });

                await this.messageObserver.startObserving();

                // Listen for messages from background
                chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                    if (message.type === 'SEND_MESSAGE') {
                        this.handleSendMessage(message.data)
                            .then(result => sendResponse({ success: true, data: result }))
                            .catch(error => sendResponse({ success: false, error: error.message }));
                        return true;
                    }
                });

                console.log('PersonaSync AI: Google Chat integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Google Chat integration', error);
                window.PersonaSyncRecoveryHandler?.logError('googleChatInit', error, false);
            }
        }

        async handleSendMessage(data) {
            const { message, conversationId } = data;

            // Guard: Ensure we are still in the same conversation
            const activeId = this.extractChatId();
            if (!activeId || (conversationId && activeId !== conversationId)) {
                console.warn(`PersonaSync AI: Conversation mismatch! Active: ${activeId}, Expected: ${conversationId}. Aborting send.`);
                throw new Error('Conversation mismatch');
            }

            console.log(`PersonaSync AI: Handling SEND_MESSAGE for Google Chat: ${conversationId}`);

            // 1. Find input
            const inputElement = document.querySelector(SELECTORS.textInput);
            if (!inputElement) {
                console.error('PersonaSync AI: Google Chat message input not found');
                throw new Error('Google Chat message input not found');
            }

            console.log('PersonaSync AI: Found Google Chat input, simulating typing...');

            // 2. Get personality profile for typing simulation
            const profileKey = `profile_google_chat_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            const typingOptions = window.PersonaSyncTypingSimulator
                ? await window.PersonaSyncTypingSimulator.getSimulationOptionsFromProfile(profile)
                : {};

            // 3. Type message
            await window.PersonaSyncDOMSimulator.typeHumanLike(inputElement, message, typingOptions);

            console.log('PersonaSync AI: Typing complete, sending message...');
            // 4. Send message
            return this.sendMessage();
        }

        extractChatId() {
            // Priority 1: URL (most stable in Google Chat)
            const url = window.location.href;

            // Refined Regex to support various Google Chat URL structures
            const match = url.match(/\/(dm|room|space|chat)\/([^/?#]+)/);

            if (match) {
                const type = match[1];
                const id = match[2];
                // Space IDs often start with AAAA... DM IDs are usually just long strings
                const normalizedId = `${type}_${id}`;
                return normalizedId;
            }

            // Priority 2: DOM Search
            for (const selector of SELECTORS.chatTitle) {
                const element = document.querySelector(selector);
                if (element) {
                    const title = element.textContent.trim();
                    if (title && title !== 'Chat') {
                        return title;
                    }
                }
            }

            // Priority 3: Fallback to document title
            if (document.title && document.title.includes('-')) {
                const parts = document.title.split('-');
                const name = parts[parts.length - 1].trim();
                if (name && name !== 'Google Chat') return name;
            }

            return null;
        }

        updateCurrentChat() {
            const chatId = this.extractChatId();
            if (chatId && this.currentChat !== chatId) {
                this.handleChatChange(chatId);
            } else if (!chatId) {
                console.warn('PersonaSync AI: Could not identify current Google Chat conversation');
            }
        }

        observeChatChanges() {
            // Watch for chat title changes or layout shifts
            window.PersonaSyncObserver.observe(
                SELECTORS.chatTitle,
                () => this.updateCurrentChat(),
                { childList: true, subtree: true, characterData: true }
            );
        }

        handleChatChange(chatName) {
            this.currentChat = chatName;
            console.log(`PersonaSync AI: Switched to Google Chat conversation: ${chatName}`);

            // Store in extension state as requested
            chrome.storage.local.set({ currentGoogleChatId: chatName });

            // Safety check for invalidated context
            if (!chrome.runtime?.id) return;

            chrome.runtime.sendMessage({
                type: 'CHAT_CHANGED',
                data: {
                    platform: 'google_chat',
                    chat: chatName,
                    timestamp: Date.now()
                }
            });
        }

        parseMessage(messageElement) {
            // Extract message content
            const contentElement = messageElement.querySelector(SELECTORS.messageContent);
            if (!contentElement) return null;

            const text = contentElement.textContent.trim();
            if (!text) return null;

            // Extract sender
            const senderElement = messageElement.querySelector(SELECTORS.senderName);
            const sender = senderElement ? senderElement.getAttribute('data-sender-name') : 'Unknown';

            // Detect if outgoing: Google Chat often has specific attributes or classes for own messages
            // Check if sender is 'Me' (English) or matches owner
            const isOutgoing = sender === 'Me' ||
                messageElement.querySelector('[jsname="Yp9DLd"]') !== null ||
                messageElement.querySelector('[aria-label*="You"]') !== null;

            return {
                text,
                sender,
                isOutgoing,
                timestamp: Date.now()
            };
        }

        handleIncomingMessage(data) {
            // Guard: Ignore if we haven't identified the chat yet
            if (!this.currentChat) {
                console.warn("PersonaSync AI: Ignoring message - No active Google Chat conversation identified yet.");
                // Try one more time to identify
                const id = this.extractChatId();
                if (id) {
                    this.handleChatChange(id);
                } else {
                    return;
                }
            }

            console.log("New Google Chat message detected:", data.text);

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'google_chat',
                    chat: this.currentChat,
                    sender: data.sender,
                    message: data.text,
                    timestamp: data.timestamp
                }
            });

            // Trigger reply suggestion if suggestion manager is available
            if (this.suggestionManager) {
                this.suggestionManager.requestSuggestion({
                    platform: 'google_chat',
                    conversationId: this.currentChat,
                    incomingMessage: data.text,
                    sender: data.sender
                });
            }
        }

        /**
         * Insert text into Google Chat's message input
         * @param {string} text - Text to insert
         */
        insertText(text) {
            const textInput = document.querySelector(SELECTORS.textInput);
            if (textInput && window.PersonaSyncDOMSimulator) {
                return window.PersonaSyncDOMSimulator.insertText(textInput, text);
            }
            return false;
        }

        /**
         * Triggers the send action (Google Chat uses Enter)
         */
        sendMessage() {
            const textInput = document.querySelector(SELECTORS.textInput);
            if (textInput && window.PersonaSyncDOMSimulator) {
                console.log('PersonaSync AI: Simulating Enter key for Google Chat');
                window.PersonaSyncDOMSimulator.simulateEnter(textInput);
                return true;
            }
            return false;
        }

        cleanup() {
            if (this.titleObserver) {
                clearInterval(this.titleObserver);
            }
        }
    }

    // Initialize when platform is detected
    if (window.PersonaSyncDetector?.currentPlatform?.platform === 'google_chat') {
        window.PersonaSyncGoogleChat = new GoogleChatIntegration();
    }
})();
