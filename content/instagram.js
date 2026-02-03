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

                await this.messageObserver.start();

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

        parseMessage(messageElement) {
            // Extract message content
            const contentElements = messageElement.querySelectorAll(SELECTORS.messageContent);
            let text = null;

            // Filter out non-message content and get the actual message text
            for (const element of contentElements) {
                const t = element.textContent.trim();
                if (t && t.length > 0 && !t.includes('•')) {
                    text = t;
                    break;
                }
            }

            if (!text) return null;

            // Detect if outgoing: Instagram identifies user's own messages often by specific CSS classes
            // or by checking the parent's alignment/styling.
            const isOutgoing = messageElement.querySelector('[class*="xat24cr"]') !== null; // placeholder heuristic

            return {
                text,
                sender: 'Instagram User', // Sender name extraction on IG is tricky as it's often not in the message row
                isOutgoing,
                timestamp: Date.now()
            };
        }

        handleIncomingMessage(data) {
            console.log(`PersonaSync AI: Incoming Instagram message:`, data.text.substring(0, 50));

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'instagram',
                    threadId: this.currentThread,
                    message: data.text,
                    timestamp: data.timestamp
                }
            });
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
