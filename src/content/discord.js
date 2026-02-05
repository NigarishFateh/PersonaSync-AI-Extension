// Discord Content Script
// Handles Discord-specific DOM interactions and message monitoring

(function () {
    'use strict';

    console.log('PersonaSync AI: Discord content script loaded');
    console.log("PersonaSync loaded");

    // Discord-specific selectors
    const SELECTORS = {
        messageList: [
            '[role="log"]',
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

                console.log('PersonaSync AI: Discord integration ready');
            } catch (error) {
                console.error('PersonaSync AI: Failed to initialize Discord integration', error);
            }
        }

        async handleSendMessage(data) {
            const { message, conversationId } = data;

            const inputElement = document.querySelector(SELECTORS.textArea);
            if (!inputElement) throw new Error('Discord message input not found');

            const profileKey = `profile_discord_${conversationId}`;
            const profile = await new Promise(resolve => {
                chrome.storage.local.get([profileKey], res => resolve(res[profileKey]));
            });

            const typingOptions = window.PersonaSyncTypingSimulator
                ? window.PersonaSyncTypingSimulator.getSimulationOptionsFromProfile(profile)
                : {};

            await window.PersonaSyncDOMSimulator.typeHumanLike(inputElement, message, typingOptions);
            return this.sendMessage();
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
            // 1. Filter System Messages
            // Discord system messages (joins, boosts, etc.) often have specific classes
            const isSystem = messageElement.classList.contains('systemMessage-') ||
                messageElement.querySelector('[class*="isSystemMessage"]') !== null ||
                messageElement.getAttribute('aria-roledescription') === 'System Message';

            if (isSystem) return null;

            // 2. Extract Message Content
            const contentElement = messageElement.querySelector(SELECTORS.messageContent);
            if (!contentElement) return null;

            // Use innerText to handle nested elements and line breaks correctly
            const text = contentElement.innerText.trim();
            if (!text) return null;

            // 3. Extract Username (Handle Continuations)
            // Discord groups consecutive messages from the same user.
            // Only the first message in the group usually has the username.
            let sender = 'Unknown';
            let usernameElement = messageElement.querySelector(SELECTORS.username);

            if (!usernameElement) {
                // If not found, look at previous siblings to find the start of the message group
                let prev = messageElement.previousElementSibling;
                while (prev && !usernameElement) {
                    usernameElement = prev.querySelector(SELECTORS.username);
                    if (!usernameElement && !prev.classList.contains('message-')) break; // Stop if we hit a non-message
                    prev = prev.previousElementSibling;
                }
            }

            if (usernameElement) {
                sender = usernameElement.textContent.trim();
            }

            // 4. Detect if Outgoing
            // Heuristic: Messages that are "isLocalBot" are local echoes.
            // Also check for "You" in aria-label as suggested for better detection.
            const isLocal = messageElement.querySelector('[class*="localBot-"]') !== null ||
                messageElement.classList.contains('isSending-') ||
                messageElement.querySelector('[aria-label*="You"]') !== null;

            // 5. Extract Timestamp
            let timestamp = Date.now();
            const timeTag = messageElement.querySelector('time');
            if (timeTag && timeTag.hasAttribute('datetime')) {
                const dateStr = timeTag.getAttribute('datetime');
                const date = new Date(dateStr);
                if (!isNaN(date.getTime())) {
                    timestamp = date.getTime();
                }
            }

            return {
                text,
                sender,
                isOutgoing: isLocal,
                timestamp
            };
        }

        handleIncomingMessage(data) {
            console.log("New Discord message detected:", data.text);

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

            // Trigger reply suggestion if suggestion manager is available
            if (window.PersonaSyncReplySuggestionManager) {
                const suggestionManager = new window.PersonaSyncReplySuggestionManager();
                suggestionManager.requestSuggestion({
                    platform: 'discord',
                    conversationId: this.currentChannel,
                    incomingMessage: data.text,
                    sender: data.sender
                });
            }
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
            if (textArea && window.PersonaSyncDOMSimulator) {
                return window.PersonaSyncDOMSimulator.insertText(textArea, text);
            }
            return false;
        }

        /**
         * Triggers the send action (Discord primarily uses Enter)
         */
        sendMessage() {
            const textArea = document.querySelector(SELECTORS.textArea);
            if (textArea && window.PersonaSyncDOMSimulator) {
                console.log('PersonaSync AI: Simulating Enter key for Discord');
                window.PersonaSyncDOMSimulator.simulateEnter(textArea);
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
