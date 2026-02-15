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

            return { text, sender: isOutgoing ? 'Me' : 'Them', isOutgoing, timestamp: Date.now() };
        }

        getActiveContact() {
            const header = document.querySelector('header');
            if (!header) return null;
            // Instagram direct header usually has the name in a span or div
            const nameNode = header.querySelector('span[style*="font-weight: 600"]') ||
                header.querySelector('div[role="button"] span');
            return nameNode ? nameNode.textContent.trim() : null;
        }

        async sendMessage(message) {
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
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });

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

        async insertMessage(message) {
            const input = await this.getComposeBox();
            if (!input) return false;

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });
            }
            return true;
        }
    }

    window.PersonaSyncInstagramAdapter = InstagramAdapter;
})();
