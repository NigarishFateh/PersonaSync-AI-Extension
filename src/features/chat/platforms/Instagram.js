/**
 * Instagram Platform Implementation
 */

(function () {
    'use strict';

    const INSTAGRAM_CONFIG = {
        platform: 'instagram',
        selectors: {
            messageItem: '[role="row"]',
            input: '[placeholder="Message..."]'
        },
        parser: (node) => {
            const textNode = node.querySelector('span[dir="auto"]');
            if (!textNode) return null;

            const isOutgoing = node.style.justifyContent === 'flex-end';
            const text = textNode.textContent;

            return { text, sender: isOutgoing ? 'Me' : 'Them', isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...INSTAGRAM_CONFIG,
        onMessage: (data) => {
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
        }
    });

    if (window.location.hostname.includes('instagram.com')) {
        observer.startObserving();
    }
})();
