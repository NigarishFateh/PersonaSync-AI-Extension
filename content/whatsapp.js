// WhatsApp Web Content Script
// Handles WhatsApp-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: WhatsApp content script loaded');

    // WhatsApp-specific selectors (these may need updates as WhatsApp changes their UI)
    const SELECTORS = {
        chatList: '[data-testid="chat-list"]',
        messageList: '[data-testid="conversation-panel-messages"]',
        messageInput: '[data-testid="conversation-compose-box-input"]',
        chatHeader: 'header[data-testid="conversation-header"]',
        messageItem: '[data-testid="msg-container"]',
        contactName: '[data-testid="conversation-info-header-chat-title"]'
    };

    class WhatsAppIntegration {
        constructor() {
            this.currentChat = null;
            this.messageObserverId = null;
            this.init();
        }

        async init() {
            console.log('PersonaSync AI: Initializing WhatsApp integration');

            try {
                // Wait for WhatsApp to fully load
                await window.PersonaSyncObserver.waitForElement(SELECTORS.chatList, 15000);
                console.log('PersonaSync AI: WhatsApp UI loaded');

                // Monitor chat changes
                this.observeChatChanges();

                // Monitor new messages
                this.observeMessages();

                console.log('PersonaSync AI: WhatsApp integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize WhatsApp integration', error);
            }
        }

        observeChatChanges() {
            // Watch for chat header changes to detect when user switches conversations
            window.PersonaSyncObserver.observe(
                SELECTORS.chatHeader,
                (mutations, element) => {
                    this.handleChatChange(element);
                },
                { childList: true, subtree: true, characterData: true }
            );
        }

        observeMessages() {
            // Watch for new messages in the conversation
            this.messageObserverId = window.PersonaSyncObserver.observeAdditions(
                SELECTORS.messageItem,
                (messageElement) => {
                    this.handleNewMessage(messageElement);
                }
            );
        }

        handleChatChange(headerElement) {
            const contactNameElement = headerElement.querySelector(SELECTORS.contactName);
            if (contactNameElement) {
                const contactName = contactNameElement.textContent.trim();

                if (this.currentChat !== contactName) {
                    this.currentChat = contactName;
                    console.log(`PersonaSync AI: Switched to chat with ${contactName}`);

                    // Notify background script of chat change
                    chrome.runtime.sendMessage({
                        type: 'CHAT_CHANGED',
                        data: {
                            platform: 'whatsapp',
                            contact: contactName,
                            timestamp: Date.now()
                        }
                    });
                }
            }
        }

        handleNewMessage(messageElement) {
            // Extract message data
            const isOutgoing = messageElement.classList.contains('message-out') ||
                messageElement.querySelector('[data-testid="msg-meta"]')?.closest('[class*="message-out"]');

            const messageText = this.extractMessageText(messageElement);

            if (messageText) {
                console.log(`PersonaSync AI: New message detected (${isOutgoing ? 'sent' : 'received'}):`, messageText.substring(0, 50));

                // Send to background for processing
                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'whatsapp',
                        contact: this.currentChat,
                        message: messageText,
                        direction: isOutgoing ? 'outgoing' : 'incoming',
                        timestamp: Date.now()
                    }
                });
            }
        }

        extractMessageText(messageElement) {
            const textElement = messageElement.querySelector('[class*="copyable-text"]');
            return textElement ? textElement.textContent.trim() : null;
        }

        /**
         * Insert text into the message input
         * @param {string} text - Text to insert
         */
        insertText(text) {
            const inputElement = document.querySelector(SELECTORS.messageInput);
            if (inputElement) {
                inputElement.textContent = text;

                // Trigger input event to notify WhatsApp
                const event = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                });
                inputElement.dispatchEvent(event);

                console.log('PersonaSync AI: Text inserted into WhatsApp input');
                return true;
            }
            return false;
        }
    }

    // Initialize when platform is detected
    if (window.PersonaSyncDetector?.currentPlatform?.platform === 'whatsapp') {
        window.PersonaSyncWhatsApp = new WhatsAppIntegration();
    }
})();
