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
                0% {
                    box-shadow: 0 0 0 1px rgba(0, 153, 255, 0.6), 0 0 8px rgba(0, 153, 255, 0.4);
                }
                50% {
                    box-shadow: 0 0 0 2px rgba(0, 195, 255, 1), 0 0 18px rgba(0, 195, 255, 0.8), 0 0 4px rgba(255, 255, 255, 0.4);
                }
                100% {
                    box-shadow: 0 0 0 1px rgba(0, 153, 255, 0.6), 0 0 8px rgba(0, 153, 255, 0.4);
                }
            }

            .ps-attached-input {
                animation: ps-border-shimmer 2.5s infinite ease-in-out !important;
                border-radius: inherit; /* Attempt to inherit correct radius */
                z-index: 10 !important;
                position: relative !important;
            }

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
                padding: 4px;
                border: 2px solid #00C3FF;
                animation: ps-slide-down 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                cursor: grab;
                transition: transform 0.1s;
                /* Allow pointer events so it can be dragged */
                pointer-events: auto;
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
        // Prevent image dragging behavior
        logo.draggable = false;
        badge.appendChild(logo);

        container.appendChild(badge);
        this.badge = badge;

        // Make draggable
        this.makeDraggable(badge);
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
            this.badge.remove();
            this.badge = null;
        }
        this.activeInput = null;
        this.activeContainer = null;
    }
}

window.PersonaSyncAttachmentUI = new AttachmentUI();
