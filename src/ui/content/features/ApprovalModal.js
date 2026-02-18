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
                backdrop-filter: blur(12px); 
                display: flex; align-items: center; justify-content: center; 
                z-index: 9999999; 
                animation: ps-fade-in 0.4s ease;
            }
            .ps-modal { 
                background: rgba(255, 255, 255, 0.95); 
                padding: 32px; 
                border-radius: 24px; 
                width: 440px; 
                box-shadow: 0 30px 60px -12px rgba(0,0,0,0.25); 
                border: 1px solid rgba(255,255,255,0.7);
                font-family: 'Inter', -apple-system, sans-serif;
                animation: ps-modal-enter 0.5s cubic-bezier(0.19, 1, 0.22, 1);
                position: relative;
                overflow: hidden;
            }
            .ps-modal::before {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 4px;
                background: linear-gradient(90deg, #6366F1, #A855F7, #EC4899);
            }
            .ps-modal h3 { 
                margin: 0 0 20px 0; 
                font-size: 20px; 
                font-weight: 800; 
                color: #0F172A;
                display: flex;
                align-items: center;
                gap: 12px;
                letter-spacing: -0.5px;
            }
            .ps-modal textarea { 
                width: 100%; 
                min-height: 140px; 
                padding: 16px; 
                border-radius: 16px; 
                border: 1.5px solid #E2E8F0; 
                font-size: 15px; 
                line-height: 1.6;
                font-family: inherit;
                resize: vertical;
                background: #F8FAFC;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                color: #1E293B;
            }
            .ps-modal textarea:focus {
                outline: none;
                border-color: #6366F1;
                box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1), 0 8px 20px rgba(0,0,0,0.05);
                background: white;
                transform: translateY(-2px);
            }
            .ps-actions { display: flex; gap: 14px; margin-top: 24px; }
            .ps-btn { 
                flex: 1; padding: 14px; border: none; border-radius: 16px; 
                cursor: pointer; font-family: inherit; font-weight: 700; font-size: 15px;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
            }

            .ps-btn:active {
                transform: scale(0.96);
            }

            #ps-approve { 
                background: linear-gradient(135deg, #6366F1, #4F46E5); 
                color: white; 
                box-shadow: 0 10px 20px rgba(99, 102, 241, 0.3);
            }
            #ps-approve:hover { 
                transform: translateY(-3px); 
                box-shadow: 0 15px 30px rgba(99, 102, 241, 0.4);
                filter: brightness(1.05);
            }
            #ps-reject { 
                background: #F1F5F9; 
                color: #475569; 
                border: 1px solid #E2E8F0;
            }
            #ps-reject:hover { 
                background: #E2E8F0; 
                color: #1E293B;
                transform: translateY(-2px);
            }

            @keyframes ps-fade-in { from { opacity: 0; } to { opacity: 1; } }
            @keyframes ps-modal-enter { 
                from { opacity: 0; transform: translateY(30px) scale(0.95); } 
                to { opacity: 1; transform: translateY(0) scale(1); } 
            }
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
