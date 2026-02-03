// Discord Content Script
// Handles Discord-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: Discord content script loaded');

    // Discord-specific selectors
    const SELECTORS = {
        messageList: [
            '[class*="messagesWrapper"]',
            '[class*="scrollerInner-"]',
            '[role="list"][class*="scrollerBase-"]'
        ],
        messageItem: '[class*="message-"]',
        messageContent: '[class*="messageContent"]',
        textArea: '[class*="textArea"]',
        channelName: [
            '[class*="title-"][class*="channel"]',
            '[class*="titleWrapper-"] h1',
            '[class*="topic-"]',
            'header [role="button"] [class*="title-"]'
        ],
        username: '[class*="username"]'
    };

    class DiscordIntegration {
        constructor() {
            this.currentChannel = null;
            this.messageObserverId = null;
            this.init();
        }

        async init() {
            console.log('PersonaSync AI: Initializing Discord integration');

            try {
                // Wait for Discord to fully load
                await window.PersonaSyncObserver.waitForElement(SELECTORS.messageList, 15000);
                console.log('PersonaSync AI: Discord UI loaded');

                // Monitor channel changes
                this.observeChannelChanges();

                // Initialize Generic Message Observer
                this.messageObserver = new window.PersonaSyncMessageObserver({
                    platform: 'discord',
                    selectors: {
                        messageList: SELECTORS.messageList,
                        messageItem: SELECTORS.messageItem
                    },
                    parser: (messageElement) => this.parseMessage(messageElement),
                    onMessage: (data) => this.handleIncomingMessage(data)
                });

                await this.messageObserver.start();

                console.log('PersonaSync AI: Discord integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Discord integration', error);
            }
        }

        observeChannelChanges() {
            // Watch for channel name changes
            const channelSelector = SELECTORS.channelName;
            window.PersonaSyncObserver.observe(
                channelSelector,
                (mutations, element) => {
                    this.handleChannelChange(element);
                },
                { childList: true, subtree: true, characterData: true }
            );
        }

        parseMessage(messageElement) {
            // Extract message content
            const contentElement = messageElement.querySelector(SELECTORS.messageContent);
            if (!contentElement) return null;

            const text = contentElement.textContent.trim();
            if (!text) return null;

            // Extract username
            const usernameElement = messageElement.querySelector(SELECTORS.username);
            const sender = usernameElement ? usernameElement.textContent.trim() : 'Unknown';

            // Detect if outgoing (Discord doesn't have a simple "message-out" class, 
            // usually you'd check if the username matches the current user or check specific classes)
            // For now, we'll assume a specific class if possible or just check context.
            // A common way in Discord is checking if the message has certain classes like "isLocalBot" or similar, 
            // but for real users it's often about the author ID which requires more complex logic.
            // Let's use a heuristic: if it's the current user, it often has specific styling.
            const isOutgoing = messageElement.classList.contains('mentioned') || // Not reliable for self
                messageElement.querySelector('[class*="groupStart-"]') === null; // Also not reliable

            // Simple heuristic for now: check if there's an author name and it's not the user's name
            // (Requires user's name to be known, but we can at least filter by detecting specific "own message" indicators if they exist)
            // Discord actually makes it hard without checking the internal state.
            // Let's assume for now that we want all messages unless they are clearly "local".
            const isLocal = messageElement.querySelector('[class*="localBot-"]');

            return {
                text,
                sender,
                isOutgoing: !!isLocal, // placeholder logic
                timestamp: Date.now()
            };
        }

        handleIncomingMessage(data) {
            console.log(`PersonaSync AI: Incoming Discord message from ${data.sender}:`, data.text.substring(0, 50));

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'discord',
                    channel: this.currentChannel,
                    username: data.sender,
                    message: data.text,
                    timestamp: data.timestamp
                }
            });
        }

        handleChannelChange(element) {
            const channelName = element.textContent.trim();

            if (this.currentChannel !== channelName) {
                this.currentChannel = channelName;
                console.log(`PersonaSync AI: Switched to channel ${channelName}`);

                chrome.runtime.sendMessage({
                    type: 'CHANNEL_CHANGED',
                    data: {
                        platform: 'discord',
                        channel: channelName,
                        timestamp: Date.now()
                    }
                });
            }
        }

        /**
         * Insert text into Discord's message input
         * @param {string} text - Text to insert
         */
        insertText(text) {
            const textArea = document.querySelector(SELECTORS.textArea);
            if (textArea) {
                // Discord uses a contenteditable div
                textArea.textContent = text;

                // Trigger input event
                const event = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                });
                textArea.dispatchEvent(event);

                console.log('PersonaSync AI: Text inserted into Discord input');
                return true;
            }
            return false;
        }
    }

    // Initialize when platform is detected
    if (window.PersonaSyncDetector?.currentPlatform?.platform === 'discord') {
        window.PersonaSyncDiscord = new DiscordIntegration();
    }
})();
