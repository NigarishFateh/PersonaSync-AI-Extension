/**
 * Google Chat Platform Implementation
 */

(function () {
    'use strict';

    const GCHAT_CONFIG = {
        platform: 'google_chat',
        selectors: {
            messageItem: '[role="listitem"]',
            input: '[role="textbox"]'
        },
        parser: (node) => {
            const content = node.querySelector('[data-message-id]') || node.querySelector('[role="presentation"]');
            if (!content) return null;

            const isOutgoing = !!node.querySelector('[aria-label*="Sent by me"]') ||
                !!node.querySelector('.RW7pB'); // Common Google Chat class for self
            const text = content.textContent?.trim();

            if (!text) return null;

            // Extract sender name from aria-label of the container if possible
            const container = node.closest('[role="listitem"]');
            const ariaLabel = container?.getAttribute('aria-label') || '';
            const sender = isOutgoing ? 'Me' : (ariaLabel.split(',')[0] || 'Them');
            const messageId = content.getAttribute?.('data-message-id');

            return { text, sender, isOutgoing, messageId, timestamp: Date.now() };
        }
    };

    const getActiveContact = () => {
        // Google Chat often has the name in the header area or aria-label of main
        const header = document.querySelector('div[role="main"] header') ||
            document.querySelector('div[jsname="j90A0b"] header');

        if (header) {
            const titleEl = header.querySelector('h1') || header.querySelector('[role="heading"]');
            if (titleEl) return titleEl.textContent.trim();
        }

        // Fallback: look for [role="main"] aria-label
        const main = document.querySelector('[role="main"]');
        if (main && main.getAttribute('aria-label')) {
            return main.getAttribute('aria-label').replace('Chat with ', '').trim();
        }

        return null;
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...GCHAT_CONFIG,
        onMessage: async (data) => {
            const node = data.element;

            // 1. Bulk View Protection: Ensure node is in the main chat area
            if (node && !node.closest('[role="main"]') && !node.closest('div[jsname="j90A0b"]')) {
                return;
            }

            const activeContact = getActiveContact() || data.sender || 'Unknown';

            console.log(`PersonaSync AI: [GoogleChat] Message detected: "${data.text.substring(0, 30)}"`);

            // 2. Persist message (Awaited for thread integrity)
            await new Promise(resolve => {
                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'google_chat',
                        contact: activeContact,
                        chat: activeContact,
                        message: data.text,
                        sender: data.sender,
                        direction: data.isOutgoing ? 'outgoing' : 'incoming',
                        isOutgoing: data.isOutgoing,
                        timestamp: data.timestamp
                    }
                }, () => resolve());
            });

            chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'google_chat', contactName: activeContact } });

            const fullData = { ...data, contact: activeContact, conversationId: activeContact, incomingMessage: data.text };
            window.PersonaSyncSuggestionManager?.requestSuggestion(fullData);
        }
    });

    // Message sending functionality
    const GoogleChatSender = {
        async sendMessage(message) {
            try {
                const root = document.body;
                const inputSelectors = [GCHAT_CONFIG.selectors.input, '[role="textbox"]', '[contenteditable="true"]'];
                let input = null;

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = found[0];
                        break;
                    }
                }

                if (!input) {
                    console.error('PersonaSync AI: Google Chat input not found');
                    return false;
                }

                // Focus and type the message using simulator
                if (window.PersonaSyncDOMSimulator) {
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });

                    // Small delay
                    await new Promise(r => setTimeout(r, 800));

                    // Press Enter to send
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                    console.log('PersonaSync AI: Google Chat message sent via Enter');
                    return true;
                }
                return false;
            } catch (error) {
                console.error('PersonaSync AI: Error sending Google Chat message:', error);
                return false;
            }
        }
    };

    // Listen for send message requests
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'google_chat') {
            GoogleChatSender.sendMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true;
        }
        if (message.type === 'GET_VISIBLE_CONTACTS' && window.location.hostname.includes('google.com')) {
            const active = getActiveContact();
            sendResponse({ success: true, contacts: active ? [active] : [], active });
            return true;
        }
    });

    if (window.location.hostname.includes('google.com') && (window.location.pathname.includes('chat') || window.location.hash.includes('chat'))) {
        console.log('PersonaSync AI: Initializing Google Chat platform');
        observer.startObserving();

        // --- Attachment UI Integration ---
        const findAndAttach = () => {
            if (!window.PersonaSyncAttachmentUI) return;
            const root = document.querySelector('[role="main"]') || document.body;
            const inputSelectors = [GCHAT_CONFIG.selectors.input, '[role="textbox"]', '[contenteditable="true"]'];

            const el = window.PersonaSyncAttachmentUI.findComposeBox(inputSelectors, root);
            if (el) {
                // Google Chat rounded bar is usually the parent or grandparent with specific role
                const capsule = el.closest('[role="complementary"]') ||
                    el.closest('[jsname="j90A0b"]') ||
                    el.parentElement;

                window.PersonaSyncAttachmentUI.attach(el, capsule);
            }
        };

        setInterval(findAndAttach, 2000);

        // Initial detection
        setTimeout(() => {
            const active = getActiveContact();
            if (active) {
                chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'google_chat', contactName: active } });
            }
        }, 1500);
        // ------------------------------------
    }
})();
