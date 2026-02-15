/**
 * Google Chat Adapter
 */
(function () {
    'use strict';

    class GoogleChatAdapter extends window.PersonaSyncPlatformAdapter {
        constructor() {
            super('google_chat', 'Google Chat', '#009688', '🗨️');
            this.config = {
                selectors: {
                    messageItem: '[role="listitem"]',
                    input: '[role="textbox"]'
                },
                pollInterval: 1000
            };
        }

        getSelectors() {
            return this.config.selectors;
        }

        getPollInterval() {
            return this.config.pollInterval;
        }

        parseMessage(node) {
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

            return { text, sender, isOutgoing, messageId, timestamp: Date.now(), element: node };
        }

        getActiveContact() {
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
        }

        async sendMessage(message, options = {}) {
            const root = document.body;
            let input = await this.getComposeBox(root);

            if (!input) {
                // Fallback
                const inputSelectors = [this.config.selectors.input, '[role="textbox"]', '[contenteditable="true"]'];
                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = found[0];
                        break;
                    }
                }
            }

            if (!input) {
                console.error('PersonaSync AI: Google Chat input not found');
                return false;
            }

            input.focus();

            // Focus and type the message using simulator
            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);

                // Small delay
                await new Promise(r => setTimeout(r, 800));

                // Press Enter to send
                window.PersonaSyncDOMSimulator.simulateEnter(input);
                return true;
            }
            return false;
        }

        async insertMessage(message, options = {}) {
            const input = await this.getComposeBox();
            if (!input) return false;

            input.focus();
            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
            }
            return true;
        }
    }

    window.PersonaSyncGoogleChatAdapter = GoogleChatAdapter;

    // Register factory
    if (window.PersonaSyncPlatformAdapterRegistry?.register) {
        window.PersonaSyncPlatformAdapterRegistry.register((ctx) => {
            if (ctx?.location?.hostname?.includes('chat.google.com') && window.PersonaSyncGoogleChatAdapter) {
                return new window.PersonaSyncGoogleChatAdapter();
            }
            return null;
        });
    }
})();
