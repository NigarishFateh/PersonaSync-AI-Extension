// Google Chat Content Script
// Handles Google Chat-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: Google Chat content script loaded');

    // Google Chat-specific selectors
    const SELECTORS = {
        messageList: '[role="list"]',
        messageItem: '[data-topic-id]',
        messageContent: '[jsname="bgckF"]',
        textInput: '[aria-label*="message" i]',
        chatTitle: '[data-member-id]',
        senderName: '[data-sender-name]'
    };

    class GoogleChatIntegration {
        constructor() {
            this.currentChat = null;
            this.messageObserverId = null;
            this.init();
        }

        async init() {
            console.log('PersonaSync AI: Initializing Google Chat integration');

            try {
                // Wait for Google Chat to fully load
                await window.PersonaSyncObserver.waitForElement(SELECTORS.messageList, 15000);
                console.log('PersonaSync AI: Google Chat UI loaded');

                // Monitor chat changes
                this.observeChatChanges();

                // Monitor new messages
                this.observeMessages();

                console.log('PersonaSync AI: Google Chat integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Google Chat integration', error);
            }
        }

        observeChatChanges() {
            // Watch for chat title changes
            const titleObserver = setInterval(() => {
                const titleElement = document.querySelector(SELECTORS.chatTitle);
                if (titleElement) {
                    const chatName = titleElement.textContent.trim();
                    if (this.currentChat !== chatName) {
                        this.handleChatChange(chatName);
                    }
                }
            }, 1000);

            // Store interval ID for cleanup
            this.titleObserver = titleObserver;
        }

        observeMessages() {
            // Watch for new messages
            this.messageObserverId = window.PersonaSyncObserver.observeAdditions(
                SELECTORS.messageItem,
                (messageElement) => {
                    this.handleNewMessage(messageElement);
                }
            );
        }

        handleChatChange(chatName) {
            this.currentChat = chatName;
            console.log(`PersonaSync AI: Switched to Google Chat conversation: ${chatName}`);

            chrome.runtime.sendMessage({
                type: 'CHAT_CHANGED',
                data: {
                    platform: 'google_chat',
                    chat: chatName,
                    timestamp: Date.now()
                }
            });
        }

        handleNewMessage(messageElement) {
            const messageContent = this.extractMessageContent(messageElement);
            const senderName = this.extractSenderName(messageElement);

            if (messageContent) {
                console.log(`PersonaSync AI: New Google Chat message from ${senderName || 'unknown'}:`, messageContent.substring(0, 50));

                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'google_chat',
                        chat: this.currentChat,
                        sender: senderName,
                        message: messageContent,
                        timestamp: Date.now()
                    }
                });
            }
        }

        extractMessageContent(messageElement) {
            const contentElement = messageElement.querySelector(SELECTORS.messageContent);
            return contentElement ? contentElement.textContent.trim() : null;
        }

        extractSenderName(messageElement) {
            const senderElement = messageElement.querySelector(SELECTORS.senderName);
            return senderElement ? senderElement.getAttribute('data-sender-name') : null;
        }

        /**
         * Insert text into Google Chat's message input
         * @param {string} text - Text to insert
         */
        insertText(text) {
            const textInput = document.querySelector(SELECTORS.textInput);
            if (textInput) {
                // Google Chat uses contenteditable
                textInput.textContent = text;

                // Trigger input event
                const event = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                });
                textInput.dispatchEvent(event);

                console.log('PersonaSync AI: Text inserted into Google Chat input');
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
