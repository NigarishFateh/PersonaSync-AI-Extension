// WhatsApp Web Content Script
// Handles WhatsApp-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: WhatsApp content script loaded');
    console.log("PersonaSync loaded");

    // WhatsApp-specific selectors (these may need updates as WhatsApp changes their UI)
    const SELECTORS = {
        chatList: '[data-testid="chat-list"]',
        messageList: [
            '[role="log"]',
            '[data-testid="conversation-panel-messages"]'
        ],
        messageInput: '[data-testid="conversation-compose-box-input"]',
        chatHeader: 'header[data-testid="conversation-header"]',
        messageItem: '[data-testid="msg-container"]',
        contactName: '[data-testid="conversation-info-header-chat-title"]'
    };

    class WhatsAppIntegration {
        constructor() {
            this.currentChat = null;
            this.messageObserverId = null;
            this.suggestionManager = window.PersonaSyncReplySuggestionManager ? new window.PersonaSyncReplySuggestionManager() : null;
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

                console.log('PersonaSync AI: WhatsApp integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize WhatsApp integration', error);
                window.PersonaSyncRecoveryHandler?.logError('whatsappInit', error, false);
            }
        }

        async handleSendMessage(data) {
            const { message, conversationId } = data;

            // 1. Ensure we are in the correct chat or switching is out of scope for now
            // (The background script usually only triggers this for active tabs)

            // 2. Find input
            const inputElement = document.querySelector(SELECTORS.messageInput);
            if (!inputElement) throw new Error('WhatsApp message input not found');

            // 3. Get personality profile for typing simulation
            const profileKey = `profile_whatsapp_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            const typingOptions = window.PersonaSyncTypingSimulator
                ? await window.PersonaSyncTypingSimulator.getSimulationOptionsFromProfile(profile)
                : {};

            // 4. Type message
            await window.PersonaSyncDOMSimulator.typeHumanLike(inputElement, message, typingOptions);

            // 5. Send message
            return this.sendMessage();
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
            // 1. Identify Content Container
            // WhatsApp uses 'copyable-text' for the main text area
            const textContainer = messageElement.querySelector('.copyable-text');
            if (!textContainer) return null;

            // 2. Handle Emojis & Multiline
            // WhatsApp renders emojis as <img> tags and lines as <span> or <br>
            // Using a recursive text extractor to handle these
            const extractRichText = (node) => {
                let text = '';
                node.childNodes.forEach(child => {
                    if (child.nodeType === Node.TEXT_NODE) {
                        text += child.textContent;
                    } else if (child.nodeName === 'BR') {
                        text += '\n';
                    } else if (child.nodeName === 'IMG' && child.hasAttribute('alt')) {
                        // WhatsApp emojis have alt text
                        text += child.getAttribute('alt');
                    } else if (child.nodeType === Node.ELEMENT_NODE) {
                        text += extractRichText(child);
                    }
                });
                return text;
            };

            const fullText = extractRichText(textContainer).trim();
            if (!fullText) return null;

            // 3. Detect Sender vs Self
            // WhatsApp uses specific classes on the message shell (the element above msg-container often)
            // or we can check the color/alignment classes on msg-container itself.
            const messageWrapper = messageElement.closest('.message-in, .message-out');
            const isOutgoing = messageWrapper ?
                messageWrapper.classList.contains('message-out') :
                (messageElement.querySelector('.message-out') !== null || messageElement.querySelector('[aria-label*="You"]') !== null);

            // 4. Extract Sender Name
            let sender = this.currentThread || 'Unknown';

            // For groups, the sender name is often in a specific div with a unique color
            const senderNameElement = messageElement.querySelector('[class*="color-"] span[dir="auto"]');
            if (senderNameElement) {
                sender = senderNameElement.textContent.trim();
            } else {
                // Fallback to data-pre-plain-text which is used in copy-paste metadata
                const metaText = textContainer.getAttribute('data-pre-plain-text');
                if (metaText) {
                    const match = metaText.match(/\] (.*?):/);
                    if (match && match[1]) {
                        sender = match[1];
                    }
                }
            }

            // 5. Extract Timestamp
            let timestamp = Date.now();
            const timeElement = messageElement.querySelector('[data-testid="msg-meta"]');
            if (timeElement) {
                const timeText = timeElement.textContent.trim();
                // Simple parser for "HH:mm" formatted strings (heuristic)
                const now = new Date();
                const timeMatch = timeText.match(/(\d{1,2}):(\d{2})/);
                if (timeMatch) {
                    now.setHours(parseInt(timeMatch[1], 10));
                    now.setMinutes(parseInt(timeMatch[2], 10));
                    timestamp = now.getTime();
                }
            }

            return {
                text: fullText,
                sender,
                isOutgoing,
                timestamp
            };
        }

        handleIncomingMessage(data) {
            console.log("New WhatsApp message detected:", data.text);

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

            // Trigger reply suggestion if suggestion manager is available
            if (this.suggestionManager) {
                this.suggestionManager.requestSuggestion({
                    platform: 'whatsapp',
                    conversationId: data.sender || this.currentChat,
                    incomingMessage: data.text,
                    sender: data.sender
                });
            }
        }

        handleChatChange(headerElement) {
            const contactNameElement = headerElement.querySelector(SELECTORS.contactName);
            if (contactNameElement) {
                const contactName = contactNameElement.textContent.trim();

                if (this.currentChat !== contactName) {
                    this.currentChat = contactName;
                    console.log(`PersonaSync AI: Switched to chat with ${contactName}`);

                    // Safety check for invalidated context
                    if (!chrome.runtime?.id) return;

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
            if (inputElement && window.PersonaSyncDOMSimulator) {
                return window.PersonaSyncDOMSimulator.insertText(inputElement, text);
            }
            return false;
        }

        /**
         * Triggers the send action
         */
        sendMessage() {
            // Try specific Send button first (natural interaction)
            const sendButton = document.querySelector('button[aria-label="Send"]') ||
                document.querySelector('[data-testid="send"]');

            if (sendButton) {
                console.log('PersonaSync AI: Clicking WhatsApp send button');
                sendButton.click();
                return true;
            }

            // Fallback to Enter key on input element
            const inputElement = document.querySelector(SELECTORS.messageInput);
            if (inputElement && window.PersonaSyncDOMSimulator) {
                console.log('PersonaSync AI: Simulating Enter key for WhatsApp');
                window.PersonaSyncDOMSimulator.simulateEnter(inputElement);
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
