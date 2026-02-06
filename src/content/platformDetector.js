// Platform Detector - Identifies which messaging platform is currently active
// This script runs on all supported platforms

(function () {
    'use strict';

    const PLATFORMS = {
        WHATSAPP: 'whatsapp',
        DISCORD: 'discord',
        GOOGLE_CHAT: 'google_chat',
        INSTAGRAM: 'instagram'
    };

    /**
     * Detects the current platform based on URL and DOM signatures
     * @returns {string|null} Platform identifier or null if not supported
     */
    function detectPlatform() {
        const hostname = window.location.hostname.toLowerCase();
        const pathname = window.location.pathname.toLowerCase();

        // WhatsApp Signature: URL + side pane
        if (hostname.includes('whatsapp.com')) {
            if (document.querySelector('#pane-side') || document.querySelector('[data-testid="chat-list"]')) {
                return PLATFORMS.WHATSAPP;
            }
            return PLATFORMS.WHATSAPP; // Fallback to URL
        }

        // Discord Signature: URL + app container
        else if (hostname.includes('discord.com')) {
            if (document.querySelector('.app-3sdY60') || document.querySelector('[class*="appMount_"]')) {
                return PLATFORMS.DISCORD;
            }
            return PLATFORMS.DISCORD; // Fallback to URL
        }

        // Google Chat Signature: URL + chat workspace
        else if (hostname.includes('chat.google.com') || (hostname.includes('mail.google.com') && window.location.hash.includes('chat'))) {
            return PLATFORMS.GOOGLE_CHAT;
        }

        // Instagram Signature: URL + direct path
        else if (hostname.includes('instagram.com') && pathname.startsWith('/direct')) {
            return PLATFORMS.INSTAGRAM;
        }

        return null;
    }

    /**
     * Gets platform-specific metadata
     * @param {string} platform - Platform identifier
     * @returns {object} Platform metadata
     */
    function getPlatformMetadata(platform) {
        const metadata = {
            platform,
            url: window.location.href,
            timestamp: Date.now()
        };

        switch (platform) {
            case PLATFORMS.WHATSAPP:
                metadata.name = 'WhatsApp Web';
                metadata.color = '#25D366';
                metadata.icon = '💬';
                break;

            case PLATFORMS.DISCORD:
                metadata.name = 'Discord';
                metadata.color = '#5865F2';
                metadata.icon = '🎮';
                break;

            case PLATFORMS.GOOGLE_CHAT:
                metadata.name = 'Google Chat';
                metadata.color = '#34A853';
                metadata.icon = '💼';
                break;

            case PLATFORMS.INSTAGRAM:
                metadata.name = 'Instagram Direct';
                metadata.color = '#E4405F';
                metadata.icon = '📸';
                break;

            default:
                metadata.name = 'Unknown';
                metadata.color = '#666666';
                metadata.icon = '❓';
        }

        return metadata;
    }

    // Initialize platform detection
    const currentPlatform = detectPlatform();

    if (currentPlatform) {
        const metadata = getPlatformMetadata(currentPlatform);

        console.log(`PersonaSync AI: Platform detected - ${metadata.name}`, metadata);

        // Notify background script
        chrome.runtime.sendMessage({
            type: 'PLATFORM_DETECTED',
            data: metadata
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.error('PersonaSync AI: Error sending platform detection', chrome.runtime.lastError);
            } else {
                console.log('PersonaSync AI: Platform detection acknowledged', response);
            }
        });

        // Make platform info available globally for other content scripts
        window.PERSONASYNC_PLATFORM = metadata;
    } else {
        console.warn('PersonaSync AI: Platform not recognized', window.location.href);
    }

    // Export for use by other content scripts
    window.PersonaSyncDetector = {
        PLATFORMS,
        detectPlatform,
        getPlatformMetadata,
        currentPlatform: currentPlatform ? getPlatformMetadata(currentPlatform) : null
    };
})();
