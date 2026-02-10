/**
 * WhatsApp Platform Implementation - Enhanced Resilience v2.3
 * Focus: Lexical structure discovery and robust parsing
 */

(function () {
    'use strict';

    // Performance and stability constants
    // Performance and stability constants
    const DETECTION_DELAY = 1000;
    const POLL_INTERVAL = 1000;
    const DEDUPE_TIMEOUT = 10000;

    // State tracking
    let currentContact = null;
    let isChatLoading = false;
    let chatLoadTimeout = null;

    console.log('PersonaSync AI: [WhatsApp] Intelligence Layer Active');

    // Cache last valid contact to prevent flapping
    let lastKnownContact = null;

    function getActiveContact() {
        if (!window.PersonaSyncObserver) return lastKnownContact;

        // Enhanced header detection for new WhatsApp UI
        const selectors = [
            'header',
            '[data-testid="conversation-panel-header"]',
            '#main header',
            'div[data-testid="chat-header"]'
        ];

        let header = null;
        for (const sel of selectors) {
            header = window.PersonaSyncObserver.querySelectorDeep(sel);
            if (header) break;
        }

        if (!header) return null;

        // Title detection
        const titleNode = header.querySelector('[data-testid="conversation-info-header-chat-title"]') ||
            header.querySelector('[data-testid="contact-name"]') ||
            header.querySelector('[title]') ||
            header.querySelector('.copyable-text[title]');

        if (titleNode) {
            const title = titleNode.getAttribute('title') || titleNode.textContent;
            if (title && title.trim() && title !== 'WhatsApp') {
                lastKnownContact = title.trim();
                return lastKnownContact;
            }
        }

        return lastKnownContact; // Return cached value instead of null to prevent "Unknown" flapping
    }

    const WHATSAPP_SELECTORS = [
        '[data-pre-plain-text]',
        '[data-testid="msg-container"]',
        '[data-testid="msg-cell"]',
        '.copyable-text',
        '.message-in',
        '.message-out',
        'div[role="row"][data-id]',
        'div[data-testid^="msg-"]'
    ];

    const WHATSAPP_CONFIG = {
        platform: 'whatsapp',
        pollInterval: POLL_INTERVAL,
        selectors: {
            messageItem: WHATSAPP_SELECTORS.join(', '),
            input: [
                '[data-testid="conversation-compose-box-input"]',
                'div[contenteditable="true"][role="textbox"]',
                'div[data-lexical-editor="true"]',
                'footer div[contenteditable="true"]',
                'p[class*="selectable-text"][contenteditable]',
                'div[contenteditable="true"][data-tab="10"]',
                'div[contenteditable="true"]'
            ].join(', '),
            sendBtn: '[data-testid="compose-btn-send"], button[aria-label*="Send"], span[data-icon="send"], button span[data-icon="send"]'
        },
        parser: (node) => {
            if (!node || !node.isConnected || !node.querySelector) return null;
            // Skip elements that are likely not messages (input areas, footers, etc.)
            if (node.closest?.('footer')) return null;

            // Priority: Lexical span -> selectable text -> any span with text
            const textNode = node.querySelector('span[data-lexical-text="true"]') ||
                node.querySelector('.selectable-text span') ||
                node.querySelector('.copyable-text span') ||
                node.querySelector('span[dir="ltr"]') ||
                node.querySelector('span[dir="auto"]') ||
                node.querySelector('span');

            // Fallback: Check direct text content if no spans found
            let text = (textNode?.textContent || node.textContent || '').trim();

            // If text is empty, it might be an emoji-only message or stickers
            if (!text) {
                const img = node.querySelector('img[alt]');
                if (img) text = img.alt; // Capture emoji alt text
            }

            if (!text) return null;

            // Ignore "typing..." indicators
            if (text.toLowerCase() === 'typing...' || text.toLowerCase() === 'recording audio...') return null;

            // Skip common non-message strings (status indicators, time, media placeholders, etc.)
            const systemPatterns = [
                /^\d{1,2}:\d{2}\s?(AM|PM)?$/i,  // Time stamps
                /^<Media omitted>[\s\S]*$/i,           // Media placeholders with any content
                /^<image omitted>[\s\S]*$/i,           // Image placeholders with any content
                /^<video omitted>[\s\S]*$/i,           // Video placeholders with any content
                /^<audio omitted>[\s\S]*$/i,           // Audio placeholders with any content
                /^<document omitted>[\s\S]*$/i,         // Document placeholders with any content
                /^<sticker omitted>[\s\S]*$/i,          // Sticker placeholders with any content
                /^<GIF omitted>[\s\S]*$/i,             // GIF placeholders with any content
                /^<Contact card omitted>[\s\S]*$/i,        // Contact card placeholders with any content
                /^Location:[\s\S]*$/i,                // Location shares with any content
                /^Live location shared[\s\S]*$/i,         // Live location with any content
                /^Poll:[\s\S]*$/i,                            // Poll messages with any content
                /^This message was deleted[\s\S]*$/i,           // Deleted messages with any content
                /^Messages and calls are end-to-end encrypted[\s\S]*$/i,  // Encryption notices with any content
                /^You created group[\s\S]*$/i,                // Group creation with any content
                /^changed this group[\s\S]*$/i,                // Group changes with any content
                /^left[\s\S]*$/i,                             // User left with any content
                /^was added[\s\S]*$/i,                         // User added with any content
                /^removed[\s\S]*$/i,                           // User removed with any content
                /^Missed[\s\S]*$/i,                           // Missed calls with any content
                /^security code changed[\s\S]*$/i,              // Security changes with any content
                /^You're now an admin[\s\S]*$/i,               // Admin changes
                /^changed group[\s\S]*$/i,                       // Group settings
                // Additional patterns for edge cases
                /^<.*>[\s\S]*<.*>$/i,             // Any HTML tags with content
                /^<.*>[\s\S]*<\/.*>$/i,            // Any HTML closing tags
                /^<.*>[\s\S]*<.*>[\s\S]*<\/.*>[\s\S]*<\/.*>$/i,      // Nested HTML tags
                // Catch any message that's primarily HTML tags or system content
                // Also check for messages that are just system notifications
                /^(This message was deleted|Messages and calls are end-to-end encrypted|You created group|changed this group|left|was added|removed|Missed|security code changed|You're now an admin|changed group)$/
            ];

            // Check if this looks like a system message
            const isSystemMessage = systemPatterns.some(pattern => pattern.test(text));
            if (isSystemMessage) return null;

            // Determine direction - WhatsApp usually uses specific classes or data attributes
            const isOutgoing = node.classList?.contains?.('message-out') ||
                node.closest?.('.message-out') ||
                node.closest?.('[data-testid="msg-container-out"]') ||
                node.getAttribute?.('data-id')?.includes?.('true');

            // Determine sender
            let sender = 'Unknown';
            const metaNode = node.querySelector('[data-pre-plain-text]') ||
                (node.getAttribute?.('data-pre-plain-text') ? node : null);

            const prePlain = metaNode?.getAttribute?.('data-pre-plain-text');
            if (prePlain) {
                // Handle various formats: [10:37 AM, 2/10/2026] Name: or [10:37] Name:
                const match = prePlain.match(/\]\s*([^:]+):/);
                if (match) sender = match[1].trim();
                else sender = prePlain.split(']')?.[1]?.trim()?.replace(':', '') || 'Unknown';
            }

            if (sender === 'Unknown' && isOutgoing) sender = 'Me';

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const recentMessages = new Map();
    // Simplified dedupe: Key is JUST the text
    // This prevents the same message being processed multiple times even if timestamp shifts slightly
    const dedupeKey = (text) => (text || '').trim().substring(0, 60);

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: (data) => {
            const key = dedupeKey(data.text);

            // Check if we've seen this exact text recently
            if (recentMessages.has(key)) {
                // console.log('PersonaSync AI: [WhatsApp] Dedupe hit for:', key);
                return;
            }

            recentMessages.set(key, true);
            setTimeout(() => recentMessages.delete(key), DEDUPE_TIMEOUT);

            // Detect contact change dynamically
            const activeContact = getActiveContact();
            if (activeContact && activeContact !== currentContact) {
                console.log(`PersonaSync AI: [WhatsApp] Chat switched from [${currentContact}] to [${activeContact}]. Entering hydration mode.`);
                currentContact = activeContact;
                isChatLoading = true;

                // Reset loading state after 2 seconds (enough time for DOM to settle)
                if (chatLoadTimeout) clearTimeout(chatLoadTimeout);
                chatLoadTimeout = setTimeout(() => {
                    isChatLoading = false;
                    console.log('PersonaSync AI: [WhatsApp] Chat hydration complete. Ready for new messages.');
                }, 2000);
            }

            // Always track/log the message
            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'whatsapp',
                    contact: activeContact || data.sender || 'Unknown',
                    message: data.text,
                    sender: data.sender,
                    direction: data.isOutgoing ? 'outgoing' : 'incoming',
                    isOutgoing: data.isOutgoing,
                    timestamp: data.timestamp
                }
            });

            chrome.runtime.sendMessage({
                type: 'CONTACT_DETECTED',
                data: { platform: 'whatsapp', contactName: activeContact || 'Unknown' }
            });

            // CRITICAL: Do not reply if we are just loading the chat (history render)
            if (isChatLoading) {
                console.log('PersonaSync AI: [WhatsApp] Ignoring message during chat load (history prevention)');
                return;
            }

            if (!data.isOutgoing) {
                const mgr = window.PersonaSyncSuggestionManager;
                if (mgr) {
                    const contact = activeContact || data.sender || 'Unknown';
                    console.log('PersonaSync AI: [WhatsApp] New message detected, requesting suggestion');
                    mgr.requestSuggestion({ ...data, contact, conversationId: contact, incomingMessage: data.text });
                }
            }
        }
    });

    const WhatsAppSender = {
        async sendMessage(message) {
            console.log('PersonaSync AI: [WhatsApp] Automated delivery sequence started...');
            try {
                const root = document.body || document.documentElement;

                // 1. Find the compose box with multiple fallbacks
                const inputSelectors = WHATSAPP_CONFIG.selectors.input.split(',').map(s => s.trim());
                let input = null;
                for (const sel of inputSelectors) {
                    const els = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    const filtered = els.filter(el =>
                        el.isContentEditable &&
                        !el.closest?.('header') &&
                        !el.closest?.('[data-testid="chat-list-search"]') &&
                        !el.closest?.('[data-testid="chat-list"]') &&
                        !(el.getAttribute?.('placeholder') || '').toLowerCase().includes('search') &&
                        !(el.getAttribute?.('data-testid') || '').toLowerCase().includes('search') &&
                        !(el.getAttribute?.('aria-label') || '').toLowerCase().includes('search') &&
                        !el.closest?.('[role="search"]')
                    );
                    if (filtered.length > 0) {
                        input = filtered[0];
                        break;
                    }
                }

                if (!input) {
                    console.log('PersonaSync AI: [WhatsApp] Standard input search failed. Attempting deep discovery...');
                    const allEditables = window.PersonaSyncObserver?.querySelectorAllDeep?.('[contenteditable="true"]', root) || [];
                    input = allEditables.find(el => {
                        const isSearch = (el.getAttribute('placeholder') || '').toLowerCase().includes('search') ||
                            (el.getAttribute('data-testid') || '').toLowerCase().includes('search') ||
                            (el.getAttribute('aria-label') || '').toLowerCase().includes('search');
                        const isHeader = el.closest('header');
                        const inFooter = el.closest('footer') || el.closest('[data-testid="footer"]');
                        const inSearchContainer = el.closest('[data-testid="chat-list-search"]') ||
                            el.closest('[data-testid="chat-list"]') ||
                            el.closest('[role="search"]');
                        return !isSearch && !isHeader && !inSearchContainer && (inFooter || el.getAttribute('role') === 'textbox');
                    });
                }

                if (!input) {
                    console.error('PersonaSync AI: [WhatsApp] CRITICAL - Could not find the active compose box.');
                    return false;
                }

                console.log('PersonaSync AI: [WhatsApp] Found input. Requesting focus and selection reset...');
                input.focus();

                // 2. Clear existing text and reset selection for clean injection
                const selection = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(input);
                selection.removeAllRanges();
                selection.addRange(range);

                // 3. Inject text using the most compatible method for Lexical/React editors
                console.log('PersonaSync AI: [WhatsApp] Attempting Lexical-compatible injection...');
                let injectSuccess = false;

                if (window.PersonaSyncDOMSimulator) {
                    // Use DOM Simulator which handles execCommand + InputEvent sequence
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });
                    injectSuccess = true;
                } else {
                    // Fallback manual sequence - robust clearing first
                    document.execCommand('selectAll', false, null);
                    document.execCommand('delete', false, null);

                    // Attempt primary injection
                    injectSuccess = document.execCommand('insertText', false, message);

                    // Wait for React/Lexical to process the command
                    await new Promise(r => setTimeout(r, 50));

                    // Verify if it latched
                    const currentText = (input.textContent || '').trim();
                    if (!injectSuccess || currentText.length === 0 || currentText !== message.trim()) {
                        console.warn('PersonaSync AI: [WhatsApp] Primary injection failed or partial. Using fallback...');

                        // Clear again to be safe
                        input.textContent = '';

                        // Force update
                        input.textContent = message;
                        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: message, bubbles: true }));
                    }
                }

                // Verify content "latched"
                // Verification and stabilization
                await new Promise(r => setTimeout(r, 500));

                const finalCheck = (input.textContent || input.innerText || '').trim();
                console.log(`PersonaSync AI: [WhatsApp] Final content verification: "${finalCheck.substring(0, 20)}..."`);

                // 4. Stabilize and find send control
                await new Promise(r => setTimeout(r, 800));

                const btnSelectors = WHATSAPP_CONFIG.selectors.sendBtn.split(',').map(s => s.trim());
                let sendBtn = null;
                for (const sel of btnSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        // Find most likely candidate (v2: added icon-based check)
                        sendBtn = found.find(b =>
                            b.getAttribute('data-testid') === 'compose-btn-send' ||
                            b.querySelector('[data-icon="send"]') ||
                            (b.getAttribute('aria-label') || '').toLowerCase().includes('send')
                        ) || found[0];
                        break;
                    }
                }

                if (sendBtn) {
                    console.log('PersonaSync AI: [WhatsApp] Send control detected. Triggering multi-event click...');
                    const eventOpts = { bubbles: true, cancelable: true, view: window };
                    sendBtn.dispatchEvent(new MouseEvent('mousedown', eventOpts));
                    sendBtn.click();
                    sendBtn.dispatchEvent(new MouseEvent('mouseup', eventOpts));
                    return true;
                }

                // 5. Final fallback: Simulation of Enter key with hardware event flags
                console.log('PersonaSync AI: [WhatsApp] Send button unreachable. Simulating hardware Enter...');
                if (window.PersonaSyncDOMSimulator) {
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                } else {
                    const enterOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true };
                    input.dispatchEvent(new KeyboardEvent('keydown', enterOpts));
                    input.dispatchEvent(new KeyboardEvent('keyup', enterOpts));
                }

                return true;
            } catch (error) {
                console.error('PersonaSync AI: [WhatsApp] Automated delivery CRITICAL FAILURE:', error);
                return false;
            }
        }
    };

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'whatsapp') {
            WhatsAppSender.sendMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(err => sendResponse({ success: false, error: err.message }));
            return true;
        }
    });

    const start = () => {
        if (!window.location.hostname.includes('whatsapp.com')) return;

        if (!window.PersonaSyncMessageObserver || !window.PersonaSyncObserver) {
            setTimeout(start, 500);
            return;
        }

        try {
            observer.startObserving();
            console.log('PersonaSync AI: [WhatsApp] Intelligence layer stabilized');

            // Initial contact check
            setTimeout(() => {
                const contact = getActiveContact();
                if (contact) {
                    chrome.runtime.sendMessage({
                        type: 'CONTACT_DETECTED',
                        data: { platform: 'whatsapp', contactName: contact }
                    });
                }
            }, DETECTION_DELAY);

        } catch (err) {
            setTimeout(start, 2000);
        }
    };

    if (document.readyState === 'complete') {
        setTimeout(start, 500);
    } else {
        window.addEventListener('load', start);
    }
})();
