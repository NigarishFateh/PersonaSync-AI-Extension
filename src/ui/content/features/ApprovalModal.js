/**
 * Approval Modal
 */

class ApprovalModal {
    constructor() {
        this.isOpen = false;
        this.init();
    }

    init() {
        const style = document.createElement('style');
        style.textContent = `
            .ps-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000000; }
            .ps-modal { background: white; padding: 24px; border-radius: 12px; width: 400px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
            .ps-actions { display: flex; gap: 12px; margin-top: 20px; }
            .ps-btn { flex: 1; padding: 10px; border: none; border-radius: 6px; cursor: pointer; }
        `;
        document.head.appendChild(style);
    }

    show(suggestion, onApprove, onReject) {
        if (this.isOpen) return;
        this.isOpen = true;

        const overlay = document.createElement('div');
        overlay.className = 'ps-overlay';
        overlay.innerHTML = `
            <div class="ps-modal">
                <h3>Approve Reply</h3>
                <textarea id="ps-edit" style="width: 100%; min-height: 100px;">${suggestion}</textarea>
                <div class="ps-actions">
                    <button class="ps-btn" id="ps-reject" style="background: #eee;">Reject</button>
                    <button class="ps-btn" id="ps-approve" style="background: #4CAF50; color: white;">Approve & Send</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        overlay.querySelector('#ps-reject').onclick = () => { overlay.remove(); this.isOpen = false; onReject(); };
        overlay.querySelector('#ps-approve').onclick = () => {
            const msg = overlay.querySelector('#ps-edit').value;
            overlay.remove();
            this.isOpen = false;
            onApprove(msg);
        };
    }
}

window.PersonaSyncApprovalModal = ApprovalModal;
