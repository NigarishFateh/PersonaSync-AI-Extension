/**
 * Privacy Disclosure Component
 * Shows clear consent disclosure and privacy controls
 */

class PrivacyDisclosure {
    constructor() {
        this.isVisible = false;
        this.modal = null;
        this.init();
    }

    init() {
        this.createStyles();
    }

    createStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .privacy-disclosure-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background-color: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 999999;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }

            .privacy-disclosure-modal {
                background: white;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
                max-width: 600px;
                width: 90%;
                max-height: 80vh;
                overflow-y: auto;
                padding: 32px;
                animation: slideUp 0.3s ease-out;
            }

            @keyframes slideUp {
                from {
                    opacity: 0;
                    transform: translateY(20px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            .privacy-header {
                display: flex;
                align-items: center;
                margin-bottom: 24px;
                gap: 12px;
            }

            .privacy-header h2 {
                margin: 0;
                font-size: 24px;
                font-weight: 700;
                color: #1a1a1a;
            }

            .privacy-icon {
                font-size: 32px;
            }

            .privacy-section {
                margin-bottom: 24px;
            }

            .privacy-section h3 {
                font-size: 14px;
                font-weight: 600;
                text-transform: uppercase;
                color: #666;
                letter-spacing: 0.5px;
                margin-bottom: 12px;
                margin-top: 0;
            }

            .privacy-section p {
                font-size: 14px;
                line-height: 1.6;
                color: #333;
                margin: 8px 0;
            }

            .privacy-list {
                list-style: none;
                padding: 0;
                margin: 12px 0;
            }

            .privacy-list li {
                padding: 8px 0;
                padding-left: 24px;
                position: relative;
                font-size: 13px;
                line-height: 1.5;
                color: #444;
            }

            .privacy-list li:before {
                content: '✓';
                position: absolute;
                left: 0;
                color: #28a745;
                font-weight: bold;
            }

            .privacy-warning {
                background: #fff3cd;
                border: 1px solid #ffc107;
                border-radius: 8px;
                padding: 12px;
                margin: 16px 0;
                font-size: 13px;
                color: #856404;
            }

            .privacy-guarantee {
                background: #d4edda;
                border: 1px solid #28a745;
                border-radius: 8px;
                padding: 12px;
                margin: 16px 0;
                font-size: 13px;
                color: #155724;
            }

            .consent-section {
                background: #f8f9fa;
                border-radius: 8px;
                padding: 16px;
                margin: 20px 0;
                border-left: 4px solid #007bff;
            }

            .consent-section h4 {
                margin-top: 0;
                margin-bottom: 12px;
                font-size: 14px;
                font-weight: 600;
                color: #1a1a1a;
            }

            .consent-checkbox {
                display: flex;
                align-items: center;
                margin: 12px 0;
            }

            .consent-checkbox input {
                margin-right: 12px;
                cursor: pointer;
                width: 18px;
                height: 18px;
            }

            .consent-checkbox label {
                margin: 0;
                cursor: pointer;
                font-size: 14px;
                color: #333;
            }

            .privacy-controls {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
                margin: 20px 0;
            }

            .control-item {
                background: #f8f9fa;
                border-radius: 8px;
                padding: 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }

            .control-label {
                font-size: 13px;
                font-weight: 500;
                color: #333;
            }

            .toggle-switch {
                position: relative;
                display: inline-block;
                width: 44px;
                height: 24px;
            }

            .toggle-switch input {
                opacity: 0;
                width: 0;
                height: 0;
            }

            .toggle-slider {
                position: absolute;
                cursor: pointer;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background-color: #ccc;
                transition: 0.3s;
                border-radius: 24px;
            }

            .toggle-slider:before {
                position: absolute;
                content: '';
                height: 18px;
                width: 18px;
                left: 3px;
                bottom: 3px;
                background-color: white;
                transition: 0.3s;
                border-radius: 50%;
            }

            input:checked + .toggle-slider {
                background-color: #28a745;
            }

            input:checked + .toggle-slider:before {
                transform: translateX(20px);
            }

            .buttons {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
                margin-top: 24px;
            }

            .btn-privacy {
                padding: 12px 20px;
                border: none;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s;
            }

            .btn-accept {
                background-color: #28a745;
                color: white;
            }

            .btn-accept:hover {
                background-color: #218838;
                transform: translateY(-1px);
            }

            .btn-decline {
                background-color: #6c757d;
                color: white;
            }

            .btn-decline:hover {
                background-color: #5a6268;
                transform: translateY(-1px);
            }

            .privacy-footer {
                font-size: 12px;
                color: #666;
                text-align: center;
                margin-top: 16px;
                border-top: 1px solid #eee;
                padding-top: 16px;
            }

            .privacy-footer a {
                color: #007bff;
                text-decoration: none;
            }

            .privacy-footer a:hover {
                text-decoration: underline;
            }
        `;
        document.head.appendChild(style);
    }

    show(onConsent, onDecline) {
        if (this.isVisible) return;

        const overlay = document.createElement('div');
        overlay.className = 'privacy-disclosure-overlay';

        const modal = document.createElement('div');
        modal.className = 'privacy-disclosure-modal';

        modal.innerHTML = `
            <div class="privacy-header">
                <span class="privacy-icon">🔒</span>
                <h2>Privacy & Data Protection</h2>
            </div>

            <div class="privacy-section">
                <h3>How We Protect Your Data</h3>
                <p>PersonaSync AI is designed with privacy as our core principle. All data stays on your device.</p>
                <ul class="privacy-list">
                    <li>All messages analyzed locally on your device</li>
                    <li>Personality profiles calculated locally only</li>
                    <li>Zero external data transmission</li>
                    <li>No cloud storage or synchronization</li>
                    <li>No user tracking or analytics</li>
                    <li>No third-party data sharing</li>
                </ul>
            </div>

            <div class="privacy-guarantee">
                <strong>🛡️ Privacy Guarantee:</strong> We never collect, store, or transmit your personal data to external servers. All processing happens locally using Ollama on your machine.
            </div>

            <div class="privacy-section">
                <h3>What Data Is Stored</h3>
                <p>Only the following is stored locally in your browser:</p>
                <ul class="privacy-list">
                    <li>Chat messages (for personality analysis)</li>
                    <li>Personality profiles (for AI tone matching)</li>
                    <li>User preferences and settings</li>
                    <li>Conversation history (indexed by platform)</li>
                </ul>
            </div>

            <div class="privacy-section">
                <h3>Storage Location</h3>
                <p><strong>Local Only:</strong> Browser IndexedDB + Extension Storage</p>
                <p><strong>Access:</strong> Only by this extension on your device</p>
                <p><strong>Backup:</strong> Not backed up to cloud</p>
            </div>

            <div class="privacy-section">
                <h3>Your Controls</h3>
                <div class="privacy-controls">
                    <div class="control-item">
                        <span class="control-label">Master Kill Switch</span>
                        <label class="toggle-switch">
                            <input type="checkbox" id="privacyMasterSwitch" checked>
                            <span class="toggle-slider"></span>
                        </label>
                    </div>
                    <div class="control-item">
                        <span class="control-label">Data Collection</span>
                        <label class="toggle-switch">
                            <input type="checkbox" id="privacyDataCollection" checked>
                            <span class="toggle-slider"></span>
                        </label>
                    </div>
                </div>
            </div>

            <div class="privacy-warning">
                <strong>⚠️ Note:</strong> Disabling data collection will reduce the accuracy of personality analysis. The Master Kill Switch disables all extension features.
            </div>

            <div class="consent-section">
                <h4>User Consent</h4>
                <div class="consent-checkbox">
                    <input type="checkbox" id="privacyConsent" required>
                    <label for="privacyConsent">I understand and consent to local-only data processing as described above</label>
                </div>
            </div>

            <div class="buttons">
                <button class="btn-privacy btn-decline" id="privacyDecline">Decline</button>
                <button class="btn-privacy btn-accept" id="privacyAccept">Accept & Continue</button>
            </div>

            <div class="privacy-footer">
                <p>You can change these settings anytime in the extension popup under Privacy Settings</p>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        // Wire up event listeners
        const acceptBtn = modal.querySelector('#privacyAccept');
        const declineBtn = modal.querySelector('#privacyDecline');
        const consentCheckbox = modal.querySelector('#privacyConsent');
        const masterSwitch = modal.querySelector('#privacyMasterSwitch');
        const dataCollectionSwitch = modal.querySelector('#privacyDataCollection');

        acceptBtn.addEventListener('click', () => {
            if (!consentCheckbox.checked) {
                alert('Please confirm the consent checkbox to continue');
                return;
            }
            this.close(overlay);
            if (onConsent) onConsent({ masterSwitch: masterSwitch.checked, dataCollection: dataCollectionSwitch.checked });
        });

        declineBtn.addEventListener('click', () => {
            this.close(overlay);
            if (onDecline) onDecline();
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                // Don't allow closing by clicking overlay
                // User must choose
            }
        });

        this.modal = overlay;
        this.isVisible = true;
    }

    close(overlay) {
        if (overlay) {
            overlay.remove();
        }
        this.modal = null;
        this.isVisible = false;
    }
}

// Export globally - only for content script context (uses document)
if (typeof window !== 'undefined') {
  window.PersonaSyncPrivacyDisclosure = PrivacyDisclosure;
}
