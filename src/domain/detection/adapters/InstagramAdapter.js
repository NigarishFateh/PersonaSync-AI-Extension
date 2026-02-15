/**
 * Instagram Adapter
 */
(function () {
    'use strict';

    class InstagramAdapter extends window.PersonaSyncPlatformAdapter {
        constructor() {
            super('instagram', 'Instagram', '#E1306C', '📸');
            this.config = {
                selectors: {
                    messageItem: '[role="row"]',
                    input: '[placeholder="Message..."]'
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

            // Try to find timestamp for ID stability
            let timestamp = Date.now();
            const timeNode = node.closest('[role="row"]').querySelector('span[class*="x1rg5ohu"]') || // specific class
                Array.from(node.querySelectorAll('span')).find(s => /^\d{1,2}:\d{2}\s?(AM|PM)?$/i.test(s.textContent));

            if (timeNode) {
                timestamp = timeNode.textContent; // Use string for ID generation
            }

            // Synthetic ID: Content + Sender + Time (if found)
            // This prevents re-renders of old messages from being treated as new if we can find the time
            const syntheticId = `ig_${isOutgoing ? 'me' : 'them'}_${text.substring(0, 20)}_${timestamp}`;

            return { text, sender: isOutgoing ? 'Me' : 'Them', isOutgoing, messageId: syntheticId, timestamp: Date.now(), element: node };
        }

        getActiveContact() {
            const header = document.querySelector('header');
            if (!header) return null;
            // Instagram direct header usually has the name in a span or div
            const nameNode = header.querySelector('span[style*="font-weight: 600"]') ||
                header.querySelector('div[role="button"] span');
            return nameNode ? nameNode.textContent.trim() : null;
        }

        async sendMessage(message, options = {}) {
            const root = document.body;
            let input = await this.getComposeBox(root);

            if (!input) {
                const inputSelectors = [this.config.selectors.input, '[role="textbox"][contenteditable="true"]', '[contenteditable="true"]'];
                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = found[0];
                        break;
                    }
                }
            }

            if (!input) {
                console.error('PersonaSync AI: Instagram input not found');
                return false;
            }

            input.focus();

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);

                // Small delay to let Instagram update its send button state
                await new Promise(r => setTimeout(r, 800));

                // Click send button
                const sendBtn = Array.from(document.querySelectorAll('div[role="button"]'))
                    .find(el => el.textContent === 'Send') ||
                    document.querySelector('button[type="button"] span')?.closest('button');

                if (sendBtn) {
                    sendBtn.click();
                } else {
                    // Try pressing Enter as fallback
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                }
                return true;
            }
            return false;
        }

        async insertMessage(message, options = {}) {
            const input = await this.getComposeBox();
            if (!input) return false;

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
            }
            return true;
        }
    }

    window.PersonaSyncInstagramAdapter = InstagramAdapter;

    // Register factory
    if (window.PersonaSyncPlatformAdapterRegistry?.register) {
        window.PersonaSyncPlatformAdapterRegistry.register((ctx) => {
            if (ctx?.location?.hostname?.includes('instagram.com') && window.PersonaSyncInstagramAdapter) {
                return new window.PersonaSyncInstagramAdapter();
            }
            return null;
        });
    }
})();
