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
                node.querySelector('[id^="message-content-"]') ||
                node.querySelector('[class*="markup_"]') ||
                node.querySelector('[class*="content_"]') ||
                node.querySelector('[data-slate-object="true"]');

            if (!content) {
                // console.log('PersonaSync AI: [Discord] Parser failed - no content', node);
                return null;
            }

            // v1.1: Clean text from system noise or media placeholders
            const cleanText = (raw) => {
                return raw
                    .replace(/\[\d{1,2}:\d{2}\s?(AM|PM)?\]/gi, '') // Remove timestamps
                    .replace(/\(edited\)$/gi, '') // Remove Discord's edited tag
                    .replace(/<.*omitted.*>/gi, '') // Remove placeholders if any
                    .replace(/https?:\/\/[^\s]+/gi, '[link]') // Mask links for cleaner context
                    .trim();
            };

            const text = cleanText(content.textContent || '');
            if (!text || text.length === 0) return null;

            // Discord doesn't easily mark outgoing messages in the DOM once they're stable
            const isSending = !!node.querySelector('[class*="isSending_"]') ||
                node.classList.contains('isSending') ||
                node.getAttribute('aria-disabled') === 'true';

            // Also assume outgoing if sender matches "Me" (if we could detect it, but usually relies on aria-label or specific classes)
            // For now rely on isSending or if we can find a specific outgoing class
            const isOutgoing = isSending;

            const senderNode = node.querySelector('[class*="username_"]') ||
                node.querySelector('[class*="headerText_"] span') ||
                node.querySelector('[data-username]') ||
                node.querySelector('.username');

            const sender = senderNode?.textContent || 'Unknown';

            const messageId = node.getAttribute?.('data-message-id');
            console.log(`PersonaSync AI: Discord Parser - Text: "${text.substring(0, 20)}", Sender: ${sender}, ID: ${messageId}`);

            return { text, sender, isOutgoing, messageId, timestamp: Date.now() };
        }
    };

    function getActiveChannel() {
        const channelHeader = document.querySelector('[class*="title_"]') ||
            document.querySelector('[class*="headerBar_"]') ||
            document.querySelector('section[aria-label="Channel header"]') ||
            document.querySelector('[data-testid="channel-header"]');

        if (channelHeader) {
            const nameEl = channelHeader.querySelector('h1') ||
                channelHeader.querySelector('[class*="name_"]') ||
                channelHeader.querySelector('[data-text-variant="heading-md/semibold"]'); // Current Discord
            return nameEl ? nameEl.textContent.trim() : null;
        }
        return null; // Fallback? Maybe return window.location.pathname.split('/').pop()?
    }

    const observer = new window.PersonaSyncMessageObserver({
        ...DISCORD_CONFIG,
        onMessage: async (data) => {
            const node = data.element;

            // 1. Bulk View Protection: Ensure node is in the chat list, not the member list or channel list
            const inChat = node.closest('[class*="chat_"]') ||
                node.closest('[class*="chatContent_"]') ||
                node.closest('main') ||
                node.closest('[role="main"]');

            if (!inChat) {
                // console.log('PersonaSync AI: [Discord] Filtered non-chat node', node); // Too noisy
                return;
            }

            const channel = getActiveChannel() || data.sender || 'Unknown';
            const fullData = { ...data, channel, conversationId: channel, contact: channel, incomingMessage: data.text };

            // 1. Persist (Awaited for integrity)
            await new Promise(resolve => {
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
                }, () => resolve());
            });

            chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'discord', contactName: channel } });

            // 2. Auto-reply on incoming
            if (!data.isOutgoing) {
                console.log(`PersonaSync AI: [Discord] Requesting suggestion for channel [${channel}]`);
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
                const inputSelectors = [
                    DISCORD_CONFIG.selectors.input,
                    '[role="textbox"]',
                    '[contenteditable="true"]',
                    '[class*="channelTextArea_"] textarea',
                    '[class*="slateTextArea_"]'
                ];
                let input = null;

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        // Filter out search bars here too
                        input = Array.from(found).find(el =>
                            !el.getAttribute('aria-label')?.toLowerCase().includes('search') &&
                            !el.closest('[class*="searchBar_"]')
                        );
                        if (input) break;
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
        if (message.type === 'GET_VISIBLE_CONTACTS' && window.location.hostname.includes('discord.com')) {
            const active = getActiveChannel();
            sendResponse({ success: true, contacts: active ? [active] : [], active });
            return true;
        }
    });

    // Detect active contact/channel
    function detectActiveContact() {
        // Discord channel/contact name is in the top header
        const contactName = getActiveChannel();

        if (contactName) {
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
        return null;
    }

    // Monitor for changes
    const contactObserver = new MutationObserver(() => {
        detectActiveContact();
    });

    function startContactMonitoring() {
        // Discord usually has a title/name in the header area that changes
        const titleArea = document.querySelector('[class*="title_"]') || document.body;
        if (titleArea) {
            contactObserver.observe(titleArea, { childList: true, subtree: true, characterData: true });
            detectActiveContact();
        } else {
            setTimeout(startContactMonitoring, 1000);
        }
    }

    if (window.location.hostname.includes('discord.com')) {
        console.log('PersonaSync AI: Initializing Discord platform');
        observer.startObserving();
        setTimeout(startContactMonitoring, 1000);

        // --- Attachment UI Integration ---
        const findAndAttach = () => {
            if (!window.PersonaSyncAttachmentUI) return;

            // Discord often wraps the chat area in a specific class
            const root = document.querySelector('[class*="chat_"]') ||
                document.querySelector('[class*="chatContent_"]') ||
                document.body;

            const inputSelectors = [
                DISCORD_CONFIG.selectors.input,
                '[role="textbox"]',
                '[contenteditable="true"]',
                '[class*="channelTextArea_"] textarea',
                '[class*="slateTextArea_"]'
            ];

            const el = window.PersonaSyncAttachmentUI.findComposeBox(inputSelectors, root);
            if (el) {
                // EXCLUSION: Do not attach to Search Bar
                const isSearch = el.getAttribute('aria-label')?.toLowerCase().includes('search') ||
                    el.closest('[class*="searchBar_"]') ||
                    el.closest('[class*="search_"]');

                if (isSearch) return;

                // Discord rounded bar is usually a few levels up
                const capsule = el.closest('[class*="scrollableContainer_"]') ||
                    el.closest('[class*="channelTextArea_"]') ||
                    el.parentElement;

                window.PersonaSyncAttachmentUI.attach(el, capsule);
            }
        };

        setInterval(findAndAttach, 2000);
        window.addEventListener('blur', () => findAndAttach()); // Refresh on focus back

        // Instant reaction on DOM changes (like channel switching)
        if (window.PersonaSyncObserver?.on) {
            window.PersonaSyncObserver.on('mutation', () => {
                findAndAttach();
                detectActiveContact(); // Also check contact
            });
        }
        // ------------------------------------

        // Make sender globally available
        window.PersonaSyncDiscordSender = DiscordSender;
    }
})();
