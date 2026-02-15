/**
 * Discord Platform Adapter
 */
(function () {
    'use strict';

    class DiscordAdapter extends window.PersonaSyncPlatformAdapter {
        constructor() {
            super('discord', 'Discord', '#5865F2', '🎮');
            this.config = {
                selectors: {
                    messageItem: '[data-message-id]',
                    input: '[data-slate-editor="true"]',
                    sendBtn: '[data-testid="send-button"]'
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
            const content = node.querySelector('[class*="messageContent_"]') ||
                node.querySelector('[id^="message-content-"]') ||
                node.querySelector('[class*="markup_"]') ||
                node.querySelector('[class*="content_"]') ||
                node.querySelector('[data-slate-object="true"]');

            if (!content) return null;

            const cleanText = (raw) => {
                return raw
                    .replace(/\[\d{1,2}:\d{2}\s?(AM|PM)?\]/gi, '')
                    .replace(/\(edited\)$/gi, '')
                    .replace(/<.*omitted.*>/gi, '')
                    .replace(/https?:\/\/[^\s]+/gi, '[link]')
                    .trim();
            };

            const text = cleanText(content.textContent || '');
            if (!text || text.length === 0) return null;

            const isSending = !!node.querySelector('[class*="isSending_"]') ||
                node.classList.contains('isSending') ||
                node.getAttribute('aria-disabled') === 'true';

            const senderNode = node.querySelector('[class*="username_"]') ||
                node.querySelector('[class*="headerText_"] span') ||
                node.querySelector('[data-username]') ||
                node.querySelector('.username');

            const sender = senderNode?.textContent || 'Unknown';
            let messageId = node.getAttribute?.('data-message-id') ||
                node.getAttribute?.('id')?.replace('chat-messages-', '') ||
                node.closest('[id^="chat-messages-"]')?.getAttribute('id')?.replace('chat-messages-', '');

            // Discord doesn't explicitly mark outgoing except via isSending or if sender is "Me" checks which are hard
            // But isSending works for transient. For persistent, we rely on sender name matching user?
            // The original code used isSending as proxy for isOutgoing.

            return { text, sender, isOutgoing: isSending, messageId, timestamp: Date.now(), element: node };
        }

        getActiveContact() {
            const channelHeader = document.querySelector('[class*="title_"]') ||
                document.querySelector('[class*="headerBar_"]') ||
                document.querySelector('section[aria-label="Channel header"]') ||
                document.querySelector('[data-testid="channel-header"]');

            if (channelHeader) {
                const nameEl = channelHeader.querySelector('h1') ||
                    channelHeader.querySelector('[class*="name_"]') ||
                    channelHeader.querySelector('[data-text-variant="heading-md/semibold"]');
                return nameEl ? nameEl.textContent.trim() : null;
            }
            return null;
        }

        async sendMessage(message) {
            // Logic from DiscordSender
            const root = document.body;
            let input = await this.getComposeBox(root);

            if (!input) {
                // Specialized search for Discord
                const inputSelectors = [
                    this.config.selectors.input,
                    '[role="textbox"]',
                    '[contenteditable="true"]',
                    '[class*="channelTextArea_"] textarea',
                    '[class*="slateTextArea_"]'
                ];
                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = Array.from(found).find(el =>
                            !el.getAttribute('aria-label')?.toLowerCase().includes('search') &&
                            !el.closest('[class*="searchBar_"]')
                        );
                        if (input) break;
                    }
                }
            }

            if (!input) {
                console.error('PersonaSync AI: [DiscordAdapter] Input not found');
                return false;
            }

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);
                await new Promise(r => setTimeout(r, 500));
                window.PersonaSyncDOMSimulator.simulateEnter(input);
                return true;
            }
            return false;
        }

        async insertMessage(message) {
            const input = await this.getComposeBox();
            if (!input) return false;

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);
            }
            return true;
        }
    }

    window.PersonaSyncDiscordAdapter = DiscordAdapter;

    // Register factory
    if (window.PersonaSyncPlatformAdapterRegistry?.register) {
        window.PersonaSyncPlatformAdapterRegistry.register((ctx) => {
            if (ctx?.location?.hostname?.includes('discord.com') && window.PersonaSyncDiscordAdapter) {
                return new window.PersonaSyncDiscordAdapter();
            }
            return null;
        });
    }
})();
