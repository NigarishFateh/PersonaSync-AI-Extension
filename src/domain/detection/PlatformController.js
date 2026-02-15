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

        async init() {
            // Wait for dependencies
            if (!window.PersonaSyncMessageObserver || !window.PersonaSyncPlatformAdapter) {
                console.log('PersonaSync: Waiting for dependencies...');
                setTimeout(() => this.init(), 100);
                return;
            }

            // Identify Platform and instantiate Adapter
            // Prefer registry-based detection so new platforms can be added without changing core.
            if (window.PersonaSyncPlatformAdapterRegistry?.detect) {
                this.adapter = window.PersonaSyncPlatformAdapterRegistry.detect({ location: window.location, document, window });
            }

            // Backward-compatible fallback if registry isn't present / adapters haven't registered
            if (!this.adapter) {
                // This assumes the specific adapter script has been injected by manifest.json
                if (window.location.hostname.includes('whatsapp.com') && window.PersonaSyncWhatsAppAdapter) {
                    this.adapter = new window.PersonaSyncWhatsAppAdapter();
                } else if (window.location.hostname.includes('discord.com') && window.PersonaSyncDiscordAdapter) {
                    this.adapter = new window.PersonaSyncDiscordAdapter();
                } else if (window.location.hostname.includes('chat.google.com') && window.PersonaSyncGoogleChatAdapter) {
                    this.adapter = new window.PersonaSyncGoogleChatAdapter();
                } else if (window.location.hostname.includes('instagram.com') && window.PersonaSyncInstagramAdapter) {
                    this.adapter = new window.PersonaSyncInstagramAdapter();
                }
            }

            if (!this.adapter) {
                // It's possible we are on a platform but the specific adapter hasn't loaded yet
                // or we are not on a supported platform (but the script ran?)
                if (document.readyState !== 'complete') {
                    setTimeout(() => this.init(), 500);
                } else {
                    console.warn('PersonaSync: No matching adapter found for this page.');
                }
                return;
            }

            if (this.adapter.init) {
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

            // Set up attachment UI
            this.initAttachmentUI();

            // Periodic contact check
            setInterval(() => this.checkContact(), 2000);

            // Initial Check
            this.checkContact();
        }

        async handleMessage(data) {
            const contact = this.adapter.getActiveContact() || 'Unknown';

            // Context enrichment
            const fullData = {
                ...data,
                contact: contact,
                conversationId: contact, // Default to contact name if convId not available
                incomingMessage: data.text
            };

            // 1. Persist Message
            await new Promise(resolve => {
                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: this.adapter.platformId,
                        contact: contact,
                        message: data.text,
                        sender: data.sender,
                        direction: data.isOutgoing ? 'outgoing' : 'incoming',
                        isOutgoing: data.isOutgoing,
                        timestamp: data.timestamp
                    }
                }, () => resolve());
            });

            // 2. Trigger Suggestion/Auto-reply (Incoming only)
            if (!data.isOutgoing) {
                // Bulk Mode Check (if observer supports it)
                if (data.bulkMode && !data.isLastInBatch) {
                    return;
                }

                if (window.PersonaSyncSuggestionManager) {
                    console.log(`PersonaSync: Requesting suggestion for [${contact}]`);
                    window.PersonaSyncSuggestionManager.requestSuggestion(fullData);
                }
            }
        }

        handleRuntimeMessage(message, sender, sendResponse) {
            if (message.type === 'SEND_MESSAGE' && message.data.platform === this.adapter.platformId) {
                this.adapter.sendMessage(message.data.message)
                    .then(success => sendResponse({ success }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // Async response
            }

            if (message.type === 'INSERT_MESSAGE' && message.data.platform === this.adapter.platformId) {
                this.adapter.insertMessage(message.data.message)
                    .then(success => sendResponse({ success }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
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
            }
        }

        initAttachmentUI() {
            const findAndAttach = () => {
                if (!window.PersonaSyncAttachmentUI) return;

                // Use adapter to find the target
                // For now, adapter.getComposeBox returns the input. 
                // We might need a separate method for "Attachment Target Container" 
                // but usually it's the parent of the input or similar.

                try {
                    const input = this.adapter.getComposeBox();
                    if (input) {
                        // Logic to find valid capsule (container) - could be moved to adapter if platform specific
                        const capsule = input.closest('[data-testid="compose-box"]') ||
                            input.closest('[class*="scrollableContainer"]') ||
                            input.parentElement;

                        if (capsule) {
                            window.PersonaSyncAttachmentUI.attach(input, capsule);
                        }
                    }
                } catch (e) {
                    // ignore
                }
            };

            setInterval(findAndAttach, 2000);

            if (window.PersonaSyncObserver?.on) {
                window.PersonaSyncObserver.on('mutation', findAndAttach);
            }
        }
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => new PlatformController().init());
    } else {
        new PlatformController().init();
    }

})();
