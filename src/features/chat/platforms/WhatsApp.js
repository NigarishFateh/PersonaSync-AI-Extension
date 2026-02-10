/**
 * WhatsApp Platform Implementation - Enhanced Resilience v2.3
 * Focus: Lexical structure discovery and robust parsing
 */

(function () {
    'use strict';

    // Performance and stability constants
    const DETECTION_DELAY = 2000;
    const POLL_INTERVAL = 3000;
    const DEDUPE_TIMEOUT = 10000; // Shorter to allow repeated simple messages

    console.log('PersonaSync AI: [WhatsApp] Intelligence Layer Active');

    function getActiveContact() {
        if (!window.PersonaSyncObserver) return null;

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
                return title.trim();
            }
        }

        return null;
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
            input: '[data-testid="conversation-compose-box-input"], div[contenteditable="true"][role="textbox"], div[contenteditable="true"], p[class*="selectable-text"][contenteditable], div[contenteditable="true"][data-tab="10"]',
            sendBtn: '[data-testid="compose-btn-send"], button[aria-label*="Send"], span[data-icon="send"]'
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

            const text = (textNode?.textContent || node.textContent || '').trim();
            if (!text) return null;

            // Skip common non-message strings (status indicators, time, etc.)
            if (text.length < 1 || /^\d{1,2}:\d{2}\s?(AM|PM)?$/i.test(text)) return null;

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
    const dedupeKey = (text, ts) => (text || '').trim().substring(0, 60) + '|' + Math.floor((ts || Date.now()) / 10000);

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: (data) => {
            const key = dedupeKey(data.text, data.timestamp);
            if (recentMessages.has(key)) return;

            recentMessages.set(key, true);
            setTimeout(() => recentMessages.delete(key), DEDUPE_TIMEOUT);

            const contact = getActiveContact() || data.sender || 'Unknown';

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'whatsapp',
                    contact: contact,
                    message: data.text,
                    sender: data.sender,
                    direction: data.isOutgoing ? 'outgoing' : 'incoming',
                    isOutgoing: data.isOutgoing,
                    timestamp: data.timestamp
                }
            });

            chrome.runtime.sendMessage({
                type: 'CONTACT_DETECTED',
                data: { platform: 'whatsapp', contactName: contact }
            });

            if (!data.isOutgoing) {
                const mgr = window.PersonaSyncSuggestionManager;
                if (mgr) {
                    console.log('PersonaSync AI: [WhatsApp] New message detected, requesting suggestion');
                    mgr.requestSuggestion({ ...data, contact, conversationId: contact, incomingMessage: data.text });
                }
            }
        }
    });

    const WhatsAppSender = {
        async sendMessage(message) {
            console.log('PersonaSync AI: [WhatsApp] Sending automated message...');
            try {
                const root = document.body || document.documentElement;

                // Find input
                const inputSelectors = WHATSAPP_CONFIG.selectors.input.split(',').map(s => s.trim());
                let input = null;
                for (const sel of inputSelectors) {
                    const els = window.PersonaSyncObserver?.querySelectorAllDeep?.(sel, root) || [];
                    const filtered = els.filter(el =>
                        el.isContentEditable &&
                        !el.closest?.('header') &&
                        !(el.getAttribute?.('placeholder') || '').toLowerCase().includes('search')
                    );
                    if (filtered.length > 0) {
                        input = filtered[0];
                        break;
                    }
                }

                if (!input) {
                    console.error('PersonaSync AI: [WhatsApp] Compose box not found or unreachable');
                    return false;
                }

                input.focus();

                // Input methods
                let inputSuccess = false;
                const dt = new DataTransfer();
                dt.setData('text/plain', message);
                const pasteEvt = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
                input.dispatchEvent(pasteEvt);

                if ((input.textContent || '').trim().length > 0) {
                    inputSuccess = true;
                } else {
                    if (window.PersonaSyncDOMSimulator) {
                        await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);
                        inputSuccess = true;
                    } else {
                        input.textContent = message;
                        input.dispatchEvent(new InputEvent('input', { data: message, bubbles: true }));
                        inputSuccess = true;
                    }
                }

                if (!inputSuccess) return false;

                await new Promise(r => setTimeout(r, 1000));

                // Send
                const btnSelectors = WHATSAPP_CONFIG.selectors.sendBtn.split(',').map(s => s.trim());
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
                    return true;
                }

                // Fallback Enter
                if (window.PersonaSyncDOMSimulator) {
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                } else {
                    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
                }

                return true;
            } catch (error) {
                console.error('PersonaSync AI: [WhatsApp] Message delivery failed:', error);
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
