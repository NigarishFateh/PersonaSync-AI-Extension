/**
 * Privacy Disclosure Component
 */

class PrivacyDisclosure {
    constructor() {
        this.isVisible = false;
        this.init();
    }

    init() {
        this.createStyles();
    }

    createStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .pd-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000000; font-family: sans-serif; }
            .pd-modal { background: white; border-radius: 12px; width: 500px; padding: 32px; box-shadow: 0 10px 40px rgba(0,0,0,0.3); }
            .pd-btn { padding: 12px 20px; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; }
        `;
        document.head.appendChild(style);
    }

    show(onConsent, onDecline) {
        if (this.isVisible) return;
        const overlay = document.createElement('div');
        overlay.className = 'pd-overlay';
        overlay.innerHTML = `
            <div class="pd-modal">
                <h2>🔒 Privacy & Consent</h2>
                <p>All data stays on your device. Local analysis only.</p>
                <ul>
                    <li>LocalStorage / IndexedDB only</li>
                    <li>No cloud uploads</li>
                </ul>
                <div style="margin: 20px 0;">
                    <input type="checkbox" id="pd-check"> <label for="pd-check">I consent to local data processing</label>
                </div>
                <div style="display: flex; gap: 12px;">
                    <button class="pd-btn" id="pd-decline" style="background:#ddd;">Decline</button>
                    <button class="pd-btn" id="pd-accept" style="background:#28a745; color:white;">Accept</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        this.isVisible = true;

        overlay.querySelector('#pd-accept').onclick = () => {
            if (!overlay.querySelector('#pd-check').checked) return alert('Consent required');
            overlay.remove(); this.isVisible = false; onConsent({ masterSwitch: true, dataCollection: true });
        };
        overlay.querySelector('#pd-decline').onclick = () => { overlay.remove(); this.isVisible = false; onDecline(); };
    }
}

if (typeof window !== 'undefined') window.PersonaSyncPrivacyDisclosure = PrivacyDisclosure;
