/**
 * WhatsApp Platform Implementation - Enhanced Resilience v2.3
 * Focus: Lexical structure discovery and robust parsing
 */

(function () {
    'use strict';

    // Fallback: Load PersonaSyncObserver if not already loaded (Manifest V3 bug workaround)
    if (!window.PersonaSyncObserver) {
        console.warn('PersonaSync AI: [WhatsApp] Observer missing - loading fallback');
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('src/infrastructure/dom/MutationObserver.js');
        document.head.appendChild(script);
    }

    // Performance and stability constants
    // Performance and stability constants
    const DETECTION_DELAY = 1000;
    const POLL_INTERVAL = 1000;
    const DEDUPE_TIMEOUT = 10000;

    // State tracking
    let currentContact = null;
    let isChatLoading = false;
    let chatLoadTimeout = null;
    let pendingQueue = []; // Queue for messages arriving during hydration

    console.log('PersonaSync AI: [WhatsApp] Intelligence Layer Active');

    // Cache last valid contact to prevent flapping
    let lastKnownContact = null;

    function getActiveContact() {
        if (!window.PersonaSyncObserver) return lastKnownContact;

        // Enhanced header detection for new WhatsApp UI
        const selectors = [
            '#main header',
            'header',
            '[data-testid="conversation-panel-header"]',
            'div[data-testid="chat-header"]'
        ];

        let header = null;
        for (const sel of selectors) {
            header = window.PersonaSyncObserver.querySelectorDeep(sel);
            if (header) break;
        }

        if (!header) return lastKnownContact;

        // Title detection - Prioritized list
        const titleNode = header.querySelector('[data-testid="conversation-info-header-chat-title"]') ||
            header.querySelector('[data-testid="contact-name"]') ||
            header.querySelector('span[title].copyable-text') ||
            header.querySelector('.copyable-text[title]') ||
            header.querySelector('span[dir="auto"][title]') ||
            header.querySelector('[title]');

        if (titleNode) {
            const title = titleNode.getAttribute('title') || titleNode.textContent;
            // Filter out generic titles and tooltips
            const ignoredTitles = [
                'WhatsApp', 'Status', 'Chats', 'Contact info',
                'click here for contact info', 'Profile photo', 'Search'
            ];

            if (title && title.trim() && !ignoredTitles.some(t => title.trim().toLowerCase().includes(t.toLowerCase()))) {
                lastKnownContact = title.trim();
                return lastKnownContact;
            }
        }

        return lastKnownContact;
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
            // FIXED: Do NOT use node.textContent blindly as it captures metadata (time, checks, etc.)
            let text = (textNode?.textContent || '').trim();

            // v1.2: Strip trailing timestamps which cause hash drift (e.g. "Hello 8:00 PM" -> "Hello")
            text = text.replace(/\s+\d{1,2}:\d{2}\s?(AM|PM)?$/i, '');
            text = text.replace(/\s+\d{1,2}:\d{2}$/, '');

            // v1.1: Clean text from embedded system placeholders (common on WA Web)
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

            // If text is empty, it might be an emoji-only message or stickers
            if (!processedText) {
                const img = node.querySelector('img[alt]');
                if (img) text = img.alt; // Capture emoji alt text
                else return null; // No usable content
            } else {
                text = processedText;
            }

            // Skip common non-message strings (status indicators, time, media placeholders, etc.)
            const systemPatterns = [
                /^\d{1,2}:\d{2}\s?(AM|PM)?$/i,  // Time stamps
                /^<.*omitted.*>$/i,             // Catch all media omitted variants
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

            // Check if this looks like a system message
            const isSystemMessage = systemPatterns.some(pattern => pattern.test(text));
            if (isSystemMessage) return null;

            // Determine direction - WhatsApp usually uses specific classes or data attributes
            const isOutgoing = node.classList?.contains?.('message-out') ||
                node.closest?.('.message-out') ||
                node.closest?.('[data-testid="msg-container-out"]') ||
                node.getAttribute?.('data-id')?.includes?.('true');

            // Extraction of WhatsApp unique message ID
            let messageId = node.getAttribute?.('data-id') ||
                node.closest('[data-id]')?.getAttribute('data-id') ||
                node.getAttribute?.('data-testid') ||
                node.closest('[data-testid]')?.getAttribute('data-testid');

            // FIX: Ignore unstable IDs containing @lid (Link Device ID?) which rotate and cause loops
            if (messageId && messageId.includes('@lid')) {
                // console.warn('PersonaSync AI: [WhatsApp] Ignoring unstable @lid message ID:', messageId);
                messageId = null;
            }

            if (!messageId) {
                // Warning: Without ID, we rely on content hash which drifts with time
                // console.warn('PersonaSync AI: [WhatsApp] Message ID missing, using fallback hash');
            }

            // Determine sender
            let sender = 'Unknown';
            // Look down, on self, AND UP (closest) for the metadata
            const metaNode = node.querySelector('[data-pre-plain-text]') ||
                (node.getAttribute?.('data-pre-plain-text') ? node : null) ||
                node.closest?.('[data-pre-plain-text]');

            if (metaNode) {
                const rawPre = metaNode.getAttribute('data-pre-plain-text') || '';
                // Format: "[10:30, 1/1/2024] Sender Name: "
                const closingBracket = rawPre.indexOf(']');
                if (closingBracket !== -1) {
                    let extracted = rawPre.substring(closingBracket + 1).trim();
                    if (extracted.endsWith(':')) {
                        extracted = extracted.slice(0, -1).trim();
                    }
                    if (extracted) sender = extracted;
                }
            }

            // Fallback for outgoing messages if sender is still unknown
            // (isOutgoing might be determined via class/data-id above)
            if (sender === 'Unknown' && isOutgoing) {
                sender = 'You';
            }

            // Override isOutgoing if data-id explicitly marks it
            if (messageId && messageId.includes && messageId.includes('true')) {
                // WhatsApp Web uses true_<jid>_<id> for outgoing
                // isOutgoing = true; // Use calculated value but trust ID format if present
            }

            return { text, sender, isOutgoing, messageId, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: async (data) => {
            const activeContact = getActiveContact();
            const node = data.element;

            // diagnostic log
            // console.log(`PersonaSync AI: [WhatsApp] Detected: "${data.text?.substring(0, 15)}..." (Out: ${data.isOutgoing}, ID: ${data.messageId}, Bulk: ${data.bulkMode}, Last: ${data.isLastInBatch})`);

            // 1. Bulk View Mapping: Resolve identity from sidebar if needed
            let conversationId = activeContact;

            // Guard against missing node (though fixed in Observer, extra safety is good)
            const isInMainChat = node && node.closest ? !!node.closest('#main') : false;

            if (!isInMainChat) {
                const row = node.closest('[data-testid="list-item-container"]') ||
                    node.closest('div[role="listitem"]');
                if (row) {
                    const titleEl = row.querySelector('[title]');
                    if (titleEl) conversationId = titleEl.getAttribute('title');
                }
                // If we can't resolve the contact for a sidebar message, skip it for reply trigger
                if (!conversationId || conversationId === activeContact) return;
            }

            const messageContact = conversationId || 'Unknown';

            // 3. Detect chat switches and enter hydration lock
            if (activeContact && activeContact !== currentContact) {
                console.log(`PersonaSync AI: [WhatsApp] Chat session switched [${currentContact}] -> [${activeContact}]`);
                currentContact = activeContact;
                isChatLoading = true;
                pendingQueue = []; // Reset queue

                if (chatLoadTimeout) clearTimeout(chatLoadTimeout);
                chatLoadTimeout = setTimeout(() => {
                    isChatLoading = false;
                    console.log('PersonaSync AI: [WhatsApp] Chat hydration complete for: ' + activeContact);

                    // Process any queued messages - strictly the LATEST incoming one to avoid checking history
                    if (pendingQueue && pendingQueue.length > 0) {
                        const lastIncoming = pendingQueue
                            .filter(m => !m.isOutgoing)
                            .pop(); // Get last added

                        if (lastIncoming) {
                            console.log('PersonaSync AI: [WhatsApp] Processing caught-up message from hydration:', lastIncoming.text?.substring(0, 20));
                            // Re-inject into onMessage logic by bypassing lock check (recursive call won't work easily here due to scope, so we extract logic or just invoke suggestion)
                            const mgr = window.PersonaSyncSuggestionManager;
                            if (mgr) {
                                mgr.requestSuggestion({
                                    ...lastIncoming,
                                    contact: activeContact,
                                    conversationId: activeContact,
                                    incomingMessage: lastIncoming.text
                                });
                            }
                        }
                        pendingQueue = [];
                    }
                }, 1000); // Reduced from 2500ms to 1000ms for faster response
            }

            // 4. Persistence (Awaited for thread integrity)
            await new Promise(resolve => {
                chrome.runtime.sendMessage({
                    type: 'MESSAGE_DETECTED',
                    data: {
                        platform: 'whatsapp',
                        contact: messageContact,
                        message: data.text,
                        sender: data.sender,
                        direction: data.isOutgoing ? 'outgoing' : 'incoming',
                        isOutgoing: data.isOutgoing,
                        timestamp: data.timestamp
                    }
                }, (response) => {
                    resolve();
                });
            });

            chrome.runtime.sendMessage({
                type: 'CONTACT_DETECTED',
                data: { platform: 'whatsapp', contactName: messageContact }
            });

            // 5. Reply Logic Guardrails
            if (isChatLoading && isInMainChat) {
                // ...
            }

            if (messageContact === 'Unknown' || messageContact === 'WhatsApp') {
                return;
            }

            if (!data.isOutgoing) {
                // Bulk History Guard:
                if (data.bulkMode) {
                    const isRecent = (Date.now() - data.timestamp) < 18000000; // 5 hours in ms

                    // console.log(`PersonaSync AI: [WhatsApp] Bulk processing check. Last: ${data.isLastInBatch}, Recent: ${isRecent}`);

                    if (!data.isLastInBatch || !isRecent) {
                        return;
                    }
                    console.log('PersonaSync AI: [WhatsApp] Reducing bulk batch to single recent message for reply consideration.');
                }

                const mgr = window.PersonaSyncSuggestionManager;
                if (mgr) {
                    console.log(`PersonaSync AI: [WhatsApp] Requesting suggestion for [${messageContact}]`);
                    mgr.requestSuggestion({
                        ...data,
                        contact: messageContact,
                        conversationId: messageContact,
                        incomingMessage: data.text
                    });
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
                // 1. Find the compose box with multiple fallbacks
                const inputSelectors = Array.isArray(WHATSAPP_CONFIG.selectors.input)
                    ? WHATSAPP_CONFIG.selectors.input
                    : WHATSAPP_CONFIG.selectors.input.split(',').map(s => s.trim());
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
                    const footers = window.PersonaSyncObserver?.querySelectorAllDeep?.('footer', root) || [];
                    for (const footer of footers) {
                        const editable = footer.querySelector('[contenteditable="true"]');
                        if (editable) {
                            input = editable;
                            break;
                        }
                    }
                }

                if (!input) {
                    console.error('PersonaSync AI: [WhatsApp] CRITICAL - Active compose box not found in footer.');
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
                    const simResult = await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });
                    injectSuccess = simResult !== false;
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
                await new Promise(r => setTimeout(r, 600));

                const finalCheck = (input.textContent || input.innerText || '').trim();
                console.log(`PersonaSync AI: [WhatsApp] Final content verification: "${finalCheck.substring(0, 20)}..."`);

                // 4. Stabilize and find send control
                await new Promise(r => setTimeout(r, 800));

                const btnSelectors = [
                    '[data-testid="compose-btn-send"]',
                    '[data-testid="send"]',
                    '[aria-label="Send"]',
                    'span[data-icon="send"]',
                    'button span[data-icon="send"]',
                    'div[role="button"][aria-label="Send"]',
                    'button[aria-label="Send"]'
                ];

                let sendBtn = null;

                // Strategy A: Global search using selectors
                for (const sel of btnSelectors) {
                    const found = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    if (found.length > 0) {
                        // Find most likely candidate (prioritize ones with icons)
                        sendBtn = found.find(b =>
                            b.getAttribute('data-testid') === 'compose-btn-send' ||
                            b.querySelector('[data-icon="send"]') ||
                            (b.getAttribute('aria-label') || '').toLowerCase() === 'send'
                        ) || found[0];

                        if (sendBtn) {
                            console.log(`PersonaSync AI: [WhatsApp] Found send button via selector: ${sel}`);
                            break;
                        }
                    }
                }

                // Strategy B: Proximity search from input (Footer traversal)
                if (!sendBtn && input) {
                    console.log('PersonaSync AI: [WhatsApp] Selector search failed. Attempting proximity search...');
                    // Walk up to the footer container
                    const footer = input.closest('footer') || input.closest('[data-testid="footer"]');
                    if (footer) {
                        // The send button is usually the last button-like element in the footer
                        const buttons = Array.from(footer.querySelectorAll('button, div[role="button"]'));
                        // Filter for likely candidates (not attachment menu, not emoji)
                        const candidates = buttons.filter(b => {
                            const label = (b.getAttribute('aria-label') || '').toLowerCase();
                            const testId = (b.getAttribute('data-testid') || '').toLowerCase();
                            return !label.includes('attach') && !label.includes('emoji') &&
                                !testId.includes('attach') && !testId.includes('emoji');
                        });

                        // Valid send button appears only when text is typed. It usually replaces the mic.
                        if (candidates.length > 0) {
                            sendBtn = candidates[candidates.length - 1]; // Assume last button is send/mic
                            console.log('PersonaSync AI: [WhatsApp] Found send button via proximity (last footer button)');
                        }
                    }
                }

                if (sendBtn) {
                    console.log('PersonaSync AI: [WhatsApp] Send control detected. Triggering multi-event click...');

                    // Final preparation for the click: Ensure focus is correct
                    input.focus();

                    const eventOpts = { bubbles: true, cancelable: true, view: window };

                    // Comprehensive click sequence to satisfy React/Lexical listeners
                    sendBtn.dispatchEvent(new MouseEvent('mouseover', eventOpts));
                    sendBtn.dispatchEvent(new MouseEvent('mousedown', eventOpts));
                    sendBtn.dispatchEvent(new PointerEvent('pointerdown', { ...eventOpts, pointerType: 'mouse' }));

                    sendBtn.click();

                    sendBtn.dispatchEvent(new MouseEvent('mouseup', eventOpts));
                    sendBtn.dispatchEvent(new PointerEvent('pointerup', { ...eventOpts, pointerType: 'mouse' }));

                    // Wait to see if it sent (usually input clears if successful)
                    await new Promise(r => setTimeout(r, 300));
                    if ((input.textContent || '').trim().length === 0) return true;
                }

                // 5. Final fallback: Simulation of Enter key with hardware event flags
                console.log('PersonaSync AI: [WhatsApp] Send button fallback or verification failed. Simulating hardware Enter...');
                if (window.PersonaSyncDOMSimulator) {
                    return window.PersonaSyncDOMSimulator.simulateEnter(input);
                } else {
                    const enterOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true, cancelable: true };
                    input.dispatchEvent(new KeyboardEvent('keydown', enterOpts));
                    input.dispatchEvent(new KeyboardEvent('keypress', enterOpts));
                    input.dispatchEvent(new KeyboardEvent('keyup', enterOpts));
                    return true;
                }
            } catch (error) {
                console.error('PersonaSync AI: [WhatsApp] Automated delivery CRITICAL FAILURE:', error);
                return false;
            }
        },

        async insertMessage(message) {
            console.log('PersonaSync AI: [WhatsApp] Inserting draft message...');
            try {
                const root = document.body || document.documentElement;
                // Reuse sendMessage's robust input finding logic (simplified here for brevity as we are in the same object)
                // We'll just call the first part of sendMessage logic or duplicate the input finding. 
                // Duplicating for safety to ensure independence.

                const inputSelectors = WHATSAPP_CONFIG.selectors.input.split(',').map(s => s.trim());
                let input = null;
                for (const sel of inputSelectors) {
                    const els = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    const filtered = els.filter(el => el.isContentEditable && !el.closest('header')); // minimal filter
                    if (filtered.length > 0) { input = filtered[0]; break; }
                }

                if (!input) {
                    // Fallback search
                    const allEditables = window.PersonaSyncObserver?.querySelectorAllDeep?.('[contenteditable="true"]', root) || [];
                    input = allEditables.find(el => {
                        const inFooter = el.closest('footer') || el.closest('[data-testid="footer"]');
                        return inFooter || el.getAttribute('role') === 'textbox';
                    });
                }

                if (!input) {
                    console.error('PersonaSync AI: [WhatsApp] Could not find input for draft insertion.');
                    return false;
                }

                input.focus();

                // Clear and Insert
                document.execCommand('selectAll', false, null);
                document.execCommand('delete', false, null);

                if (window.PersonaSyncDOMSimulator) {
                    await window.PersonaSyncDOMSimulator.typeHumanLike(input, message, { instant: true });
                } else {
                    document.execCommand('insertText', false, message);
                }

                return true;
            } catch (error) {
                console.error('PersonaSync AI: [WhatsApp] Draft insertion failed:', error);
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
        if (message.type === 'INSERT_MESSAGE' && message.data.platform === 'whatsapp') {
            WhatsAppSender.insertMessage(message.data.message)
                .then(success => sendResponse({ success }))
                .catch(err => sendResponse({ success: false, error: err.message }));
            return true;
        }
        if (message.type === 'GET_VISIBLE_CONTACTS') {
            const contacts = Array.from(document.querySelectorAll('[data-testid="list-item-container"] [title], div[role="listitem"] [title]'))
                .map(el => el.getAttribute('title'))
                .filter(t => t && t !== 'WhatsApp' && t !== 'Status');
            const active = getActiveContact();
            sendResponse({ success: true, contacts: [...new Set(contacts)], active });
        }
    });

    const start = () => {
        if (!window.location.hostname.includes('whatsapp.com')) return;

        if (!window.PersonaSyncMessageObserver || !window.PersonaSyncObserver || !window.PersonaSyncAttachmentUI) {
            setTimeout(start, 500);
            return;
        }

        try {
            observer.startObserving();
            console.log('PersonaSync AI: [WhatsApp] Intelligence layer stabilized');

            // --- Attachment UI Initialization ---
            // --- Attachment UI Initialization ---
            const findAndAttach = () => {
                try {
                    const root = document.getElementById('main') || document.body;

                    // Use config selectors but also try broad contenteditable detection immediately if defined ones fail
                    // Use config selectors but also try broad contenteditable detection immediately if defined ones fail
                    const inputSelectors = Array.isArray(WHATSAPP_CONFIG.selectors.input)
                        ? WHATSAPP_CONFIG.selectors.input
                        : WHATSAPP_CONFIG.selectors.input.split(',').map(s => s.trim());

                    // Attempt to find the input element using the attachment UI helper
                    let el = window.PersonaSyncAttachmentUI.findComposeBox(inputSelectors, root);

                    if (!el) {
                        // Fallback: Manually look for any visible contenteditable in the footer area
                        const footer = document.querySelector('footer');
                        if (footer) {
                            el = footer.querySelector('[contenteditable="true"]');
                        }
                    }

                    if (el) {
                        // Force target the rounded compose-box on WhatsApp
                        // Modern WhatsApp uses data-testid="compose-box" or just a div with specific class structure
                        const capsule = el.closest('[data-testid="compose-box"]') ||
                            el.closest('._ak1l') || // Common obfuscated class for container
                            el.closest('footer > div > div') ||
                            el.parentElement;

                        if (capsule) {
                            window.PersonaSyncAttachmentUI.attach(el, capsule);
                        } else {
                            window.PersonaSyncAttachmentUI.attach(el, el.parentElement);
                        }
                    }
                } catch (err) {
                    console.error('PersonaSync AI: [WhatsApp] Attachment error:', err);
                }
            };

            // Initial and periodic check
            setTimeout(findAndAttach, DETECTION_DELAY);
            setInterval(findAndAttach, 2000);

            // Hook into MutationObserver for instant reaction
            if (window.PersonaSyncObserver?.on) {
                window.PersonaSyncObserver.on('mutation', () => {
                    findAndAttach();
                });
            }
            // ------------------------------------

            // Initial contact check
            setTimeout(() => {
                const contact = getActiveContact();
                if (contact) {
                    chrome.runtime.sendMessage({
                        type: 'CONTACT_DETECTED',
                        data: { platform: 'whatsapp', contactName: contact }
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            // Silently ignore - initial contact detection is not critical
                        }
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
