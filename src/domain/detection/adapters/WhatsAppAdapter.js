/**
 * WhatsApp Platform Adapter
 * Converted from platforms/WhatsApp.js to PlatformAdapter
 */
(function () {
    'use strict';

    class WhatsAppAdapter extends window.PersonaSyncPlatformAdapter {
        constructor() {
            super('whatsapp', 'WhatsApp Web', '#25D366', '💬');
            this.config = {
                selectors: {
                    messageItem: [
                        '[data-pre-plain-text]',
                        '[data-testid="msg-container"]',
                        '[data-testid="msg-cell"]',
                        '.copyable-text',
                        '.message-in',
                        '.message-out',
                        'div[role="row"][data-id]',
                        'div[data-testid^="msg-"]'
                    ].join(', '),
                    input: [
                        'footer [data-testid="conversation-compose-box-input"]',
                        '#main [contenteditable="true"][role="textbox"]',
                        'footer div[contenteditable="true"]',
                        '#main div[data-lexical-editor="true"]',
                        '[data-testid="conversation-compose-box-input"]'
                    ].join(', '),
                    sendBtn: '[data-testid="compose-btn-send"], button[aria-label*="Send"], span[data-icon="send"], button span[data-icon="send"]'
                },
                pollInterval: 1000
            };
            this.lastKnownContact = null;
            this.isChatLoading = false;
        }

        getSelectors() {
            return this.config.selectors;
        }

        isAppPage() {
            return !!document.getElementById('app') || !!document.getElementById('main');
        }

        getPollInterval() {
            return this.config.pollInterval;
        }

        parseMessage(node) {
            if (!node || !node.isConnected || !node.querySelector) return null;
            // Skip elements that are likely not messages
            if (node.closest?.('footer')) return null;

            // Strategy copied from original WhatsApp.js
            const textNode = node.querySelector('span[data-lexical-text="true"]') ||
                node.querySelector('.selectable-text span') ||
                node.querySelector('.copyable-text span') ||
                node.querySelector('span[dir="ltr"]') ||
                node.querySelector('span[dir="auto"]') ||
                node.querySelector('span');

            let text = (textNode?.textContent || '').trim();

            // Strip trailing timestamps
            text = text.replace(/\s+\d{1,2}:\d{2}\s?(AM|PM)?$/i, '');
            text = text.replace(/\s+\d{1,2}:\d{2}$/, '');

            const cleanText = (raw) => {
                return raw
                    .replace(/<Media omitted>/gi, '')
                    .replace(/<image omitted>/gi, '')
                    .replace(/<video omitted>/gi, '')
                    .replace(/<audio omitted>/gi, '')
                    .replace(/<sticker omitted>/gi, '')
                    .trim();
            };

            const processedText = cleanText(text);

            if (!processedText) {
                const img = node.querySelector('img[alt]');
                if (img) text = img.alt;
                else return null;
            } else {
                text = processedText;
            }

            const systemPatterns = [
                /^\d{1,2}:\d{2}\s?(AM|PM)?$/i,
                /^<.*omitted.*>$/i,
                /^Live location shared$/i,
                /^Poll:$/i,
                /^This message was deleted$/i,
                /^Messages and calls are end-to-end encrypted$/i,
                /^You created group$/i,
                /^changed this group$/i,
                /^left$/i,
                /^was added$/i,
                /^removed$/i,
                /^Missed$/i,
                /^security code changed$/i,
                /^You're now an admin$/i,
                /^changed group$/i
            ];

            if (systemPatterns.some(pattern => pattern.test(text))) return null;

            const isOutgoing = node.classList?.contains?.('message-out') ||
                node.closest?.('.message-out') ||
                node.closest?.('[data-testid="msg-container-out"]') ||
                node.getAttribute?.('data-id')?.includes?.('true');

            let messageId = node.getAttribute?.('data-id') ||
                node.closest('[data-id]')?.getAttribute('data-id') ||
                node.getAttribute?.('data-testid') ||
                node.closest('[data-testid]')?.getAttribute('data-testid');

            // Fallback: Smart Synthetic ID Using Metadata
            if (!messageId || messageId.includes('@lid')) {
                const prePlainText = node.getAttribute('data-pre-plain-text') ||
                    node.closest('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text');

                if (prePlainText && text) {
                    // Form: "[10:30, 2/15/2026] Sender: Message Content"
                    // This is extremely stable for a single message instance
                    messageId = `synthetic_wa_${prePlainText}_${text.substring(0, 30)}`;
                }
            }

            let sender = 'Unknown';
            const metaNode = node.querySelector('[data-pre-plain-text]') ||
                (node.getAttribute?.('data-pre-plain-text') ? node : null) ||
                node.closest?.('[data-pre-plain-text]');

            if (metaNode) {
                const rawPre = metaNode.getAttribute('data-pre-plain-text') || '';
                const closingBracket = rawPre.indexOf(']');
                if (closingBracket !== -1) {
                    let extracted = rawPre.substring(closingBracket + 1).trim();
                    if (extracted.endsWith(':')) extracted = extracted.slice(0, -1).trim();
                    if (extracted) sender = extracted;
                }
            }

            if (sender === 'Unknown' && isOutgoing) sender = 'You';

            return { text, sender, isOutgoing, messageId, timestamp: Date.now(), element: node };
        }

        getSelfIdentity() {
            return 'You'; // WhatsApp Web effectively treats self as 'You' usually
        }

        getActiveContact() {
            // Logic form WhatsApp.js getActiveContact
            const selectors = [
                '#main header',
                'header',
                '[data-testid="conversation-panel-header"]',
                'div[data-testid="chat-header"]'
            ];

            let header = null;
            for (const sel of selectors) {
                header = window.PersonaSyncObserver?.querySelectorDeep
                    ? window.PersonaSyncObserver.querySelectorDeep(sel)
                    : document.querySelector(sel);
                if (header) break;
            }

            if (!header) return this.lastKnownContact;

            const titleNode = header.querySelector('[data-testid="conversation-info-header-chat-title"]') ||
                header.querySelector('[data-testid="contact-name"]') ||
                header.querySelector('span[title].copyable-text') ||
                header.querySelector('.copyable-text[title]') ||
                header.querySelector('span[dir="auto"][title]') ||
                header.querySelector('[title]');

            if (titleNode) {
                const title = (titleNode.getAttribute('title') || titleNode.textContent || '').trim();
                const normalizedTitle = title.toLowerCase();
                const ignoredTitles = [
                    'whatsapp', 'status', 'chats', 'contact info',
                    'click here for contact info', 'profile photo', 'search',
                    'profile details', 'recording audio', 'media, links and docs',
                    'starred messages', 'disappearing messages', 'notifications',
                    'mute notifications', 'encryption', 'group info'
                ];

                const looksLikeUiPanel = ignoredTitles.some(t => normalizedTitle.includes(t));
                const tooGeneric = normalizedTitle.length < 2 || normalizedTitle === 'you';

                if (title && !looksLikeUiPanel && !tooGeneric) {
                    this.lastKnownContact = title;
                    return this.lastKnownContact;
                }
            }
            return this.lastKnownContact;
        }

        async sendMessage(message, options = {}) {
            console.log('PersonaSync AI: [WhatsAppAdapter] Sending message...');
            try {
                const root = document.body || document.documentElement;
                let input = await this.getComposeBox(root); // Use shared helper or override if needed

                // WhatsApp specific input finding logic is strong, reuse if getComposeBox fails
                if (!input) {
                    const inputSelectors = this.config.selectors.input.split(',').map(s => s.trim());
                    for (const sel of inputSelectors) {
                        const els = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                        const filtered = els.filter(el =>
                            el.isContentEditable &&
                            !el.closest?.('header') &&
                            !el.closest?.('[data-testid="chat-list-search"]')
                        );
                        if (filtered.length > 0) { input = filtered[0]; break; }
                    }
                }

                if (!input) {
                    throw new Error('WhatsApp input field not found after exhaustive search.');
                }

                input.focus();

                // injection logic
                const selection = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(input);
                selection.removeAllRanges();
                selection.addRange(range);

                let injectSuccess = false;
                if (window.PersonaSyncDOMSimulator) {
                    const simResult = await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
                    injectSuccess = simResult !== false;
                } else {
                    document.execCommand('selectAll', false, null);
                    document.execCommand('delete', false, null);
                    injectSuccess = document.execCommand('insertText', false, message);
                    await new Promise(r => setTimeout(r, 50));

                    if (!input.textContent || input.textContent !== message.trim()) {
                        input.textContent = message;
                        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: message, bubbles: true }));
                    }
                }

                if (!injectSuccess) {
                    throw new Error('Failed to inject text into WhatsApp input field.');
                }

                await new Promise(r => setTimeout(r, 600));

                // Send button logic
                const btnSelectors = [
                    '[data-testid="compose-btn-send"]',
                    '[data-testid="send"]',
                    '[aria-label="Send"]',
                    'span[data-icon="send"]'
                ];

                let sendBtn = null;
                for (const sel of btnSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        sendBtn = found[0];
                        break;
                    }
                }

                if (sendBtn) {
                    sendBtn.click();
                    // Additional event dispatches for robustness
                    const eventOpts = { bubbles: true, cancelable: true, view: window };
                    sendBtn.dispatchEvent(new MouseEvent('mousedown', eventOpts));
                    sendBtn.dispatchEvent(new MouseEvent('mouseup', eventOpts));
                } else {
                    if (window.PersonaSyncDOMSimulator) {
                        await window.PersonaSyncDOMSimulator.simulateEnter(input);
                    } else {
                        const enterOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true };
                        input.dispatchEvent(new KeyboardEvent('keydown', enterOpts));
                    }
                }

                return true;
            } catch (error) {
                console.error('PersonaSync AI: [WhatsAppAdapter] Send failed:', error);
                throw error;
            }
        }

        async insertMessage(message, options = {}) {
            // Similar to sendMessage but stop short of clicking send
            const input = await this.getComposeBox();
            if (!input) return false;

            input.focus();
            document.execCommand('selectAll', false, null);
            document.execCommand('delete', false, null);

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
            } else {
                document.execCommand('insertText', false, message);
            }
            return true;
        }
    }

    // Expose to window
    window.PersonaSyncWhatsAppAdapter = WhatsAppAdapter;

    // Register factory
    if (window.PersonaSyncPlatformAdapterRegistry?.register) {
        window.PersonaSyncPlatformAdapterRegistry.register((ctx) => {
            if (ctx?.location?.hostname?.includes('whatsapp.com') && window.PersonaSyncWhatsAppAdapter) {
                return new window.PersonaSyncWhatsAppAdapter();
            }
            return null;
        });
    }
})();
