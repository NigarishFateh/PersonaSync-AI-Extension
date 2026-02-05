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
            }
        }

        async handleSendMessage(data) {
            const { message, conversationId } = data;

            const inputElement = document.querySelector(SELECTORS.textInput);
            if (!inputElement) throw new Error('Google Chat message input not found');

            const profileKey = `profile_google_chat_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            const typingOptions = window.PersonaSyncTypingSimulator
                ? window.PersonaSyncTypingSimulator.getSimulationOptionsFromProfile(profile)
                : {};

            await window.PersonaSyncDOMSimulator.typeHumanLike(inputElement, message, typingOptions);
            return this.sendMessage();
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
            if (window.PersonaSyncReplySuggestionManager) {
                const suggestionManager = new window.PersonaSyncReplySuggestionManager();
                suggestionManager.requestSuggestion({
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
