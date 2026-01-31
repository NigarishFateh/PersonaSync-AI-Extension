// Discord Content Script
// Handles Discord-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: Discord content script loaded');

    // Discord-specific selectors
    const SELECTORS = {
        messageList: '[class*="messagesWrapper"]',
        messageItem: '[class*="message-"]',
        messageContent: '[class*="messageContent"]',
        textArea: '[class*="textArea"]',
        channelName: '[class*="title-"][class*="channel"]',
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

                // Monitor new messages
                this.observeMessages();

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

        observeMessages() {
            // Watch for new messages
            this.messageObserverId = window.PersonaSyncObserver.observeAdditions(
                SELECTORS.messageItem,
                (messageElement) => {
                    this.handleNewMessage(messageElement);
                }
            );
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

        handleNewMessage(messageElement) {
            const messageContent = this.extractMessageContent(messageElement);
            const username = this.extractUsername(messageElement);

            if (messageContent && username) {
                console.log(`PersonaSync AI: New Discord message from ${username}:`, messageContent.substring(0, 50));

                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'discord',
                        channel: this.currentChannel,
                        username: username,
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

        extractUsername(messageElement) {
            const usernameElement = messageElement.querySelector(SELECTORS.username);
            return usernameElement ? usernameElement.textContent.trim() : null;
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
