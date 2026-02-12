/**
 * Platform Detector
 */

(function () {
    'use strict';
    console.log('PersonaSync AI: Platform Detector Script starting...');

    const PLATFORMS = {
        WHATSAPP: 'whatsapp',
        DISCORD: 'discord',
        GOOGLE_CHAT: 'google_chat',
        INSTAGRAM: 'instagram'
    };

    function detectPlatform() {
        const hostname = window.location.hostname.toLowerCase();
        const pathname = window.location.pathname.toLowerCase();

        if (hostname.includes('whatsapp.com')) return PLATFORMS.WHATSAPP;
        if (hostname.includes('discord.com')) return PLATFORMS.DISCORD;
        if (hostname.includes('chat.google.com') || (hostname.includes('mail.google.com') && window.location.hash.includes('chat'))) return PLATFORMS.GOOGLE_CHAT;
        if (hostname.includes('instagram.com') && pathname.startsWith('/direct')) return PLATFORMS.INSTAGRAM;
        return null;
    }

    function getPlatformMetadata(platform) {
        const metadata = { platform, url: window.location.href, timestamp: Date.now() };
        switch (platform) {
            case PLATFORMS.WHATSAPP: metadata.name = 'WhatsApp Web'; metadata.color = '#25D366'; metadata.icon = '💬'; break;
            case PLATFORMS.DISCORD: metadata.name = 'Discord'; metadata.color = '#5865F2'; metadata.icon = '🎮'; break;
            case PLATFORMS.GOOGLE_CHAT: metadata.name = 'Google Chat'; metadata.color = '#34A853'; metadata.icon = '💼'; break;
            case PLATFORMS.INSTAGRAM: metadata.name = 'Instagram Direct'; metadata.color = '#E4405F'; metadata.icon = '📸'; break;
            default: metadata.name = 'Unknown'; metadata.color = '#666666'; metadata.icon = '❓';
        }
        return metadata;
    }

    const currentPlatform = detectPlatform();
    if (currentPlatform) {
        const metadata = getPlatformMetadata(currentPlatform);
        chrome.runtime.sendMessage({ type: 'PLATFORM_DETECTED', data: metadata });
        window.PERSONASYNC_PLATFORM = metadata;
    }

    window.PersonaSyncDetector = {
        PLATFORMS,
        detectPlatform,
        getPlatformMetadata,
        currentPlatform: currentPlatform ? getPlatformMetadata(currentPlatform) : null
    };
})();
