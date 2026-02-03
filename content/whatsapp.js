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

                // Initialize Generic Message Observer
                this.messageObserver = new window.PersonaSyncMessageObserver({
                    platform: 'whatsapp',
                    selectors: {
                        messageList: SELECTORS.messageList,
                        messageItem: SELECTORS.messageItem
                    },
                    parser: (messageElement) => this.parseMessage(messageElement),
                    onMessage: (data) => this.handleIncomingMessage(data)
                });

                await this.messageObserver.start();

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

        parseMessage(messageElement) {
            // Extract message text
            const textElement = messageElement.querySelector('[class*="copyable-text"]');
            if (!textElement) return null;

            const text = textElement.textContent.trim();
            if (!text) return null;

            // Detect if outgoing
            const isOutgoing = messageElement.classList.contains('message-out') ||
                messageElement.querySelector('[data-testid="msg-meta"]')?.closest('[class*="message-out"]');

            // Extract sender (WhatsApp identifies sender in the meta text for groups)
            let sender = this.currentChat; // Default to current chat name (DM)
            const metaElement = textElement.closest('[data-pre-plain-text]');
            if (metaElement) {
                const metaText = metaElement.getAttribute('data-pre-plain-text');
                // Format is usually "[HH:mm, DD/MM/YYYY] Sender Name: "
                const match = metaText.match(/\] (.*?):/);
                if (match && match[1]) {
                    sender = match[1];
                }
            }

            // Extract timestamp if possible
            let timestamp = Date.now();
            const timeElement = messageElement.querySelector('[data-testid="msg-meta"]');
            if (timeElement) {
                // This is harder to parse into a real Date without more logic, 
                // but we have a placeholder for now
            }

            return { text, sender, isOutgoing, timestamp };
        }

        handleIncomingMessage(data) {
            console.log(`PersonaSync AI: Incoming WhatsApp message from ${data.sender}:`, data.text.substring(0, 50));

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'whatsapp',
                    contact: data.sender,
                    message: data.text,
                    direction: 'incoming',
                    timestamp: data.timestamp
                }
            });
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
