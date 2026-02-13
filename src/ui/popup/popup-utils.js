/**
 * PersonaSync AI - Popup Utilities
 * Shared UI functions for the popup interface
 */

(function () {
    'use strict';

    const PopupUtils = {
        // Trigger visual pulse on identity bar
        triggerPulse(type = 'info') {
            const pulseEl = document.getElementById('identityPulse');
            if (!pulseEl) return;

            const colors = {
                info: 'linear-gradient(90deg, transparent, var(--primary-400), var(--secondary-400), transparent)',
                success: 'linear-gradient(90deg, transparent, var(--success-500), var(--info-500), transparent)',
                error: 'linear-gradient(90deg, transparent, var(--error-600), var(--warning-600), transparent)'
            };

            pulseEl.style.background = colors[type] || colors.info;
            pulseEl.style.transition = 'none';
            pulseEl.style.opacity = '1';
            pulseEl.style.height = '4px';

            void pulseEl.offsetWidth; // Force reflow

            setTimeout(() => {
                pulseEl.style.transition = 'all 1s ease-out';
                pulseEl.style.opacity = '0.6';
                pulseEl.style.height = '2px';
                pulseEl.style.background = colors.info;
            }, 1000);
        },

        // Helper to sanitize HTML
        sanitize(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        },

        // Show toast notification
        showNotification(message, type = 'info') {
            this.triggerPulse(type);
            let container = document.querySelector('.notification-container');
            if (!container) {
                container = document.createElement('div');
                container.className = 'notification-container';
                document.body.appendChild(container);
            }

            const notification = document.createElement('div');
            notification.className = `notification notification-${type}`;

            const messageSpan = document.createElement('span');
            messageSpan.className = 'notification-message';
            messageSpan.textContent = message;
            notification.appendChild(messageSpan);

            container.appendChild(notification);

            setTimeout(() => notification.classList.add('show'), 10);
            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => notification.remove(), 300);
            }, 3000);
        },

        // Custom Confirmation Modal
        customConfirm(title, message, isHtml = false) {
            return new Promise((resolve) => {
                const modal = {
                    overlay: document.getElementById('customModal'),
                    title: document.getElementById('modalTitle'),
                    body: document.getElementById('modalBody'),
                    confirm: document.getElementById('modalConfirm'),
                    cancel: document.getElementById('modalCancel')
                };

                if (!modal.overlay) {
                    resolve(confirm(message));
                    return;
                }

                if (modal.title) modal.title.textContent = title;
                if (modal.body) {
                    if (isHtml) modal.body.innerHTML = message; // Trusting caller if isHtml is true, but usually it's static
                    else modal.body.textContent = message;
                }

                if (modal.confirm) {
                    modal.confirm.textContent = 'Confirm';
                    modal.confirm.disabled = false;
                    modal.confirm.style.opacity = '1';

                    // Use once:true to avoid multiple listeners
                    const onConfirm = () => {
                        modal.overlay.classList.remove('active');
                        modal.cancel.removeEventListener('click', onCancel);
                        resolve(true);
                    };
                    modal.confirm.addEventListener('click', onConfirm, { once: true });
                }

                const onCancel = () => {
                    modal.overlay.classList.remove('active');
                    if (modal.confirm) modal.confirm.removeEventListener('click', onConfirm);
                    resolve(false);
                };

                if (modal.cancel) {
                    modal.cancel.style.display = 'block';
                    modal.cancel.addEventListener('click', onCancel, { once: true });
                }

                modal.overlay.classList.add('active');
            });
        },

        // Custom Alert Modal
        customAlert(title, htmlContent) {
            return new Promise((resolve) => {
                const modal = {
                    overlay: document.getElementById('customModal'),
                    title: document.getElementById('modalTitle'),
                    body: document.getElementById('modalBody'),
                    confirm: document.getElementById('modalConfirm'),
                    cancel: document.getElementById('modalCancel')
                };

                if (!modal.overlay) {
                    alert(title + ": " + htmlContent.replace(/<[^>]*>?/gm, ''));
                    resolve();
                    return;
                }

                if (modal.title) modal.title.textContent = title;
                if (modal.body) modal.body.innerHTML = htmlContent;

                if (modal.confirm) {
                    modal.confirm.textContent = 'Close';
                    modal.confirm.addEventListener('click', () => {
                        modal.overlay.classList.remove('active');
                        resolve();
                    }, { once: true });
                }

                if (modal.cancel) modal.cancel.style.display = 'none';
                modal.overlay.classList.add('active');
            });
        },

        // Animate counter values
        animateValue(obj, start, end, duration, suffix = '') {
            if (!obj) return;
            let startTimestamp = null;
            const step = (timestamp) => {
                if (!startTimestamp) startTimestamp = timestamp;
                const progress = Math.min((timestamp - startTimestamp) / duration, 1);
                obj.innerHTML = Math.floor(progress * (end - start) + start) + suffix;
                if (progress < 1) {
                    window.requestAnimationFrame(step);
                }
            };
            window.requestAnimationFrame(step);
        },

        // Update range slider style
        updateSliderGradient(slider, value) {
            if (!slider) return;
            const percentage = (value - slider.min) / (slider.max - slider.min) * 100;
            slider.style.background = `linear-gradient(to right, 
                var(--primary-600) 0%, 
                var(--secondary-600) ${percentage}%, 
                var(--neutral-300) ${percentage}%, 
                var(--neutral-300) 100%)`;
        }
    };

    window.PersonaSyncUtils = PopupUtils;
})();
