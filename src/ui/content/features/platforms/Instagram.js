/**
 * Instagram Platform Implementation
 */

(function () {
    'use strict';

    const INSTAGRAM_CONFIG = {
        platform: 'instagram',
        selectors: {
            messageItem: '[role="row"]',
            input: '[placeholder="Message..."]'
        },
        parser: (node) => {
            // Instagram messages are often in spans with dir="auto" or inside specific divs
            const textNode = node.querySelector('span[dir="auto"]') ||
                node.querySelector('div[dir="auto"]') ||
                node.querySelector('div[role="none"] > span');

            if (!textNode) return null;

            // Simple heuristic for outgoing: if message is on right side
            const isOutgoing = node.style.justifyContent === 'flex-end' ||
                node.classList.contains('x17qpheo') || // Common Instagram class for self
                node.closest('[style*="flex-end"]');

            const text = textNode.textContent?.trim();
            if (!text) return null;

            return { text, sender: isOutgoing ? 'Me' : 'Them', isOutgoing, timestamp: Date.now() };
        }
    };

    const getActiveContact = () => {
        const header = document.querySelector('header');
        if (!header) return null;
        // Instagram direct header usually has the name in a span or div
        const nameNode = header.querySelector('span[style*="font-weight: 600"]') ||
            header.querySelector('div[role="button"] span');
        return nameNode ? nameNode.textContent.trim() : null;
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...INSTAGRAM_CONFIG,
        onMessage: async (data) => {
            const node = data.element;

            // 1. Bulk View Protection
            if (node && !node.closest('div[role="main"]')) {
                return;
            }

            const activeContact = getActiveContact() || 'Them';

            console.log(`PersonaSync AI: [Instagram] Message detected from ${activeContact}: "${data.text.substring(0, 30)}"`);

            // 2. Persist message (Awaited for thread integrity)
            await new Promise(resolve => {
                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'instagram',
                        contact: activeContact,
                        message: data.text,
                        sender: data.sender,
                        direction: data.isOutgoing ? 'outgoing' : 'incoming',
                        isOutgoing: data.isOutgoing,
                        timestamp: data.timestamp
                    }
                }, () => resolve());
            });

            const fullData = { ...data, contact: activeContact, conversationId: activeContact, incomingMessage: data.text };
            window.PersonaSyncSuggestionManager?.requestSuggestion(fullData);
        }
    });

    // Message sending functionality
    const InstagramSender = {
        async sendMessage(message) {
            try {
                const root = document.body;
                const inputSelectors = [INSTAGRAM_CONFIG.selectors.input, '[role="textbox"][contenteditable="true"]', '[contenteditable="true"]'];
                let input = null;

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = found[0];
                        break;
                    }
                }

                if (!input) {
                    console.error('PersonaSync AI: Instagram input not found');
                    return false;
                }

                // Focus and type the message using simulator
                if (window.PersonaSyncDOMSimulator) {
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });

                    // Small delay to let Instagram update its send button state
                    await new Promise(r => setTimeout(r, 800));

                    // Click send button
                    const sendBtn = Array.from(document.querySelectorAll('div[role="button"]'))
                        .find(el => el.textContent === 'Send') ||
                        document.querySelector('button[type="button"] span')?.closest('button');

                    if (sendBtn) {
                        sendBtn.click();
                        console.log('PersonaSync AI: Instagram message sent');
                        return true;
                    } else {
                        // Try pressing Enter as fallback
                        window.PersonaSyncDOMSimulator.simulateEnter(input);
                        console.log('PersonaSync AI: Instagram message sent via Enter');
                        return true;
                    }
                }
                return false;
            } catch (error) {
                console.error('PersonaSync AI: Error sending Instagram message:', error);
                return false;
            }
        }
    };

    // Listen for send message requests
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'instagram') {
            InstagramSender.sendMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true;
        }
        if (message.type === 'GET_VISIBLE_CONTACTS' && window.location.hostname.includes('instagram.com')) {
            const active = getActiveContact();
            sendResponse({ success: true, contacts: active ? [active] : [], active });
            return true;
        }
    });

    if (window.location.hostname.includes('instagram.com') && window.location.pathname.includes('/direct/')) {
        console.log('PersonaSync AI: Initializing Instagram platform');
        observer.startObserving();

        // --- Attachment UI Integration ---
        const findAndAttach = () => {
            if (!window.PersonaSyncAttachmentUI) return;
            const root = document.querySelector('div[role="main"]') || document.body;
            const inputSelectors = [
                INSTAGRAM_CONFIG.selectors.input,
                '[role="textbox"][contenteditable="true"]',
                '[contenteditable="true"]',
                'div[aria-label="Message..."]',
                'textarea[placeholder="Message..."]'
            ];

            const el = window.PersonaSyncAttachmentUI.findComposeBox(inputSelectors, root);
            if (el) {
                // Instagram rounded bar is usually the parent with specific border-radius
                const capsule = el.closest('div[style*="border-radius"]') ||
                    el.closest('[role="textbox"]')?.parentElement ||
                    el.parentElement;

                window.PersonaSyncAttachmentUI.attach(el, capsule);
            }
        };

        setInterval(findAndAttach, 2000);

        // Initial detection
        setTimeout(() => {
            const active = getActiveContact();
            if (active) {
                chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'instagram', contactName: active } });
            }
        }, 1500);
        // ------------------------------------
    }
})();
