/**
 * WhatsApp Platform Implementation
 * Auto-reply and train on messages when activated
 */

(function () {
    'use strict';

    function findAllInShadow(selector, root) {
        if (!root) return [];
        let r = Array.from(root.querySelectorAll(selector));
        root.querySelectorAll('*').forEach(el => {
            if (el.shadowRoot) r = r.concat(findAllInShadow(selector, el.shadowRoot));
        });
        try {
            root.querySelectorAll('iframe').forEach(iframe => {
                try {
                    if (iframe.contentDocument) r = r.concat(findAllInShadow(selector, iframe.contentDocument.body || iframe.contentDocument));
                } catch (e) { /* cross-origin */ }
            });
        } catch (e) { /* ignore */ }
        return r;
    }

    function getActiveContact() {
        const header = document.querySelector('header');
        if (!header) return null;
        const nameEl = header.querySelector('[title]');
        return nameEl ? nameEl.getAttribute('title') : null;
    }

    const WHATSAPP_SELECTORS = ['[data-pre-plain-text]', '[data-testid="msg-container"]', '[data-testid="msg-cell"]', '.copyable-text', '[class*="copyable-text"]', 'div[role="row"][data-id]'];

    const WHATSAPP_CONFIG = {
        platform: 'whatsapp',
        pollInterval: 2000,
        selectors: {
            messageItem: WHATSAPP_SELECTORS.join(', '),
            input: '[data-testid="conversation-compose-box-input"], div[contenteditable="true"][role="textbox"], div[contenteditable="true"], p[class*="selectable-text"][contenteditable], div[contenteditable="true"][data-tab="10"]',
            sendBtn: '[data-testid="compose-btn-send"], button[aria-label*="Send"], span[data-icon="send"]'
        },
        parser: (node) => {
            if (node.closest?.('[contenteditable="true"]') || node.closest?.('footer')) return null;
            const metaNode = node.classList?.contains?.('copyable-text') || node.getAttribute?.('data-pre-plain-text')
                ? node : (node.querySelector('.copyable-text') || node.querySelector('[class*="copyable-text"]'));
            const textNode = metaNode?.querySelector?.('span') ||
                node.querySelector('.copyable-text span') ||
                node.querySelector('.selectable-text span') ||
                node.querySelector('[class*="selectable-text"] span') ||
                node.querySelector('[class*="selectable-text"]') ||
                node.querySelector('span[data-lexical-text="true"]');
            const fallbackText = node.querySelector('span[dir="ltr"]') || node.querySelector('span[dir="auto"]') || node.querySelector('span');

            const el = textNode || fallbackText || (metaNode && metaNode !== node ? metaNode : null);
            const text = (el?.textContent || node.textContent || '').trim();
            if (!text || text.length === 0) return null;

            const isOutgoing = node.classList?.contains?.('message-out') ||
                node.closest?.('[class*="message-out"]') ||
                node.getAttribute?.('data-id')?.includes?.('true');

            let sender = 'Unknown';
            const prePlain = metaNode?.getAttribute?.('data-pre-plain-text');
            if (prePlain) sender = prePlain.split(']')?.[1]?.trim()?.replace(':', '') || 'Unknown';
            if (sender === 'Unknown' && isOutgoing) sender = 'Me';

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const recentMessages = new Map();
    const dedupeKey = (text, ts) => (text || '').trim().substring(0, 80) + '|' + Math.floor((ts || Date.now()) / 8000);

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: (data) => {
            const contact = getActiveContact() || data.sender || 'Unknown';
            const key = dedupeKey(data.text, data.timestamp);
            if (recentMessages.has(key)) return;
            recentMessages.set(key, true);
            setTimeout(() => recentMessages.delete(key), 20000);

            const conversationId = contact;
            const fullData = { ...data, contact, conversationId, incomingMessage: data.text };

            chrome.runtime.sendMessage({
                type: 'MESSAGE_DETECTED',
                data: {
                    platform: 'whatsapp',
                    contact: conversationId,
                    message: data.text,
                    sender: data.sender,
                    direction: data.isOutgoing ? 'outgoing' : 'incoming',
                    isOutgoing: data.isOutgoing,
                    timestamp: data.timestamp
                }
            });

            chrome.runtime.sendMessage({ type: 'CONTACT_DETECTED', data: { platform: 'whatsapp', contactName: contact } });

            if (!data.isOutgoing) {
                const mgr = window.PersonaSyncSuggestionManager;
                if (mgr) {
                    console.log('PersonaSync AI: Requesting suggestion for incoming:', data.text?.substring(0, 30));
                    mgr.requestSuggestion(fullData);
                } else {
                    console.warn('PersonaSync AI: SuggestionManager not available');
                }
            }
        }
    });

    // Message sending functionality - MUST target compose box, NOT search bar
    function isSearchInput(el) {
        const placeholder = (el.getAttribute?.('placeholder') || el.getAttribute?.('data-placeholder') || '').toLowerCase();
        const ariaLabel = (el.getAttribute?.('aria-label') || '').toLowerCase();
        if (placeholder.includes('search') || ariaLabel.includes('search')) return true;
        if (el.closest?.('[data-testid="chat-list-search"]') || el.closest?.('[data-icon="search"]')) return true;
        return false;
    }

    function findInput(root) {
        const inputSelectors = WHATSAPP_CONFIG.selectors.input.split(', ').map(s => s.trim());
        for (const sel of inputSelectors) {
            const found = findAllInShadow(sel, root);
            const editable = found.filter(el =>
                el.isContentEditable && el.getAttribute?.('contenteditable') === 'true'
                && !el.closest?.('[data-pre-plain-text]')
                && !isSearchInput(el)
            );
            // Prefer compose box in footer / #main (right panel), NEVER search bar
            const input = editable.find(el => el.closest?.('footer')) ||
                editable.find(el => el.closest?.('#main')) ||
                editable.find(el => el.closest?.('[data-testid="conversation-compose-box"]')) ||
                editable.find(el => el.closest?.('[class*="compose"]')) ||
                editable.find(el => el.closest?.('.copyable-area')) ||
                editable.find(el => !el.closest?.('[data-testid="chat-list"]'));
            if (input) return input;
        }
        return null;
    }

    function findSendButton(root) {
        const btnSelectors = WHATSAPP_CONFIG.selectors.sendBtn.split(', ').map(s => s.trim());
        for (const sel of btnSelectors) {
            const found = findAllInShadow(sel, root);
            if (found.length > 0) return found[0];
        }
        return null;
    }

    const WhatsAppSender = {
        async sendMessage(message) {
            try {
                const root = document.body || document.documentElement;
                const input = findInput(root) || document.querySelector(WHATSAPP_CONFIG.selectors.input);

                if (!input) {
                    console.error('PersonaSync AI: WhatsApp input not found');
                    return false;
                }

                input.focus();
                const dt = new DataTransfer();
                dt.setData('text/plain', message);
                const pasteEvt = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true });
                const pasted = input.dispatchEvent(pasteEvt);
                if (!pasted || (input.textContent || '').trim().length === 0) {
                    if (window.PersonaSyncDOMSimulator) {
                        await window.PersonaSyncDOMSimulator.typeHumanLike(input, message);
                    } else {
                        input.textContent = message;
                        input.dispatchEvent(new InputEvent('input', { data: message, bubbles: true }));
                    }
                }

                await new Promise(r => setTimeout(r, 400));
                const sendBtn = findSendButton(root) || document.querySelector(WHATSAPP_CONFIG.selectors.sendBtn);
                if (sendBtn) {
                    sendBtn.click();
                    console.log('PersonaSync AI: WhatsApp message sent');
                    return true;
                }
                if (window.PersonaSyncDOMSimulator) {
                    window.PersonaSyncDOMSimulator.simulateEnter(input);
                } else {
                    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
                }
                console.log('PersonaSync AI: WhatsApp message sent via Enter');
                return true;
            } catch (error) {
                console.error('PersonaSync AI: Error sending WhatsApp message:', error);
                return false;
            }
        }
    };

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'SEND_MESSAGE' && message.data.platform === 'whatsapp') {
            WhatsAppSender.sendMessage(message.data.message)
                .then(success => {
                    if (success) sendResponse({ success: true });
                    else setTimeout(() => sendResponse({ success: false }), 150);
                })
                .catch(error => setTimeout(() => sendResponse({ success: false, error: error.message }), 150));
            return true;
        }
    });

    function scanWhatsAppMessages(root) {
        const seen = new WeakSet();
        const results = [];
        WHATSAPP_SELECTORS.forEach(sel => {
            try {
                findAllInShadow(sel, root).forEach(node => {
                    if (node?.isConnected && !seen.has(node)) {
                        seen.add(node);
                        results.push(node);
                    }
                });
            } catch (e) { /* ignore */ }
        });
        return results;
    }

    WHATSAPP_CONFIG.scanFn = scanWhatsAppMessages;

    if (window.location.hostname.includes('whatsapp.com')) {
        console.log('PersonaSync AI: Initializing WhatsApp platform');
        const start = () => {
            try {
                observer.startObserving();
            } catch (err) {
                console.error('PersonaSync AI: WhatsApp observer failed, retrying in 500ms:', err);
                setTimeout(start, 500);
            }
        };
        const runDiscovery = () => {
            const root = document.body || document.documentElement;
            const sel = ['[data-testid="msg-container"]', '[data-testid="msg-cell"]', '[data-pre-plain-text]', '.copyable-text', '[class*="copyable-text"]', 'div[role="row"]'];
            const counts = {};
            sel.forEach(s => { counts[s] = findAllInShadow(s, root).length; });
            if (Object.values(counts).some(v => v > 0)) {
                console.log('PersonaSync AI: [Discovery] Selectors found:', JSON.stringify(counts));
            }
        };
        if (document.readyState === 'complete') {
            setTimeout(start, 200);
            setTimeout(runDiscovery, 3000);
        } else {
            window.addEventListener('load', () => { setTimeout(start, 200); setTimeout(runDiscovery, 3000); });
        }
    }
})();
