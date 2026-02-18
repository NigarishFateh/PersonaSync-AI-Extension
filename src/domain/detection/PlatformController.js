/**
 * Platform Controller
 * Orchestrates the interaction between the PlatformAdapter and the MessageObserver
 * Centralizes business logic (persistence, auto-reply, etc.)
 */
(function () {
    'use strict';

    class PlatformController {
        constructor() {
            this.adapter = null;
            this.observer = null;
            this.currentContact = null;
        }

        async init(retryCount = 0) {
            // Wait for dependencies (timeout 10s)
            if (!window.PersonaSyncMessageObserver || !window.PersonaSyncPlatformAdapter) {
                if (retryCount < 100) {
                    setTimeout(() => this.init(retryCount + 1), 100);
                } else {
                    console.error('PersonaSync: Core dependencies failed to load after 10s');
                }
                return;
            }

            if (retryCount === 0) {
                console.log('PersonaSync: Dependencies loaded, detecting platform...');
                console.log('PersonaSync: Current URL:', window.location.href);
            }

            // Identify Platform and instantiate Adapter
            // Prefer registry-based detection so new platforms can be added without changing core.
            if (window.PersonaSyncPlatformAdapterRegistry?.detect) {
                this.adapter = window.PersonaSyncPlatformAdapterRegistry.detect({ location: window.location, document, window });
                if (this.adapter) {
                    console.log('PersonaSync: Adapter detected via registry:', this.adapter.platformId);
                }
            }

            // Backward-compatible fallback if registry isn't present / adapters haven't registered
            if (!this.adapter) {
                // This assumes the specific adapter script has been injected by manifest.json
                if (window.location.hostname.includes('whatsapp.com') && window.PersonaSyncWhatsAppAdapter) {
                    this.adapter = new window.PersonaSyncWhatsAppAdapter();
                    console.log('PersonaSync: WhatsApp adapter initialized');
                } else if (window.location.hostname.includes('discord.com') && window.PersonaSyncDiscordAdapter) {
                    this.adapter = new window.PersonaSyncDiscordAdapter();
                    console.log('PersonaSync: Discord adapter initialized');
                } else if ((window.location.hostname.includes('chat.google.com') ||
                    window.location.hostname.includes('mail.google.com') && window.location.pathname.includes('/chat') ||
                    window.location.hostname.includes('google.com') && window.location.pathname.includes('/chat') ||
                    window.location.hostname.includes('workspace.google.com')) &&
                    window.PersonaSyncGoogleChatAdapter) {
                    this.adapter = new window.PersonaSyncGoogleChatAdapter();
                    console.log('PersonaSync: Google Chat adapter initialized');
                } else if (window.location.hostname.includes('instagram.com') && window.PersonaSyncInstagramAdapter) {
                    this.adapter = new window.PersonaSyncInstagramAdapter();
                    console.log('PersonaSync: Instagram adapter initialized');
                }
            }

            if (!this.adapter) {
                // Retry for up to 5 seconds (50 attempts * 100ms) to allow adapter scripts to load
                if (retryCount < 50) {
                    setTimeout(() => this.init(retryCount + 1), 100);
                } else {
                    console.warn('PersonaSync: No matching adapter found for this page after 5s.');
                    console.warn('PersonaSync: Available adapters:', {
                        whatsapp: !!window.PersonaSyncWhatsAppAdapter,
                        discord: !!window.PersonaSyncDiscordAdapter,
                        googleChat: !!window.PersonaSyncGoogleChatAdapter,
                        instagram: !!window.PersonaSyncInstagramAdapter
                    });
                }
                return;
            }

            if (this.adapter.init) {
                console.log('PersonaSync: Calling adapter init()...');
                await this.adapter.init();
            }

            this.start();
        }

        start() {
            console.log(`PersonaSync: Starting controller for ${this.adapter.platformId}`);

            const config = {
                platform: this.adapter.platformId,
                selectors: this.adapter.getSelectors(),
                pollInterval: this.adapter.getPollInterval(),
                parser: this.adapter.parseMessage.bind(this.adapter),
                onMessage: this.handleMessage.bind(this)
            };

            this.observer = new window.PersonaSyncMessageObserver(config);
            this.observer.startObserving();

            // Broadcast Platform Detected
            if (this.adapter.getMetadata) {
                const metadata = this.adapter.getMetadata();
                chrome.runtime.sendMessage({
                    type: 'PLATFORM_DETECTED',
                    data: metadata
                });

                // Expose globally for others
                window.PERSONASYNC_PLATFORM = metadata.platform;
            }

            // Set up runtime listeners (Context binding is important)
            chrome.runtime.onMessage.addListener(this.handleRuntimeMessage.bind(this));

            // Start selector health monitoring
            if (window.PersonaSyncHealthMonitor) {
                window.PersonaSyncHealthMonitor.monitorAdapter(this.adapter);
            }

            // Set up attachment UI
            this.initAttachmentUI();

            // Periodic contact check
            setInterval(() => this.checkContact(), 2000);

            // Initial Check
            this.checkContact();
        }

        async handleMessage(data) {
            const contact = this.adapter.getActiveContact() || 'Unknown';
            const isOutgoing = data.isOutgoing;

            const selfIdentity = (typeof this.adapter.getSelfIdentity === 'function')
                ? this.adapter.getSelfIdentity()
                : null;

            // 1. Enforce strict direction check
            // Only 'outgoing' messages are considered 'self' for training
            // Only 'incoming' messages trigger suggestions

            const payload = {
                platform: this.adapter.platformId,
                contact: contact,
                message: data.text,
                sender: data.sender || (isOutgoing ? 'Me' : 'Them'),
                direction: isOutgoing ? 'outgoing' : 'incoming',
                isOutgoing: isOutgoing,
                isSelf: !!isOutgoing,
                selfIdentity: selfIdentity,
                timestamp: data.timestamp,
                conversationId: contact
            };

            // 2. Persist Message (Always)
            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: payload
            });

            // 3. Branch Logic
            if (isOutgoing) {
                // SELF -> TRAIN
                console.log(`[PersonaSync] Training on self message: "${data.text.substring(0, 20)}..."`);
                // The backend listens to MESSAGE_DETECTED(outgoing) to trigger training
            } else {
                // OTHER -> SUGGEST
                if (data.bulkMode && !data.isLastInBatch) return;

                console.log(`[PersonaSync] Auto-reply trigger for incoming: "${data.text.substring(0, 20)}..."`);
                if (window.PersonaSyncSuggestionManager) {
                    window.PersonaSyncSuggestionManager.requestSuggestion({
                        ...data,
                        contact: contact,
                        platform: this.adapter.platformId // Helper for ML context
                    });
                }
            }
        }

        handleRuntimeMessage(message, sender, sendResponse) {
            // Only respond to messages we handle
            const handledTypes = ['SEND_MESSAGE', 'INSERT_MESSAGE', 'GET_VISIBLE_CONTACTS'];
            if (!handledTypes.includes(message.type)) return false;

            // Only respond to messages if we are on an active application page
            if (this.adapter && typeof this.adapter.isAppPage === 'function' && !this.adapter.isAppPage()) {
                return false;
            }

            // For platform-specific messages, ensure platform matches
            if ((message.type === 'SEND_MESSAGE' || message.type === 'INSERT_MESSAGE') &&
                message.data?.platform !== this.adapter.platformId) {
                return false;
            }

            this._handleRuntimeMessageAsync(message, sender, sendResponse);
            return true; // Keep channel open
        }

        async _handleRuntimeMessageAsync(message, sender, sendResponse) {
            if (message.type === 'SEND_MESSAGE' && message.data.platform === this.adapter.platformId) {
                try {
                    const prefs = await new Promise(resolve => chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {})));
                    const instant = prefs.simulatedTyping === false;
                    const success = await this.adapter.sendMessage(message.data.message, { instant });
                    sendResponse({ success });
                } catch (error) {
                    console.error('PersonaSync AI: [PlatformController] SEND_MESSAGE failed', error);
                    sendResponse({ success: false, error: error.message });
                }
                return;
            }

            if (message.type === 'INSERT_MESSAGE' && message.data.platform === this.adapter.platformId) {
                try {
                    const prefs = await new Promise(resolve => chrome.storage.sync.get(['uiPrefs'], res => resolve(res.uiPrefs || {})));
                    const instant = prefs.simulatedTyping === false;
                    const success = await this.adapter.insertMessage(message.data.message, { instant });
                    sendResponse({ success });
                } catch (error) {
                    console.error('PersonaSync AI: [PlatformController] INSERT_MESSAGE failed', error);
                    sendResponse({ success: false, error: error.message });
                }
                return;
            }

            if (message.type === 'GET_VISIBLE_CONTACTS') {
                const active = this.adapter.getActiveContact();
                sendResponse({ success: true, contacts: active ? [active] : [], active });
            }
        }

        checkContact() {
            const newContact = this.adapter.getActiveContact();
            if (newContact && newContact !== this.currentContact) {
                this.currentContact = newContact;
                console.log(`PersonaSync: Active contact changed to [${newContact}]`);
                chrome.runtime.sendMessage({
                    type: 'CONTACT_DETECTED',
                    data: { platform: this.adapter.platformId, contactName: newContact }
                });

                if (window.PersonaSyncAttachmentUI) {
                    window.PersonaSyncAttachmentUI.updateContext(this.adapter.platformId, newContact);
                }
            }
        }

        initAttachmentUI() {
            if (!window.PersonaSyncAttachmentUI) return;

            const attachIfMissing = () => {
                try {
                    const input = this.adapter.getComposeBox();
                    if (input && !document.getElementById('ps-active-badge')) {
                        const capsule = input.closest('[data-testid="compose-box"]') ||
                            input.closest('[class*="scrollableContainer"]') ||
                            input.closest('[class*="channelTextArea"]') ||
                            input.parentElement;

                        if (capsule) {
                            window.PersonaSyncAttachmentUI.attach(input, capsule);
                            if (this.currentContact) {
                                window.PersonaSyncAttachmentUI.updateContext(this.adapter.platformId, this.currentContact);
                            }
                        }
                    }
                } catch (e) { }
            };

            // Use reactive observation instead of just polling
            if (window.PersonaSyncObserver?.observeAdditions) {
                const selectors = this.adapter.getSelectors();
                if (selectors.input) {
                    window.PersonaSyncObserver.observeAdditions(selectors.input, attachIfMissing);
                }
            }

            // Fallback long-poll (10s) just for safety
            setInterval(attachIfMissing, 10000);

            // Initial attempt
            setTimeout(attachIfMissing, 1000);
        }
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => new PlatformController().init());
    } else {
        new PlatformController().init();
    }

})();
