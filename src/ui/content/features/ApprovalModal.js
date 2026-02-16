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
            .ps-overlay { 
                position: fixed; top: 0; left: 0; right: 0; bottom: 0; 
                background: rgba(15, 23, 42, 0.4); 
                backdrop-filter: blur(8px); 
                display: flex; align-items: center; justify-content: center; 
                z-index: 9999999; 
                animation: ps-fade-in 0.3s ease;
            }
            .ps-modal { 
                background: white; 
                padding: 24px; 
                border-radius: 20px; 
                width: 420px; 
                box-shadow: 0 20px 50px rgba(0,0,0,0.25); 
                border: 1px solid rgba(255,255,255,0.5);
                font-family: 'Inter', sans-serif;
                animation: ps-slide-up 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            }
            .ps-modal h3 { 
                margin: 0 0 16px 0; 
                font-size: 18px; 
                font-weight: 700; 
                color: #1e293b;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .ps-modal textarea { 
                width: 100%; 
                min-height: 120px; 
                padding: 14px; 
                border-radius: 12px; 
                border: 1px solid #e2e8f0; 
                font-size: 14px; 
                line-height: 1.5;
                font-family: inherit;
                resize: vertical;
                background: #f8fafc;
                transition: all 0.2s;
            }
            .ps-modal textarea:focus {
                outline: none;
                border-color: #6366f1;
                box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
                background: white;
            }
            .ps-actions { display: flex; gap: 12px; margin-top: 20px; }
            .ps-btn { 
                flex: 1; padding: 12px; border: none; border-radius: 12px; 
                cursor: pointer; font-family: inherit; font-weight: 600; font-size: 14px;
                transition: all 0.2s;
            }
            #ps-approve { 
                background: linear-gradient(135deg, #6366f1, #8b5cf6); 
                color: white; 
                box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
            }
            #ps-approve:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(99, 102, 241, 0.4); }
            #ps-reject { background: #f1f5f9; color: #64748b; }
            #ps-reject:hover { background: #e2e8f0; color: #475569; }

            @keyframes ps-fade-in { from { opacity: 0; } to { opacity: 1; } }
            @keyframes ps-slide-up { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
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
                <h3><span>🧠</span> Approve AI Reply</h3>
                <textarea id="ps-edit" placeholder="AI's suggestion...">${suggestion}</textarea>
                <div class="ps-actions">
                    <button class="ps-btn" id="ps-reject">Reject</button>
                    <button class="ps-btn" id="ps-approve">Approve & Send</button>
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
