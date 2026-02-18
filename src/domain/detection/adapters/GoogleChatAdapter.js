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
                    messageItem: '[data-message-id], [data-test-id="message"], div[jsname="hXr5zf"], div[jsname="B7kjQ"], [role="listitem"]',
                    input: 'div[contenteditable="true"][data-gramm="false"], div[role="textbox"][contenteditable="true"], [data-test-id="compose-input"], div[jsname="yrriRe"]',
                    sendBtn: '[data-test-id="send-button"], [aria-label*="Send"], [jsname="U26fgc"], [data-tooltip*="Send"]'
                },
                pollInterval: 1000
            };
        }

        getSelectors() {
            return this.config.selectors;
        }

        isAppPage() {
            const path = window.location.pathname;
            const hash = window.location.hash;
            return path.includes('/chat') || hash.includes('#chat') || !!document.querySelector('[data-test-id="chat-messages"]');
        }

        getPollInterval() {
            return this.config.pollInterval;
        }

        parseMessage(node) {
            // Find content node with updated selectors
            const content = node.querySelector('[data-message-id]') ||
                node.querySelector('[data-test-id="message-text"]') ||
                node.querySelector('div[jsname="hXr5zf"]') ||
                node.querySelector('div[jsname="B7kjQ"]') ||
                node.querySelector('[data-test-id="message"]') ||
                node.querySelector('div[class*="message-content"]') ||
                node.querySelector('div[role="presentation"]');

            if (!content) return null;

            // Enhanced outgoing detection with updated selectors
            const isOutgoing = !!node.querySelector('[data-self-message="true"]') ||
                !!node.querySelector('[data-test-id="self-message"]') ||
                !!node.querySelector('.message-outgoing') ||
                !!node.querySelector('[jsname="H999ed"]') ||
                node.closest('[data-is-sent="true"]') ||
                node.closest('[style*="justify-content: flex-end"]') ||
                node.classList.contains('own-message') ||
                node.classList.contains('message-sent');

            const text = content.textContent?.trim();

            if (!text) return null;

            // Extract sender name with updated selectors
            const container = node.closest('[data-message-id]') || node.closest('[data-test-id="message"]') || node;
            const ariaLabel = container?.getAttribute('aria-label') || '';
            let sender = isOutgoing ? 'Me' : 'Them';

            if (!isOutgoing && ariaLabel) {
                sender = ariaLabel.split(',')[0] || ariaLabel.split(' - ')[0] || 'Them';
            } else if (!isOutgoing) {
                const nameEl = node.querySelector('[data-test-id="sender-name"]') ||
                    node.querySelector('[data-hovercard-id]') ||
                    node.querySelector('span[role="gridcell"]') ||
                    node.querySelector('div[class*="sender-name"]');
                if (nameEl) sender = nameEl.textContent.trim();
            }

            const messageId = content.getAttribute?.('data-message-id') ||
                content.getAttribute?.('data-test-id') ||
                `gc_${isOutgoing ? 'me' : 'them'}_${text.substring(0, 10)}_${Date.now()}`;

            return { text, sender, isOutgoing, messageId, timestamp: Date.now(), element: node };
        }

        getActiveContact() {
            // Updated Google Chat header selectors
            const header = document.querySelector('[data-test-id="conversation-header"]') ||
                document.querySelector('div[role="main"] header') ||
                document.querySelector('div[jsname="j90A0b"] header') ||
                document.querySelector('[data-test-id="chat-header"]') ||
                document.querySelector('div[role="heading"]') ||
                document.querySelector('div[jsname="V67Sre"]') ||
                document.querySelector('header[class*="header"]');

            if (header) {
                const titleEl = header.querySelector('[data-test-id="conversation-title"]') ||
                    header.querySelector('h1') ||
                    header.querySelector('[role="heading"]') ||
                    header.querySelector('div[class*="title"]') ||
                    header.querySelector('span[class*="title"]');
                if (titleEl) return titleEl.textContent.trim();
            }

            // Fallback: look for main content area with chat info
            const main = document.querySelector('[role="main"]') ||
                document.querySelector('[data-test-id="chat-main"]') ||
                document.querySelector('div[jsname="a3kYub"]');

            if (main) {
                const ariaLabel = main.getAttribute('aria-label');
                if (ariaLabel) {
                    return ariaLabel.replace('Chat with ', '').replace('Conversation with ', '').trim();
                }
            }

            // Fallback: current URL path analysis
            const path = window.location.pathname;
            const urlParams = new URLSearchParams(window.location.search);

            // Check URL parameters for conversation info
            if (urlParams.has('topic') || urlParams.has('room')) {
                const topic = urlParams.get('topic') || urlParams.get('room');
                if (topic) return decodeURIComponent(topic);
            }

            if (path.includes('/room/') || path.includes('/topic/')) {
                const parts = path.split('/');
                const roomIndex = parts.indexOf('room') + 1 || parts.indexOf('topic') + 1;
                if (roomIndex > 0 && parts[roomIndex]) {
                    return decodeURIComponent(parts[roomIndex]);
                }
            }

            // Final fallback: look for any visible title element
            const titleElements = document.querySelectorAll('h1, h2, [class*="title"], [data-test-id*="title"]');
            for (const el of titleElements) {
                const text = el.textContent?.trim();
                if (text && text.length > 0 && text.length < 100 && !text.includes('Google Chat')) {
                    return text;
                }
            }

            return null;
        }

        async sendMessage(message, options = {}) {
            const root = document.body;
            let input = await this.getComposeBox(root);

            if (!input) {
                // Enhanced Google Chat-specific search
                const inputSelectors = [
                    this.config.selectors.input,
                    'div[role="textbox"][contenteditable="true"]',
                    '[role="main"] [contenteditable="true"]',
                    'div[contenteditable="true"][aria-label*="Message"]',
                    'div[contenteditable="true"][placeholder*="Message"]',
                    '[jsname="itV67b"]', // Common Google Chat input jsname
                    'div[contenteditable="true"]:not([aria-label*="search"])'
                ];

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        input = Array.from(found).find(el => {
                            const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase();
                            const isSearch = ariaLabel.includes('search') || el.closest('[role="search"]');
                            return !isSearch;
                        });
                        if (input) break;
                    }
                }
            }

            if (!input) {
                throw new Error('Google Chat input field not found.');
            }

            input.focus();

            if (window.PersonaSyncDOMSimulator) {
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
                await new Promise(r => setTimeout(r, 800));

                // Try send button first
                const sendBtn = document.querySelector(this.config.selectors.sendBtn);
                if (sendBtn && !sendBtn.disabled) {
                    sendBtn.click();
                } else {
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                }
                return true;
            } else {
                throw new Error('DOMSimulator not available in content script');
            }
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
            const hostname = ctx?.location?.hostname || '';
            const path = ctx?.location?.pathname || '';

            const isGoogleChat = hostname.includes('chat.google.com') ||
                (hostname.includes('mail.google.com') && path.includes('/chat')) ||
                (hostname.includes('google.com') && path.includes('/chat'));

            if (isGoogleChat && window.PersonaSyncGoogleChatAdapter) {
                return new window.PersonaSyncGoogleChatAdapter();
            }
            return null;
        });
    }
})();
