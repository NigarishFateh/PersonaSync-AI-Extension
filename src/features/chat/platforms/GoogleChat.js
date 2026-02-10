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

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...GCHAT_CONFIG,
        onMessage: (data) => {
            console.log('PersonaSync AI: Google Chat message detected:', data);
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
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
    });

    if (window.location.hostname.includes('google.com') && (window.location.pathname.includes('chat') || window.location.hash.includes('chat'))) {
        console.log('PersonaSync AI: Initializing Google Chat platform');
        observer.startObserving();
    }
})();
