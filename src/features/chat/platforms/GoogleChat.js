/**
 * Google Chat Platform Implementation
 */

(function () {
    'use strict';

    const GCHAT_CONFIG = {
        platform: 'google_chat',
        selectors: {
            messageItem: '[role="listitem"]',
            input: '[role="textbox"]'
        },
        parser: (node) => {
            const content = node.querySelector('[data-message-id]');
            if (!content) return null;

            const isOutgoing = !!node.querySelector('[aria-label*="Sent by me"]');
            const text = content.textContent;

            return { text, sender: isOutgoing ? 'Me' : 'Them', isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...GCHAT_CONFIG,
        onMessage: (data) => {
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
        }
    });

    if (window.location.hostname.includes('google.com') && window.location.pathname.includes('chat')) {
        observer.startObserving();
    }
})();
