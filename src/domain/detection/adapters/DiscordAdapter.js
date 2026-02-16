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
                    messageItem: '[data-list-item-id^="chat-messages-"], [data-message-id], [class*="messageListItem_"], li[class*="message_"]',
                    input: 'div[role="textbox"][contenteditable="true"], [data-slate-editor="true"], [class*="slateTextArea_"] [contenteditable="true"], [contenteditable="true"]',
                    sendBtn: 'button[aria-label="Send Message"], [role="button"][aria-label="Send Message"], [class*="sendButton_"]'
                },
                pollInterval: 1000
            };

            this._selfIdentityCache = null;
            this._selfIdentityCacheAt = 0;
            this._SELF_IDENTITY_CACHE_TTL_MS = 30000;
            this._initialized = false;
        }

        async init() {
            console.log('PersonaSync AI: [DiscordAdapter] Initializing...');

            // Wait for Discord to be fully loaded
            await this._waitForDiscordReady();

            this._initialized = true;
            console.log('PersonaSync AI: [DiscordAdapter] Initialization complete');
        }

        async _waitForDiscordReady() {
            const maxAttempts = 50;
            let attempts = 0;

            while (attempts < maxAttempts) {
                // Check for generic Discord structure (app-mount is standard, but fallback to body check)
                const isReady = document.getElementById('app-mount') ||
                    document.querySelector('[class^="app_"]') ||
                    (document.body && document.body.children.length > 0);

                if (isReady) {
                    console.log('PersonaSync AI: [DiscordAdapter] Discord DOM ready');
                    return;
                }

                await new Promise(resolve => setTimeout(resolve, 200));
                attempts++;
            }

            console.warn('PersonaSync AI: [DiscordAdapter] Discord DOM not detected (timeout), forcing initialization');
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
                node.querySelector('[class*="messageText_"]') ||
                node.querySelector('[class*="content_"]') ||
                node.querySelector('[data-slate-object="true"]') ||
                node.querySelector('[class*="message_"] [class*="content"]') ||
                node.querySelector('div[class*="message_"] > div[class*="container_"]') ||
                node.querySelector('[data-message-id] div[class*="content"]');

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

            const senderNode = node.querySelector('[class*="username_"]') ||
                node.querySelector('[class*="headerText_"] span') ||
                node.querySelector('[class*="headerText_"]') ||
                node.querySelector('[data-username]') ||
                node.querySelector('.username') ||
                node.querySelector('span[class*="name_"]') ||
                node.querySelector('[class*="message_"] [class*="username"]') ||
                node.querySelector('div[class*="header_"] span[class*="name"]') ||
                node.querySelector('[class*="user_"] [class*="name"]');

            const sender = senderNode?.textContent || 'Unknown';
            let messageId = node.getAttribute?.('data-list-item-id')?.replace('chat-messages-', '') ||
                node.getAttribute?.('data-message-id') ||
                node.getAttribute?.('id')?.replace('chat-messages-', '') ||
                node.closest('[id^="chat-messages-"]')?.getAttribute('id')?.replace('chat-messages-', '');

            let isOutgoing = false;

            // Priority 1: Check transient 'isSending' state (reliable for just-sent messages)
            const isSending = !!node.querySelector('[class*="isSending_"]') ||
                node.classList.contains('isSending') ||
                node.getAttribute('aria-disabled') === 'true';

            if (isSending) {
                isOutgoing = true;
            } else {
                // Priority 2: Check User ID (Robust against nicknames)
                const selfUserId = this.getSelfUserId();
                const senderUserId = this._getSenderUserId(node);

                if (selfUserId && senderUserId) {
                    isOutgoing = selfUserId === senderUserId;
                    // console.log(`PersonaSync: ID Match? ${isOutgoing} (${selfUserId} vs ${senderUserId})`);
                } else {
                    // Priority 3: Fallback to Name Matching (Legacy)
                    const selfIdentity = this.getSelfIdentity();
                    if (selfIdentity && sender) {
                        isOutgoing = sender === selfIdentity ||
                            (selfIdentity.includes('#') && sender === selfIdentity.split('#')[0]);
                    }
                }
            }

            return { text, sender, isOutgoing, messageId, timestamp: Date.now(), element: node };
        }

        getSelfIdentity() {
            const now = Date.now();
            if (this._selfIdentityCache && (now - this._selfIdentityCacheAt) < this._SELF_IDENTITY_CACHE_TTL_MS) {
                return this._selfIdentityCache;
            }

            // Attempt to find user's own name from the UI (User Panel at bottom left)
            const accountPanel = document.querySelector('[class*="panels_"] [class*="container_"]') ||
                document.querySelector('section[aria-label="User area"]');

            if (accountPanel) {
                // Try to extract ID from avatar
                const avatar = accountPanel.querySelector('img[class*="avatar_"]');
                if (avatar && avatar.src) {
                    const idMatch = avatar.src.match(/avatars\/(\d+)\//);
                    if (idMatch) {
                        this._selfUserIdCache = idMatch[1];
                        console.log('PersonaSync AI: [DiscordAdapter] Identified Self User ID:', this._selfUserIdCache);
                    }
                }

                const nameEl = accountPanel.querySelector('[class*="title_"]') ||
                    accountPanel.querySelector('.username') ||
                    accountPanel.querySelector('[class*="nameTag_"] span') ||
                    accountPanel.querySelector('[class*="nameTag_"] [class*="username_"]');

                if (nameEl) {
                    const identity = (nameEl.textContent || '').trim();
                    if (identity) {
                        this._selfIdentityCache = identity;
                        this._selfIdentityCacheAt = now;
                        return identity;
                    }
                }

                // Fallback: Check avatar alt text
                if (avatar) {
                    const alt = avatar.getAttribute('aria-label');
                    const identity = alt && alt.includes(',') ? alt.split(',')[0].trim() : (alt || '').trim();
                    if (identity) {
                        this._selfIdentityCache = identity;
                        this._selfIdentityCacheAt = now;
                        return identity;
                    }
                }
            }
            return null;
        }

        getSelfUserId() {
            if (!this._selfUserIdCache) {
                this.getSelfIdentity(); // Trigger discovery
            }
            return this._selfUserIdCache;
        }

        _extractUserIdFromAvatar(node) {
            const img = node.querySelector('img[class*="avatar_"]');
            if (!img || !img.src) return null;
            const match = img.src.match(/avatars\/(\d+)\//);
            return match ? match[1] : null;
        }

        _getSenderUserId(node) {
            // 1. Check direct avatar
            const directId = this._extractUserIdFromAvatar(node);
            if (directId) return directId;

            // 2. Handle Coalesced: Traverse previous siblings to find header
            let current = node.closest('li') || node; // Normalize to list item if possible
            let attempts = 0;

            while (current && attempts < 20) {
                current = current.previousElementSibling;
                attempts++;
                if (current) {
                    const id = this._extractUserIdFromAvatar(current);
                    if (id) return id;
                }
            }
            return null;
        }

        getActiveContact() {
            // Priority 1: Channel Header (Multiple dynamic selector patterns)
            const channelHeader = document.querySelector('[class*="title_"]') ||
                document.querySelector('[class*="headerBar_"]') ||
                document.querySelector('section[aria-label="Channel header"]') ||
                document.querySelector('[data-testid="channel-header"]') ||
                document.querySelector('[class*="upperContainer_"]');

            if (channelHeader) {
                const nameEl = channelHeader.querySelector('h1') ||
                    channelHeader.querySelector('[class*="name_"]') ||
                    channelHeader.querySelector('[data-text-variant="heading-md/semibold"]') ||
                    channelHeader.querySelector('[class*="headerTitle_"]') ||
                    channelHeader.querySelector('[class*="title_"]'); // recursive check if header element itself contains the name

                const name = nameEl ? nameEl.textContent.trim() : null;
                if (name && name !== 'Friends' && name.length > 0) {
                    // Discord names often start with # or @ in the header
                    return name.replace(/^[#@]/, '');
                }
            }

            // Priority 2: Compose Box ARIA Label (Extremely reliable for DMs)
            // The input field usually says "Message @FriendName" or "Message #channel"
            const composeBox = this.getComposeBox() ||
                document.querySelector('[data-slate-editor="true"]') ||
                document.querySelector('[role="textbox"]') ||
                document.querySelector('[class*="textArea_"] [contenteditable="true"]');

            if (composeBox) {
                const label = composeBox.getAttribute('aria-label') || '';
                const match = label.match(/Message\s+[@#](.+)$/i);
                if (match && match[1]) {
                    return match[1].trim();
                }
            }

            // Priority 3: Document Title (Very robust for focused DM tabs)
            // Discord sets title to "@Name | Discord" or "ChannelName | Discord"
            if (document.title && document.title.includes(' | Discord')) {
                const title = document.title.split(' | ')[0].replace(/^[@#]/, '').trim();
                if (title && title !== 'Discord' && title !== 'Friends' && title !== 'Direct Messages') {
                    return title;
                }
            }

            // Priority 4: DM List Active Item (Sidebar check fallback)
            const activeDM = document.querySelector('[class*="selected_"] [class*="name_"]');
            if (activeDM) {
                return activeDM.textContent.trim();
            }

            return null;
        }

        async sendMessage(message, options = {}) {
            console.log('PersonaSync AI: [DiscordAdapter] sendMessage called with:', { message: message.substring(0, 50), options });

            // Logic from DiscordSender
            const root = document.body;
            let input = await this.getComposeBox(root);

            if (!input) {
                console.log('PersonaSync AI: [DiscordAdapter] Input not found via getComposeBox, trying enhanced search...');

                // Enhanced Discord-specific search with multiple fallback strategies
                const inputSelectors = [
                    this.config.selectors.input,
                    'div[role="textbox"][contenteditable="true"]',
                    '[data-slate-editor="true"]',
                    '[class*="slateTextArea_"] [contenteditable="true"]',
                    '[class*="textArea_"] textarea',
                    '[class*="chatInput_"] textarea',
                    'div[contenteditable="true"][data-testid="chat-input"]',
                    'div[contenteditable="true"][aria-label*="Message"]',
                    'textarea[placeholder*="Message"]',
                    'form[class*="chat_"] textarea',
                    'div[class*="channelTextArea_"] textarea',
                    'div[class*="form_"] [contenteditable="true"]',
                    '[contenteditable="true"]'
                ];

                for (const sel of inputSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        // Enhanced filtering to avoid search bars and non-chat inputs
                        input = Array.from(found).find(el => {
                            const ariaLabel = el.getAttribute('aria-label') || '';
                            const placeholder = el.getAttribute('placeholder') || '';
                            const className = el.className || '';

                            // Exclude search-related elements
                            const isSearch = ariaLabel.toLowerCase().includes('search') ||
                                placeholder.toLowerCase().includes('search') ||
                                className.includes('search') ||
                                el.closest('[role="search"]') ||
                                el.closest('[class*="searchBar_"]') ||
                                el.closest('header');

                            // Include only chat-related inputs
                            const isChatInput = ariaLabel.toLowerCase().includes('message') ||
                                placeholder.toLowerCase().includes('message') ||
                                className.includes('chat') ||
                                className.includes('slate') ||
                                el.closest('form') ||
                                el.closest('[class*="channel"]') ||
                                el.closest('[class*="chat"]');

                            return !isSearch && isChatInput;
                        });
                        if (input) {
                            console.log('PersonaSync AI: [DiscordAdapter] Found input with selector:', sel);
                            break;
                        }
                    }
                }
            }

            if (!input) {
                console.error('PersonaSync AI: [DiscordAdapter] Input not found after exhaustive search');
                console.error('PersonaSync AI: [DiscordAdapter] Available elements:', {
                    slateEditors: document.querySelectorAll('[data-slate-editor="true"]').length,
                    textboxes: document.querySelectorAll('[role="textbox"]').length,
                    textareas: document.querySelectorAll('textarea').length
                });
                return false;
            }

            console.log('PersonaSync AI: [DiscordAdapter] Input found, checking DOMSimulator...');

            if (window.PersonaSyncDOMSimulator) {
                console.log('PersonaSync AI: [DiscordAdapter] Typing message...');
                await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, options);
                await new Promise(r => setTimeout(r, 500));
                console.log('PersonaSync AI: [DiscordAdapter] Simulating Enter key...');
                window.PersonaSyncDOMSimulator.simulateEnter(input);
                console.log('PersonaSync AI: [DiscordAdapter] Message sent successfully');
                return true;
            } else {
                console.error('PersonaSync AI: [DiscordAdapter] DOMSimulator not available');
                return false;
            }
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
