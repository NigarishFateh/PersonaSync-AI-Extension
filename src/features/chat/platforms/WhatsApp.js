/**
 * WhatsApp Platform Implementation
 */

(function () {
    'use strict';

    const WHATSAPP_CONFIG = {
        platform: 'whatsapp',
        selectors: {
            messageItem: '[data-testid="msg-container"]',
            input: '[data-testid="conversation-compose-box-input"]',
            sendBtn: '[data-testid="compose-btn-send"]'
        },
        parser: (node) => {
            // Try multiple common text node patterns
            const textNode = node.querySelector('.copyable-text span') ||
                node.querySelector('.selectable-text span') ||
                node.querySelector('[class*="selectable-text"]');

            const metaNode = node.querySelector('.copyable-text');
            if (!textNode) return null;

            const isOutgoing = node.classList.contains('message-out') ||
                node.closest('[class*="message-out"]');

            const text = textNode.textContent;

            // Extract sender from data-pre-plain-text if available, otherwise use direction
            let sender = 'Unknown';
            if (metaNode) {
                sender = metaNode.getAttribute('data-pre-plain-text')?.split(']')?.[1]?.trim()?.replace(':', '') || 'Unknown';
            } else if (isOutgoing) {
                sender = 'Me';
            }

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: (data) => {
            console.log('PersonaSync AI: WhatsApp message detected:', data);
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
        }
    });

    // Message sending functionality
    const WhatsAppSender = {
        async sendMessage(message) {
            try {
                // Find the input box
                const input = document.querySelector(WHATSAPP_CONFIG.selectors.input);

                if (!input) {
                    console.error('PersonaSync AI: WhatsApp input not found');
                    return false;
                }

                // Focus and type the message using simulator
                if (window.PersonaSyncDOMSimulator) {
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);

                    // Small delay to let WhatsApp update its send button state
                    await new Promise(r => setTimeout(r, 500));

                    // Click send button
                    const sendBtn = document.querySelector(WHATSAPP_CONFIG.selectors.sendBtn);
                    if (sendBtn) {
                        sendBtn.click();
                        console.log('PersonaSync AI: WhatsApp message sent');
                        return true;
                    } else {
                        // Try pressing Enter as fallback
                        window.PersonaSyncDOMSimulator.simulateEnter(input);
                        console.log('PersonaSync AI: WhatsApp message sent via Enter');
                        return true;
                    }
                }
                return false;
            } catch (error) {
                console.error('PersonaSync AI: Error sending WhatsApp message:', error);
                return false;
            }
        }
    };

    // Listen for send message requests
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'whatsapp') {
            WhatsAppSender.sendMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true;
        }
    });

    // Detect active contact
    function detectActiveContact() {
        const header = document.querySelector('header');
        if (!header) return null;

        // WhatsApp Web chat header name selector
        const nameEl = header.querySelector('[title]');
        if (nameEl) {
            const contactName = nameEl.getAttribute('title');
            if (contactName !== window.PERSONASYNC_CURRENT_CONTACT) {
                window.PERSONASYNC_CURRENT_CONTACT = contactName;
                console.log(`PersonaSync AI: Active WhatsApp contact changed to [${contactName}]`);
                chrome.runtime.sendMessage({
                    type: 'CONTACT_DETECTED',
                    data: { platform: 'whatsapp', contactName }
                });
            }
            return contactName;
        }
        return null;
    }

    // Monitor for tab changes/navigation within WhatsApp
    const contactObserver = new MutationObserver(() => {
        detectActiveContact();
    });

    if (window.location.hostname.includes('whatsapp.com')) {
        console.log('PersonaSync AI: Initializing WhatsApp platform');
        observer.startObserving();

        // Start monitoring contact changes
        const headerContainer = document.querySelector('#main') || document.body;
        contactObserver.observe(headerContainer, { childList: true, subtree: true });
        detectActiveContact();
    }
})();
