// Instagram Direct Content Script
// Handles Instagram Direct Messages-specific DOM interactions

(function () {
    'use strict';

    console.log('PersonaSync AI: Instagram content script loaded');
    console.log("PersonaSync loaded");

    // Instagram-specific selectors
    const SELECTORS = {
        messageList: [
            '[role="log"]',
            '[role="grid"]'
        ],
        messageItem: '[role="row"]',
        messageContent: '[dir="auto"]',
        textInput: '[aria-label*="Message" i]',
        threadHeader: 'header',
        username: '[class*="x1lliihq"]'
    };

    class InstagramIntegration {
        constructor() {
            this.currentThread = null;
            this.messageObserverId = null;
            this.suggestionManager = window.PersonaSyncReplySuggestionManager ? new window.PersonaSyncReplySuggestionManager() : null;
            this.init();
        }

        async init() {
            console.log('PersonaSync AI: Initializing Instagram integration');

            try {
                // Check if we're on the direct messages page
                if (!window.location.pathname.includes('/direct')) {
                    console.log('PersonaSync AI: Not on Instagram Direct Messages page');
                    return;
                }

                // Wait for Instagram to fully load
                await window.PersonaSyncObserver.waitForElement(SELECTORS.textInput, 15000);
                console.log('PersonaSync AI: Instagram Direct UI loaded');

                // Monitor thread changes
                this.observeThreadChanges();

                // Initialize Generic Message Observer
                this.messageObserver = new window.PersonaSyncMessageObserver({
                    platform: 'instagram',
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

                console.log('PersonaSync AI: Instagram integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Instagram integration', error);
                window.PersonaSyncRecoveryHandler?.logError('instagramInit', error, false);
            }
        }

        async handleSendMessage(data) {
            const { message, threadId } = data;

            const inputElement = document.querySelector(SELECTORS.textInput);
            if (!inputElement) throw new Error('Instagram message input not found');

            const profileKey = `profile_instagram_${threadId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            const typingOptions = window.PersonaSyncTypingSimulator
                ? window.PersonaSyncTypingSimulator.getSimulationOptionsFromProfile(profile)
                : {};

            await window.PersonaSyncDOMSimulator.typeHumanLike(inputElement, message, typingOptions);
            return this.sendMessage();
        }

        observeThreadChanges() {
            // Watch for URL changes to detect thread switches
            let lastUrl = window.location.href;

            const urlObserver = setInterval(() => {
                const currentUrl = window.location.href;
                if (currentUrl !== lastUrl) {
                    lastUrl = currentUrl;
                    this.handleThreadChange();
                }
            }, 500);

            this.urlObserver = urlObserver;
        }

        handleThreadChange() {
            const threadId = this.extractThreadId();

            if (this.currentThread !== threadId) {
                this.currentThread = threadId;
                console.log(`PersonaSync AI: Switched to Instagram thread: ${threadId}`);

                // Safety check for invalidated context
                if (!chrome.runtime?.id) return;

                chrome.runtime.sendMessage({
                    type: 'THREAD_CHANGED',
                    data: {
                        platform: 'instagram',
                        threadId: threadId,
                        timestamp: Date.now()
                    }
                });
            }
        }

        extractThreadId() {
            const match = window.location.pathname.match(/\/direct\/t\/([^/]+)/);
            return match ? match[1] : null;
        }

        parseMessage(messageElement) {
            // 1. Extract Message Content
            // Instagram messages are often deeply nested. We look for elements with dir="auto" 
            // but filtered to be actual message bubbles.
            const contentElements = messageElement.querySelectorAll(SELECTORS.messageContent);
            let text = '';

            for (const element of contentElements) {
                // Heuristic: Message text usually doesn't have many children and is long enough
                const t = element.innerText.trim();
                if (t && !t.includes('\n') && t.length > 0) {
                    text = t;
                    break;
                }
            }

            if (!text) return null;

            // 2. Identify Outgoing vs Incoming
            // In Instagram DM, incoming messages usually have a specific background or alignment.
            // Often, outgoing messages are wrapped in a container with a class like 'xat24cr' (alignment) 
            // or have a specific background color logic.
            // A more reliable way is checking the transform or flex alignment of the bubble's parent.
            const isOutgoing = messageElement.innerText.includes('You sent') ||
                messageElement.querySelector('[style*="align-items: flex-end"]') !== null ||
                messageElement.querySelector('.xat24cr') !== null ||
                messageElement.querySelector('[aria-label*="You"]') !== null;

            // 3. Extract Sender
            let sender = 'Instagram User';
            if (isOutgoing) {
                sender = 'Me';
            } else {
                // Try to find the username in the header if we're in a single chat
                const headerUsername = document.querySelector('header span[role="link"]');
                if (headerUsername) {
                    sender = headerUsername.textContent.trim();
                }
            }

            // 4. Extract Timestamp
            // Instagram usually shows timestamps on hover or as small text between groups.
            // For a single message item, it might not be present.
            let timestamp = Date.now();

            return {
                text,
                sender,
                isOutgoing,
                timestamp
            };
        }

        handleIncomingMessage(data) {
            console.log("New Instagram message detected:", data.text);

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'instagram',
                    threadId: this.currentThread,
                    sender: data.sender,
                    message: data.text,
                    timestamp: data.timestamp
                }
            });

            // Trigger reply suggestion if suggestion manager is available
            if (this.suggestionManager) {
                this.suggestionManager.requestSuggestion({
                    platform: 'instagram',
                    conversationId: this.currentThread,
                    incomingMessage: data.text,
                    sender: data.sender
                });
            }
        }

        /**
         * Insert text into Instagram's message input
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
         * Triggers the send action
         */
        sendMessage() {
            // Try finding the Send button (it appears after typing)
            // Instagram Send buttons often have role="button" and contain "Send" text
            const buttons = Array.from(document.querySelectorAll('div[role="button"], button'));
            const sendButton = buttons.find(b => b.textContent.trim() === 'Send');

            if (sendButton) {
                console.log('PersonaSync AI: Clicking Instagram send button');
                sendButton.click();
                return true;
            }

            // Fallback to Enter
            const textInput = document.querySelector(SELECTORS.textInput);
            if (textInput && window.PersonaSyncDOMSimulator) {
                console.log('PersonaSync AI: Simulating Enter key for Instagram');
                window.PersonaSyncDOMSimulator.simulateEnter(textInput);
                return true;
            }
            return false;
        }

        cleanup() {
            if (this.urlObserver) {
                clearInterval(this.urlObserver);
            }
        }
    }

    // Initialize when platform is detected
    if (window.PersonaSyncDetector?.currentPlatform?.platform === 'instagram') {
        window.PersonaSyncInstagram = new InstagramIntegration();
    }
})();
