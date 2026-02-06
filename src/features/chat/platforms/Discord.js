/**
 * Discord Platform Implementation
 */

(function () {
    'use strict';

    const DISCORD_CONFIG = {
        platform: 'discord',
        selectors: {
            messageItem: '[class*="message_"]',
            input: '[role="textbox"]'
        },
        parser: (node) => {
            const content = node.querySelector('[class*="messageContent_"]');
            if (!content) return null;

            const isOutgoing = !!node.querySelector('[class*="isSending_"]');
            const text = content.textContent;
            const sender = node.querySelector('[class*="username_"]')?.textContent || 'Unknown';

            return { text, sender, isOutgoing, timestamp: Date.now() };
        }
    };

    const observer = new window.PersonaSyncMessageObserver({
        ...DISCORD_CONFIG,
        onMessage: (data) => {
            console.log('Discord message detected:', data);
            window.PersonaSyncSuggestionManager?.requestSuggestion(data);
        }
    });

    if (window.location.hostname.includes('discord.com')) {
        observer.startObserving();
    }
})();
