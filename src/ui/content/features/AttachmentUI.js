/**
 * Attachment UI v1.0
 * Handles the visual "attachment" of the AI to the chat input
 */

class AttachmentUI {
    constructor() {
        this.activeInput = null;
        this.badge = null;
        this.powerToggle = null;
        this.currentContext = null;
        this.storageListener = null;
        this.init();
    }

    init() {
        if (document.getElementById('ps-attachment-styles')) return;

        // Import Discord enhanced selectors
        try {
            const discordCssLink = document.createElement('link');
            discordCssLink.rel = 'stylesheet';
            discordCssLink.type = 'text/css';
            discordCssLink.href = chrome.runtime.getURL('src/ui/content/css/discord-enhanced-selectors.css');
            document.head.appendChild(discordCssLink);
        } catch (e) {
            console.warn('PersonaSync AI: Failed to load Discord enhanced CSS:', e);
        }

        const style = document.createElement('style');
        style.id = 'ps-attachment-styles';
        style.textContent = `
            @keyframes ps-shimmer-discord {
                0% { box-shadow: 0 0 0 1px rgba(88, 101, 242, 0.4); }
                50% { box-shadow: 0 0 0 2px rgba(88, 101, 242, 0.9); }
                100% { box-shadow: 0 0 0 1px rgba(88, 101, 242, 0.4); }
            }
            @keyframes ps-shimmer-whatsapp {
                0% { box-shadow: 0 0 0 1px rgba(37, 211, 102, 0.4); }
                50% { box-shadow: 0 0 0 2px rgba(37, 211, 102, 0.9); }
                100% { box-shadow: 0 0 0 1px rgba(37, 211, 102, 0.4); }
            }
            @keyframes ps-shimmer-instagram {
                0% { box-shadow: 0 0 0 1px rgba(228, 64, 95, 0.4); }
                50% { box-shadow: 0 0 0 2px rgba(228, 64, 95, 0.9); }
                100% { box-shadow: 0 0 0 1px rgba(228, 64, 95, 0.4); }
            }
            @keyframes ps-shimmer-googlechat {
                0% { box-shadow: 0 0 0 1px rgba(15, 157, 88, 0.4); }
                50% { box-shadow: 0 0 0 2px rgba(15, 157, 88, 0.9); }
                100% { box-shadow: 0 0 0 1px rgba(15, 157, 88, 0.4); }
            }
            @keyframes ps-border-shimmer {
                0% { box-shadow: 0 0 0 1px rgba(0, 153, 255, 0.6); }
                50% { box-shadow: 0 0 0 2px rgba(0, 195, 255, 1); }
                100% { box-shadow: 0 0 0 1px rgba(0, 153, 255, 0.6); }
            }

            .ps-attached-input {
                animation: ps-border-shimmer 2.5s infinite ease-in-out !important;
                border-radius: inherit; 
                z-index: 10 !important;
                position: relative !important;
                transition: all 0.3s ease;
            }

            /* Platform Specific Highlights */
            .ps-platform-discord.ps-attached-input { animation: ps-shimmer-discord 2.5s infinite ease-in-out !important; }
            .ps-platform-whatsapp.ps-attached-input { animation: ps-shimmer-whatsapp 2.5s infinite ease-in-out !important; }
            .ps-platform-instagram.ps-attached-input { animation: ps-shimmer-instagram 2.5s infinite ease-in-out !important; }
            .ps-platform-googlechat.ps-attached-input { animation: ps-shimmer-googlechat 2.5s infinite ease-in-out !important; }

            /* Badge Colors per Platform */
            .ps-platform-discord .ps-input-badge { border-color: #5865F2 !important; }
            .ps-platform-whatsapp .ps-input-badge { border-color: #25D366 !important; }
            .ps-platform-instagram .ps-input-badge { border-color: #E4405F !important; }
            .ps-platform-googlechat .ps-input-badge { border-color: #0F9D58 !important; }

            .ps-input-badge {
                position: absolute;
                top: -12px;
                right: 12px;
                width: 28px;
                height: 28px;
                background: white;
                border-radius: 50%;
                box-shadow: 0 4px 12px rgba(0,0,0,0.25);
                z-index: 1000;
                display: flex;
                align-items: center;
                justify-content: center;
                border: 2px solid #00C3FF;
                animation: ps-slide-down 0.4s ease;
                cursor: grab;
                pointer-events: auto;
            }

            .ps-power-toggle {
                position: absolute;
                bottom: -8px;
                right: -8px;
                width: 20px;
                height: 20px;
                background: #fff;
                border-radius: 50%;
                border: 1px solid #ddd;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                cursor: pointer;
                color: #94a3b8; /* Default Neutral */
                box-shadow: 0 2px 6px rgba(0,0,0,0.15);
                transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                z-index: 1002;
                user-select: none;
            }

            .ps-power-toggle:active {
                transform: scale(0.85);
            }

            .ps-power-toggle:hover {
                transform: scale(1.1);
            }

            .ps-input-badge:hover {
                transform: scale(1.1);
            }

            .ps-input-badge.ps-dragging {
                cursor: grabbing;
                transform: scale(1.15);
                box-shadow: 0 8px 16px rgba(0,0,0,0.3);
            }

            .ps-input-badge img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                border-radius: 50%;
                user-select: none;
                pointer-events: none;
            }

            @keyframes ps-slide-down {
                from { transform: translateY(-10px) scale(0.8); opacity: 0; }
                to { transform: translateY(0) scale(1); opacity: 1; }
                to { transform: translateY(0) scale(1); opacity: 1; }
            }

            .ps-activity-bubble {
                position: absolute;
                top: 50%;
                left: 100%;
                margin-left: 8px;
                background: #f0f0f5;
                padding: 6px 10px;
                border-radius: 12px;
                display: flex;
                align-items: center;
                gap: 4px;
                opacity: 0;
                transform: translateY(-50%) scale(0.8);
                pointer-events: none;
                transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
                box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                white-space: nowrap;
                z-index: -1;
            }
            
            .ps-activity-bubble.active {
                opacity: 1;
                transform: translateY(-50%) scale(1);
            }

            .ps-activity-dot {
                width: 5px;
                height: 5px;
                background: #8b5cf6;
                border-radius: 50%;
                animation: ps-bounce 1.4s infinite ease-in-out both;
            }

            .ps-activity-dot:nth-child(1) { animation-delay: -0.32s; }
            .ps-activity-dot:nth-child(2) { animation-delay: -0.16s; }

            @keyframes ps-bounce {
                0%, 80%, 100% { transform: scale(0); }
                40% { transform: scale(1); }
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Robust discovery for messaging input fields
     */
    findComposeBox(selectors = [], root = document) {
        // Platform-specific enhanced selectors
        const discordSelectors = [
            'div[role="textbox"][contenteditable="true"]',
            '[data-slate-editor="true"]',
            '[class*="slateTextArea_"] [contenteditable="true"]',
            '[class*="textArea_"] textarea',
            '[class*="chatInput_"] textarea',
            'div[contenteditable="true"][data-testid="chat-input"]',
            'div[contenteditable="true"][aria-label*="Message"]',
            'textarea[placeholder*="Message"]',
            'form[class*="chat_"] textarea',
            'div[class*="channelTextArea_"] textarea',
            'div[class*="form_"] [contenteditable="true"]',
            '[contenteditable="true"]' // Fallback
        ];

        const googleChatSelectors = [
            'div[role="textbox"][contenteditable="true"]',
            '[role="main"] [contenteditable="true"]',
            'div[contenteditable="true"][data-is-input="true"]',
            'div[contenteditable="true"][aria-label*="Message"]',
            'div[contenteditable="true"][placeholder*="Message"]',
            'textarea[role="textbox"]',
            'div[contenteditable="true"]:not([aria-label*="search"])',
            'form[role="form"] [contenteditable="true"]',
            'div[class*="chatInput"] [contenteditable="true"]',
            'div[data-testid*="input"] [contenteditable="true"]'
        ];

        const instagramSelectors = [
            '[placeholder="Message..."]',
            'div[role="textbox"][contenteditable="true"]',
            '[contenteditable="true"][aria-label*="Message"]',
            '[contenteditable="true"][placeholder*="Message"]',
            'textarea[placeholder*="Message"]',
            'div[contenteditable="true"]:not([aria-label*="search"])',
            'form[role="form"] [contenteditable="true"]',
            'div[class*="chatInput"] [contenteditable="true"]',
            'div[data-testid*="input"] [contenteditable="true"]',
            'section[role="main"] [contenteditable="true"]',
            'div[class*="compose"] [contenteditable="true"]'
        ];

        // Detect current platform and use appropriate selectors
        const hostname = window.location.hostname;
        let platformSelectors = [];

        if (hostname.includes('discord.com')) {
            platformSelectors = discordSelectors;
        } else if (hostname.includes('chat.google.com')) {
            platformSelectors = googleChatSelectors;
        } else if (hostname.includes('instagram.com')) {
            platformSelectors = instagramSelectors;
        }

        // Combine provided selectors with platform-specific ones
        const allSelectors = [...platformSelectors, ...selectors];

        // 1. Try provided specific selectors + platform selectors
        for (const sel of allSelectors) {
            const el = this.querySelectorDeep(sel, root);
            if (el) return el;
        }

        // 2. Generic fallback: find ANY contenteditable that's likely a chat input
        const allEditables = this.querySelectorAllDeep('[contenteditable="true"], textarea', root);
        return allEditables.find(el => {
            const isSearch = (el.getAttribute('placeholder') || '').toLowerCase().includes('search') ||
                (el.getAttribute('data-testid') || '').toLowerCase().includes('search') ||
                (el.getAttribute('aria-label') || '').toLowerCase().includes('search') ||
                el.closest('[role="search"]') ||
                el.closest('header');

            // For chat, we usually want things in footers or main areas
            const inChatArea = el.closest('footer') ||
                el.closest('[role="main"]') ||
                el.closest('#main') ||
                el.closest('[class*="chat"]') ||
                el.closest('[class*="channel"]') ||
                el.closest('form') ||
                el.closest('[class*="form_"]');

            // Explicitly exclude sidebars
            const inSidebar = el.closest('#side') ||
                el.closest('[data-testid="chat-list-search"]');

            return !isSearch && inChatArea && !inSidebar;

        });
    }

    querySelectorDeep(selector, root = document) {
        let element = root.querySelector(selector);
        if (element) return element;
        for (const child of root.querySelectorAll('*')) {
            if (child.shadowRoot) {
                element = this.querySelectorDeep(selector, child.shadowRoot);
                if (element) return element;
            }
        }
        return null;
    }

    querySelectorAllDeep(selector, root = document) {
        let results = Array.from(root.querySelectorAll(selector));
        for (const child of root.querySelectorAll('*')) {
            if (child.shadowRoot) {
                results = results.concat(this.querySelectorAllDeep(selector, child.shadowRoot));
            }
        }
        return results;
    }

    /**
     * Finds the best element to apply the highlight to.
     * Often the contenteditable itself is too small or has its own clipping.
     * v1.1: Added border-radius detection for "original border" highlighting.
     */
    findBestContainer(el) {
        if (!el) return null;

        let current = el;
        const screenWidth = window.innerWidth;

        for (let i = 0; i < 7; i++) {
            if (!current.parentElement) break;
            const parent = current.parentElement;
            const style = window.getComputedStyle(parent);

            const borderRadius = parseFloat(style.borderRadius);
            const hasRadius = borderRadius > 10; // WhatsApp/Discord use large radii for the bubble
            const hasBg = style.backgroundColor !== 'transparent' && style.backgroundColor !== 'rgba(0, 0, 0, 0)';

            // Reject full-width bars (they look like stripes)
            const isFullWidth = parent.offsetWidth > (screenWidth * 0.9);

            if (hasRadius && hasBg && !isFullWidth) {
                return parent;
            }

            // Specific platform data-testids or classes as anchors
            const tid = parent.getAttribute('data-testid');
            const className = parent.className || '';
            const isPlatformContainer = tid === 'compose-box' ||
                tid === 'input-container' ||
                tid === 'conversation-compose-box-input' ||
                className.includes('channelTextArea') ||
                className.includes('scrollableContainer') ||
                className.includes('footer');

            if (isPlatformContainer && !isFullWidth) {
                return parent;
            }

            current = parent;
        }

        return el.parentElement || el;
    }

    attach(inputElement, manualContainer = null) {
        if (!inputElement || this.activeInput === inputElement) return;

        this.detach();
        this.activeInput = inputElement;

        const container = manualContainer || this.findBestContainer(inputElement);
        this.activeContainer = container;

        // Apply highlight class and platform specific classes for styling
        container.classList.add('ps-attached-input');

        const hostname = window.location.hostname;
        if (hostname.includes('discord.com')) {
            container.classList.add('ps-platform-discord');
        } else if (hostname.includes('whatsapp.com')) {
            container.classList.add('ps-platform-whatsapp');
        } else if (hostname.includes('instagram.com')) {
            container.classList.add('ps-platform-instagram');
        } else if (hostname.includes('chat.google.com') || hostname.includes('google.com')) {
            container.classList.add('ps-platform-googlechat');
        }

        // Prevent clipping: force parents to show overflow if they are narrow
        let p = container.parentElement;
        let depth = 0;
        this.modifiedParents = [];
        while (p && depth < 3) {
            const pStyle = window.getComputedStyle(p);
            if (pStyle.overflow === 'hidden') {
                p.style.setProperty('overflow', 'visible', 'important');
                this.modifiedParents.push(p);
            }
            p = p.parentElement;
            depth++;
        }

        if (window.getComputedStyle(container).position === 'static') {
            container.style.position = 'relative';
        }

        // Add logo badge
        const badge = document.createElement('div');
        badge.className = 'ps-input-badge';
        badge.id = 'ps-active-badge';

        const logo = document.createElement('img');
        logo.src = chrome.runtime.getURL('logo.png');
        // Prevent image dragging behavior
        logo.draggable = false;
        badge.appendChild(logo);

        // Power Toggle Button
        const toggle = document.createElement('div');
        toggle.className = 'ps-power-toggle';
        toggle.innerHTML = '⏻'; // Power symbol
        toggle.title = 'Toggle AI for this chat';
        this.powerToggle = toggle;

        // Initial state check
        this.checkDisabledState(toggle);

        toggle.addEventListener('mousedown', (e) => {
            e.stopPropagation(); // Prevent drag start
        });

        toggle.addEventListener('click', async (e) => {
            e.stopPropagation();
            e.preventDefault();
            this.toggleChatState(toggle);
        });

        badge.appendChild(toggle);

        container.appendChild(badge);
        this.badge = badge;

        // Activity/Typing Indicator Bubble
        const activityBubble = document.createElement('div');
        activityBubble.className = 'ps-activity-bubble';
        activityBubble.innerHTML = `
            <div class="ps-activity-dot"></div>
            <div class="ps-activity-dot"></div>
            <div class="ps-activity-dot"></div>
        `;
        badge.appendChild(activityBubble);
        this.activityBubble = activityBubble;

        // Make draggable
        this.makeDraggable(badge);

        // Listen for external changes (e.g. from popup)
        this.storageListener = (changes, area) => {
            if (area === 'local' && (changes.disabledChats || changes.activeContexts)) {
                this.checkDisabledState(toggle);
            }
        };
        chrome.storage.onChanged.addListener(this.storageListener);
    }

    updateContext(platform, contactName) {
        this.currentContext = { platform, contactName };
        if (this.powerToggle) {
            this.checkDisabledState(this.powerToggle);
        }
    }

    setLoading(isActive) {
        if (!this.activityBubble) return;
        if (isActive) {
            this.activityBubble.classList.add('active');
        } else {
            this.activityBubble.classList.remove('active');
        }
    }

    async checkDisabledState(toggleElement) {
        const res = await chrome.storage.local.get(['disabledChats', 'activeContexts']);
        const disabled = res.disabledChats || [];

        // Try to find OUR context
        const myUrl = window.location.href;
        const contexts = Object.values(res.activeContexts || {});
        // Rough match
        const context = contexts.find(c => myUrl.includes(c.platform) && (c.contactName || 'Unknown') !== 'Unknown');

        if (context) {
            const key = `${context.platform}:${context.contactName}`;
            const isDisabled = disabled.includes(key);

            if (toggleElement) {
                toggleElement.style.color = isDisabled ? '#ef4444' : '#22c55e'; // Red / Green
                toggleElement.title = isDisabled ? 'AI Disabled: Click to enable' : 'AI Enabled: Click to disable';
                if (this.badge) this.badge.style.filter = isDisabled ? 'grayscale(100%) opacity(0.6)' : 'none';
            }
        } else if (this.currentContext) {
            // Fallback to our internal tracking if background hasn't updated yet
            const key = `${this.currentContext.platform}:${this.currentContext.contactName}`;
            const isDisabled = disabled.includes(key);
            if (toggleElement) {
                toggleElement.style.color = isDisabled ? '#ef4444' : '#22c55e';
                toggleElement.title = isDisabled ? 'AI Disabled' : 'AI Enabled';
            }
        }
    }

    async toggleChatState(toggleElement) {
        const payload = { type: 'TOGGLE_CURRENT_CHAT_AI' };

        // Add current context hints if we have them
        if (this.currentContext) {
            payload.data = this.currentContext;
        }

        chrome.runtime.sendMessage(payload, (res) => {
            if (res && res.success) {
                const isDisabled = res.disabled;
                toggleElement.style.color = isDisabled ? '#ef4444' : '#22c55e'; // Red / Green
                toggleElement.title = isDisabled ? 'AI Disabled' : 'AI Enabled';

                // Visual feedback on badge
                if (this.badge) {
                    this.badge.style.filter = isDisabled ? 'grayscale(100%) opacity(0.6)' : 'none';
                    // Trigger a tiny pulse on the toggle
                    toggleElement.style.transform = 'scale(1.3)';
                    setTimeout(() => {
                        if (toggleElement) toggleElement.style.transform = '';
                    }, 200);
                }
            } else {
                console.warn('PersonaSync: Toggle failed', res?.error);
                window.PersonaSyncUtils?.showNotification?.('Toggle failed: ' + (res?.error || 'No context'), 'error');
            }
        });
    }

    makeDraggable(element) {
        let isDragging = false;
        let startX, startY;
        let initialRight, initialTop;

        const onMouseDown = (e) => {
            isDragging = true;
            element.classList.add('ps-dragging');

            // Get initial mouse position
            startX = e.clientX;
            startY = e.clientY;

            // Get current computed style
            const style = window.getComputedStyle(element);

            // We use 'right' for horizontal positioning in CSS, so parse 'right'. 
            // If 'right' is 'auto' (e.g. if 'left' was set), we might need to handle that, 
            // but our CSS sets 'right: 12px'.
            // Note: If user drags left, 'right' increases.
            initialRight = parseInt(style.right, 10) || 12;
            initialTop = parseInt(style.top, 10) || -12;

            // Prevent text selection
            e.preventDefault();
        };

        const onMouseMove = (e) => {
            if (!isDragging) return;

            const deltaX = startX - e.clientX; // Dragging left increases 'right'
            const deltaY = e.clientY - startY; // Dragging down increases 'top'

            element.style.right = `${initialRight + deltaX}px`;
            element.style.top = `${initialTop + deltaY}px`;
        };

        const onMouseUp = () => {
            if (isDragging) {
                isDragging = false;
                element.classList.remove('ps-dragging');
            }
        };

        element.addEventListener('mousedown', onMouseDown);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);

        // Cleanup function for detach
        element._cleanupDrag = () => {
            element.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };
    }

    detach() {
        if (this.activeContainer) {
            this.activeContainer.classList.remove('ps-attached-input');
        }
        if (this.modifiedParents) {
            this.modifiedParents.forEach(p => {
                if (p && p.style) p.style.removeProperty('overflow');
            });
            this.modifiedParents = [];
        }
        if (this.badge) {
            if (this.badge._cleanupDrag) this.badge._cleanupDrag();
            this.badge.remove();
            this.badge = null;
        }
        if (this.storageListener) {
            chrome.storage.onChanged.removeListener(this.storageListener);
            this.storageListener = null;
        }
        this.activeInput = null;
        this.activeContainer = null;
        this.powerToggle = null;
    }
}

window.PersonaSyncAttachmentUI = new AttachmentUI();
