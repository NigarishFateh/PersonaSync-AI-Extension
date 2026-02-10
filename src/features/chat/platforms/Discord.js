/**
 * Discord Platform Implementation
 */

(function () {
    'use strict';

    const DISCORD_CONFIG = {
        platform: 'discord',
        selectors: {
            messageItem: '[data-message-id]',
            input: '[data-slate-editor="true"]',
            sendBtn: '[data-testid="send-button"]'
        },
        parser: (node) => {
            const content = node.querySelector('[class*="messageContent_"]') ||
                node.querySelector('[class*="content_"]') ||
                node.querySelector('[data-slate-object="true"]');

            if (!content) return null;

            // Discord doesn't easily mark outgoing messages in the DOM once they're stable
            // We'll consider them incoming by default unless we see sending indicators
            const isSending = !!node.querySelector('[class*="isSending_"]') ||
                node.classList.contains('isSending') ||
                node.getAttribute('aria-disabled') === 'true';

            // If it's being sent or edited by current user local session, it might have these
            const isOutgoing = isSending;

            const text = content.textContent?.trim();
            const senderNode = node.querySelector('[class*="username_"]') ||
                node.querySelector('[data-username]') ||
                node.querySelector('[class*="headerText_"]');

            const sender = senderNode?.textContent || 'Unknown';

            if (!text || text.length === 0) return null;

            console.log(`PersonaSync AI: Discord Parser - Text: "${text.substring(0, 20)}", Sender: ${sender}, isOutgoing: ${isOutgoing}`);

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    function getActiveChannel() {
        const channelHeader = document.querySelector('[class*="title_"]') || document.querySelector('[class*="headerBar_"]');
        if (channelHeader) {
            const nameEl = channelHeader.querySelector('h1') || channelHeader.querySelector('[class*="name_"]');
            return nameEl ? nameEl.textContent.trim() : null;
        }
        return null;
    }

    const observer = new window.PersonaSyncMessageObserver({
        ...DISCORD_CONFIG,
        onMessage: (data) => {
            const channel = getActiveChannel() || data.sender || 'Unknown';
            const fullData = { ...data, channel, conversationId: channel, contact: channel, incomingMessage: data.text };

            // 1. Persist for training
            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'discord',
                    channel,
                    message: data.text,
                    sender: data.sender,
                    direction: data.isOutgoing ? 'outgoing' : 'incoming',
                    isOutgoing: data.isOutgoing,
                    timestamp: data.timestamp
                }
            });

            chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'discord', contactName: channel } });

            // 2. Auto-reply on incoming
            if (!data.isOutgoing) {
                window.PersonaSyncSuggestionManager?.requestSuggestion(fullData);
            }
        }
    });

    // Message sending functionality
    const DiscordSender = {
        async sendMessage(message) {
            try {
                // Find the input box - Discord uses a complex Slate editor
                const root = document.body;
                const inputSelectors = [DISCORD_CONFIG.selectors.input, '[role="textbox"]', '[contenteditable="true"]'];
                let input = null;

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = found[0];
                        break;
                    }
                }

                if (!input) {
                    console.error('PersonaSync AI: Discord input not found');
                    return false;
                }

                // Focus and type the message using simulator
                if (window.PersonaSyncDOMSimulator) {
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);

                    // Small delay to let Discord update its state
                    await new Promise(r => setTimeout(r, 500));

                    // Press Enter to send (Discord usually doesn't need a send button click)
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                    console.log('PersonaSync AI: Discord message sent via simulated Enter');
                    return true;
                }
                return false;
            } catch (error) {
                console.error('PersonaSync AI: Error sending Discord message:', error);
                return false;
            }
        }
    };

    // Listen for send message requests
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'discord') {
            DiscordSender.sendMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true;
        }
    });

    // Detect active contact/channel
    function detectActiveContact() {
        // Discord channel/contact name is in the top header
        const channelHeader = document.querySelector('[class*="title_"]') ||
            document.querySelector('[class*="headerBar_"]');

        if (channelHeader) {
            const nameEl = channelHeader.querySelector('h1') ||
                channelHeader.querySelector('[class*="name_"]');

            if (nameEl) {
                const contactName = nameEl.textContent.trim();
                if (contactName !== window.PERSONASYNC_CURRENT_CONTACT) {
                    window.PERSONASYNC_CURRENT_CONTACT = contactName;
                    console.log(`PersonaSync AI: Active Discord context changed to [${contactName}]`);
                    chrome.runtime.sendMessage({
                        type: 'CONTACT_DETECTED',
                        data: { platform: 'discord', contactName }
                    });
                }
                return contactName;
            }
        }
        return null;
    }

    // Monitor for changes
    const contactObserver = new MutationObserver(() => {
        detectActiveContact();
    });

    function startContactMonitoring() {
        const mainContent = document.querySelector('[class*="chat_"]') || document.body;
        if (mainContent && mainContent instanceof Node) {
            contactObserver.observe(mainContent, { childList: true, subtree: true });
            detectActiveContact();
        } else if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startContactMonitoring);
        } else {
            setTimeout(startContactMonitoring, 500);
        }
    }

    if (window.location.hostname.includes('discord.com')) {
        console.log('PersonaSync AI: Initializing Discord platform');
        observer.startObserving();
        startContactMonitoring();

        // Make sender globally available
        window.PersonaSyncDiscordSender = DiscordSender;
    }
})();
