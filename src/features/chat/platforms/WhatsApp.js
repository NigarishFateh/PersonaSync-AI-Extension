/**
 * WhatsApp Platform Implementation
 */

(function () {
    'use strict';

    const WHATSAPP_CONFIG = {
        platform: 'whatsapp',
        selectors: {
            messageItem: '[data-testid="msg-container"]',
            input: '[data-testid="conversation-compose-box-input"]',
            sendBtn: '[data-testid="compose-btn-send"]'
        },
        parser: (node) => {
            const textNode = node.querySelector('.copyable-text span');
            const metaNode = node.querySelector('.copyable-text');
            if (!textNode || !metaNode) return null;

            const isOutgoing = node.classList.contains('message-out');
            const text = textNode.textContent;
            const sender = metaNode.getAttribute('data-pre-plain-text')?.split(']')?.[1]?.trim()?.replace(':', '') || 'Unknown';

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...WHATSAPP_CONFIG,
        onMessage: (data) => {
            console.log('WhatsApp message detected:', data);
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
        }
    });

    if (window.location.hostname.includes('whatsapp.com')) {
        observer.startObserving();
    }
})();
