/**
 * Attachment UI v1.0
 * Handles the visual "attachment" of the AI to the chat input
 */

class AttachmentUI {
    constructor() {
        this.activeInput = null;
        this.badge = null;
        this.init();
    }

    init() {
        if (document.getElementById('ps-attachment-styles')) return;
        const style = document.createElement('style');
        style.id = 'ps-attachment-styles';
        style.textContent = `
            @keyframes ps-border-shimmer {
                0% { box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.6), 0 0 8px rgba(79, 70, 229, 0.3); }
                50% { box-shadow: 0 0 0 2.5px rgba(79, 70, 229, 1), 0 0 15px rgba(79, 70, 229, 0.5); }
                100% { box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.6), 0 0 8px rgba(79, 70, 229, 0.3); }
            }

            .ps-attached-input {
                animation: ps-border-shimmer 2.5s infinite ease-in-out !important;
                box-shadow: 0 0 0 2px #4F46E5 !important;
                position: relative !important;
                box-sizing: border-box !important;
            }

            .ps-input-badge {
                position: absolute;
                top: -12px;
                right: 12px;
                width: 28px;
                height: 28px;
                background: white;
                border-radius: 50%;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 1000;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 4px;
                border: 2px solid #4F46E5;
                animation: ps-slide-down 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                pointer-events: none;
            }

            .ps-input-badge img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                border-radius: 50%;
            }

            @keyframes ps-slide-down {
                from { transform: translateY(-10px) scale(0.8); opacity: 0; }
                to { transform: translateY(0) scale(1); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Robust discovery for messaging input fields
     */
    findComposeBox(selectors = [], root = document) {
        // 1. Try provided specific selectors
        for (const sel of selectors) {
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
                el.closest('[class*="chat"]');

            return !isSearch && inChatArea;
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

            // Specific platform data-testids as anchors
            const tid = parent.getAttribute('data-testid');
            if (tid === 'compose-box' || tid === 'input-container' || tid === 'conversation-compose-box-input') {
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

        // Apply highlight class
        container.classList.add('ps-attached-input');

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
        badge.appendChild(logo);

        container.appendChild(badge);
        this.badge = badge;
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
            this.badge.remove();
            this.badge = null;
        }
        this.activeInput = null;
        this.activeContainer = null;
    }
}

window.PersonaSyncAttachmentUI = new AttachmentUI();
