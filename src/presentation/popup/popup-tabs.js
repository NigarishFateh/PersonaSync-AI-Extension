/**
 * PersonaSync AI - Tab Management
 * Handles navigation between different popup views
 */

(function () {
    'use strict';

    const TabManager = {
        init() {
            const tabButtons = document.querySelectorAll('.tab-btn');
            const tabContents = document.querySelectorAll('.view-content');

            if (!tabButtons.length || !tabContents.length) return;

            tabButtons.forEach(button => {
                button.addEventListener('click', () => {
                    const targetTab = button.getAttribute('data-tab');
                    if (!targetTab) return;

                    // Update UI state
                    tabButtons.forEach(btn => btn.classList.remove('active'));
                    tabContents.forEach(content => content.classList.remove('active'));

                    button.classList.add('active');
                    const targetEl = document.getElementById(`${targetTab}View`);
                    if (targetEl) {
                        targetEl.classList.add('active');

                        // Auto-scroll main content to top
                        const mainContent = document.querySelector('.main-content');
                        if (mainContent) {
                            mainContent.scrollTo({ top: 0, behavior: 'instant' });
                        }

                        // Notify system of tab change (allows for lazy init)
                        this.onTabChange(targetTab);
                    }
                });
            });

            // Initial view check (Dashboard is default)
            setTimeout(() => this.onTabChange('dashboard'), 100);
        },

        onTabChange(tabId) {
            // Signal to other modules that the tab changed
            document.dispatchEvent(new CustomEvent('ps-tab-changed', {
                detail: { tabId },
                bubbles: true
            }));
        }
    };

    window.PersonaSyncTabs = TabManager;
})();
