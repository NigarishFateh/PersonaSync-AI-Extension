// Instagram Direct Content Script
// Handles Instagram Direct Messages-specific DOM interactions

(function () {
    'use strict';

    console.log('PersonaSync AI: Instagram content script loaded');

    // Instagram-specific selectors
    const SELECTORS = {
        messageList: '[role="grid"]',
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

                // Monitor new messages
                this.observeMessages();

                console.log('PersonaSync AI: Instagram integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Instagram integration', error);
            }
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

        observeMessages() {
            // Watch for new messages
            this.messageObserverId = window.PersonaSyncObserver.observeAdditions(
                SELECTORS.messageItem,
                (messageElement) => {
                    this.handleNewMessage(messageElement);
                }
            );
        }

        handleThreadChange() {
            const threadId = this.extractThreadId();

            if (this.currentThread !== threadId) {
                this.currentThread = threadId;
                console.log(`PersonaSync AI: Switched to Instagram thread: ${threadId}`);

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

        handleNewMessage(messageElement) {
            const messageContent = this.extractMessageContent(messageElement);

            if (messageContent) {
                console.log(`PersonaSync AI: New Instagram message:`, messageContent.substring(0, 50));

                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'instagram',
                        threadId: this.currentThread,
                        message: messageContent,
                        timestamp: Date.now()
                    }
                });
            }
        }

        extractMessageContent(messageElement) {
            const contentElements = messageElement.querySelectorAll(SELECTORS.messageContent);

            // Filter out non-message content and get the actual message text
            for (const element of contentElements) {
                const text = element.textContent.trim();
                if (text && text.length > 0 && !text.includes('•')) {
                    return text;
                }
            }

            return null;
        }

        /**
         * Insert text into Instagram's message input
         * @param {string} text - Text to insert
         */
        insertText(text) {
            const textInput = document.querySelector(SELECTORS.textInput);
            if (textInput) {
                // Instagram uses contenteditable
                textInput.textContent = text;

                // Trigger input event
                const event = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                });
                textInput.dispatchEvent(event);

                // Focus the input
                textInput.focus();

                console.log('PersonaSync AI: Text inserted into Instagram input');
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
