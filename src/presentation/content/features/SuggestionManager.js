/**
 * Suggestion Manager v2.2
 */

class SuggestionManager {
    constructor() {
        this.approvalService = null;
        this.approvalMode = 'manual';
        this.init();
    }

    async init() {
        let attempts = 0;
        while (!window.PersonaSyncApprovalService && attempts < 50) {
            await new Promise(r => setTimeout(r, 100));
            attempts++;
        }
        if (window.PersonaSyncApprovalService) this.approvalService = window.PersonaSyncApprovalService;

        chrome.storage.sync.get(['approvalMode'], (data) => {
            this.approvalMode = data.approvalMode || 'manual';
            console.log(`PersonaSync AI: Suggestion Manager mode set to [${this.approvalMode}]`);
        });

        // Add CSS animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes ps-pulse {
                0%, 100% { opacity: 0.9; transform: scale(1); }
                50% { opacity: 1; transform: scale(1.05); }
            }
            @keyframes ps-blink {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.3; }
            }
            @keyframes ps-slideIn {
                from { transform: translateY(20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'SHOW_SUGGESTION') {
                // Handle async response properly with channel validation
                this.showSuggestion(message.data).then(res => {
                    // Check if channel is still open before sending response
                    try {
                        sendResponse({ success: true, data: res });
                    } catch (error) {
                        // Channel closed, log but don't crash
                        console.warn('PersonaSync AI: Message channel closed when sending suggestion response:', error.message);
                    }
                }).catch(error => {
                    // Check if channel is still open before sending error response
                    try {
                        sendResponse({ success: false, error: error.message });
                    } catch (e) {
                        console.warn('PersonaSync AI: Message channel closed when sending error response:', e.message);
                    }
                });
                return true; // Indicates async response
            }
        });
    }

    async requestSuggestion(data) {
        const text = data.text || data.incomingMessage || '';
        this.showThinkingIndicator();

        const payload = {
            ...data,
            incomingMessage: text,
            conversationId: data.conversationId || data.contact || data.sender,
            selectedModel: null,
            generationId: crypto.randomUUID()
        };

        // Helper to safely execute chrome API calls with context checks
        const safeExecute = (fn) => {
            try {
                if (!chrome.runtime?.id) throw new Error('Extension context invalidated');
                fn();
            } catch (e) {
                this.handleRuntimeError(e);
            }
        };

        safeExecute(() => {
            chrome.storage.sync.get(['uiPrefs'], (prefs) => {
                // Check if context invalidation happened during async wait
                if (chrome.runtime.lastError || !chrome.runtime?.id) {
                    this.handleRuntimeError(chrome.runtime.lastError || new Error('Extension context invalidated'));
                    return;
                }

                try {
                    const uiPrefs = prefs.uiPrefs || {};
                    payload.selectedModel = uiPrefs.selectedModel || null;

                    chrome.runtime.sendMessage({ type: 'GENERATE_REPLY', data: payload }, (response) => {
                        if (chrome.runtime.lastError || !chrome.runtime?.id) {
                            this.handleRuntimeError(chrome.runtime.lastError || new Error('Extension context invalidated'));
                            return;
                        }

                        this.hideThinkingIndicator();

                        if (response?.success && response.data?.success) {
                            this.showSuggestion({ ...response.data, _regenerating: data._regenerating });
                        } else {
                            const error = response?.error || response.data?.error || 'Unknown error';
                            if (error === 'Conversation disabled') {
                                this.showSafetyWarning();
                            } else if (response?.type === 'skip') {
                                console.log('PersonaSync AI: Skipping reply for realism (organic skip chance).');
                            } else if (response?.type?.includes('limit')) {
                                console.log(`PersonaSync AI: Reply suppressed - ${error}`);
                            } else {
                                console.warn('PersonaSync AI: Generation failed or returned no data', error);
                            }
                        }
                    });
                } catch (innerError) {
                    this.handleRuntimeError(innerError);
                }
            });
        });
    }

    handleRuntimeError(error) {
        this.hideThinkingIndicator();
        console.error('PersonaSync AI: Runtime Error:', error.message || error);

        const msg = (error.message || '').toLowerCase();
        if (msg.includes('invalidated') || msg.includes('context')) {
            this.showRefreshWarning();
        }
    }

    showRefreshWarning() {
        const existing = document.getElementById('persona-sync-refresh-warning');
        if (existing) return;

        const warning = document.createElement('div');
        warning.id = 'persona-sync-refresh-warning';
        warning.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(255, 193, 7, 0.95);
            backdrop-filter: blur(8px);
            color: #333;
            padding: 12px 24px;
            border-radius: 50px;
            font-size: 14px;
            font-weight: 700;
            z-index: 10001;
            display: flex;
            align-items: center;
            gap: 10px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.2);
            animation: ps-slideIn 0.3s ease-out;
            cursor: pointer;
            border: 1px solid rgba(255,255,255,0.4);
        `;
        warning.innerHTML = `<span>⚠️ Extension Updated. Click to Refresh Page.</span>`;
        warning.onclick = () => window.location.reload();
        document.body.appendChild(warning);
    }

    showThinkingIndicator() {
        if (window.PersonaSyncAttachmentUI) {
            window.PersonaSyncAttachmentUI.setLoading(true);
        }

        if (document.getElementById('persona-sync-thinking')) return;

        const indicator = document.createElement('div');
        indicator.id = 'persona-sync-thinking';

        // Check if we can position near the attachment badge
        const activeBadge = document.getElementById('ps-active-badge');
        const badgeRect = activeBadge ? activeBadge.getBoundingClientRect() : null;

        // Premium Glassmorphism Thinking Indicator
        // If badge exists, place it above/near the badge, otherwise fallback to fixed corner
        const baseStyle = `
            position: fixed; 
            z-index: 10000; 
            background: rgba(20, 20, 30, 0.8);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            color: white; 
            padding: 10px 18px; 
            border-radius: 100px; 
            font-size: 12px; 
            font-weight: 600; 
            display: flex; 
            align-items: center; 
            gap: 10px; 
            border: 1px solid rgba(124, 92, 255, 0.4); 
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
            animation: ps-slideIn 0.3s ease-out;
            pointer-events: none;
            transition: all 0.3s ease;
        `;

        if (badgeRect) {
            // Position above the badge
            indicator.style.cssText = baseStyle + `
                left: ${badgeRect.left}px;
                bottom: ${window.innerHeight - badgeRect.top + 10}px;
                transform: translateX(-50%);
            `;
        } else {
            // Fallback to fixed but avoid the extreme corner where sidebars often sit
            indicator.style.cssText = baseStyle + `
                bottom: 100px; 
                right: 30px;
            `;
        }

        indicator.innerHTML = `
            <div style="display: flex; gap: 3px;">
                <span style="width: 4px; height: 4px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0s;"></span>
                <span style="width: 4px; height: 4px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0.2s;"></span>
                <span style="width: 4px; height: 4px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0.4s;"></span>
            </div>
            <span style="letter-spacing: 0.3px; color: #6366F1; font-weight: 600;">Syncing...</span>
        `;
        document.body.appendChild(indicator);
    }

    hideThinkingIndicator() {
        if (window.PersonaSyncAttachmentUI) {
            window.PersonaSyncAttachmentUI.setLoading(false);
        }

        const indicator = document.getElementById('persona-sync-thinking');
        if (indicator) {
            indicator.style.opacity = '0';
            indicator.style.transform = 'translateY(10px)';
            indicator.style.transition = 'all 0.4s ease-out';
            setTimeout(() => indicator.remove(), 400);
        }
    }

    showSafetyWarning() {
        const existing = document.getElementById('persona-sync-safety-warning');
        if (existing) return;

        const warning = document.createElement('div');
        warning.id = 'persona-sync-safety-warning';
        warning.style.cssText = `
            position: fixed;
            bottom: 30px;
            right: 30px;
            background: rgba(220, 53, 69, 0.9);
            backdrop-filter: blur(8px);
            color: white;
            padding: 12px 20px;
            border-radius: 12px;
            font-size: 13px;
            font-weight: 700;
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 10px;
            box-shadow: 0 4px 15px rgba(220, 53, 69, 0.3);
            animation: ps-slideIn 0.3s ease-out;
            border: 1px solid rgba(255, 255, 255, 0.2);
        `;
        warning.innerHTML = `<span>🔒 Safety Lock Active: AI disabled in this Zone.</span>`;
        document.body.appendChild(warning);

        setTimeout(() => {
            warning.style.opacity = '0';
            warning.style.transition = 'opacity 0.5s';
            setTimeout(() => warning.remove(), 500);
        }, 4000);
    }

    async showSuggestion(data) {
        const { suggestion, platform, conversationId, sender } = data;
        const convId = conversationId || data.contact || data.sender;

        // Reload mode to ensure we respect user settings
        const storage = await new Promise(resolve => chrome.storage.sync.get(['approvalMode'], resolve));
        this.approvalMode = storage.approvalMode || 'manual';

        // Check if we can auto-send
        // Auto-send if: Mode is auto-send AND message doesn't require explicit approval
        const canAutoSend = this.approvalMode === 'auto-send' && !data.requiresApproval;

        if (canAutoSend) {
            this.sendApprovedMessage({
                platform,
                conversationId: convId,
                message: suggestion,
                sender: sender || 'Unknown',
                originalSuggestion: suggestion
            });
            return { approved: true, message: suggestion };
        }

        // --- Manual Approval UI ---
        const existing = document.getElementById('persona-sync-suggestion');
        if (existing) existing.remove();

        const suggestionBox = document.createElement('div');
        suggestionBox.id = 'persona-sync-suggestion';
        suggestionBox.style.cssText = `
            position: fixed;
            bottom: 40px;
            right: 40px;
            background: rgba(255, 255, 255, 0.9);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            color: #1f2937;
            padding: 24px;
            border-radius: 24px;
            z-index: 2147483647;
            max-width: 360px;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(0, 0, 0, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.3);
            animation: ps-slideIn 0.5s cubic-bezier(0.18, 0.89, 0.32, 1.28);
            font-family: 'Inter', system-ui, sans-serif;
            overflow: hidden;
        `;

        const burnoutWarning = data.isBurnout ? `
            <div style="
                background: #FEE2E2; 
                border: 1px solid #FCA5A5; 
                padding: 10px; 
                border-radius: 12px; 
                margin-bottom: 12px; 
                font-size: 11px; 
                color: #B91C1C; 
                font-weight: 600; 
                display: flex; 
                align-items: center; 
                gap: 8px;
            ">
                <span style="font-size: 14px;">🔥</span>
                <span>Burnout Mode: Auto-replies paused.</span>
            </div>
        ` : '';

        const riskWarnings = (data.sentimentRisks && data.sentimentRisks.length > 0) ? `
            <div style="
                background: #FFFBEB; 
                border: 1px solid #FCD34D; 
                padding: 10px; 
                border-radius: 12px; 
                margin-bottom: 12px; 
                font-size: 11px; 
                color: #92400E; 
                display: flex; 
                flex-direction: column; 
                gap: 6px;
            ">
                ${data.sentimentRisks.map(risk => `
                    <div style="display: flex; align-items: flex-start; gap: 8px;">
                        <span style="flex-shrink: 0;">⚠️</span>
                        <span style="font-weight: 500;">${risk}</span>
                    </div>
                `).join('')}
            </div>
        ` : '';

        suggestionBox.innerHTML = `
            ${burnoutWarning}
            ${riskWarnings}
            <div style="margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="
                            width: 34px; 
                            height: 34px; 
                            border-radius: 50%; 
                            background: conic-gradient(#6366F1 ${(data.confidence || 0)}%, #F3F4F6 0);
                            display: flex; 
                            align-items: center; 
                            justify-content: center; 
                            position: relative;
                        ">
                            <div style="position: absolute; inset: 3px; background: white; border-radius: 50%; z-index: 1;"></div>
                            <span style="position: relative; z-index: 2; font-size: 10px; font-weight: 800; color: #4F46E5;">${data.confidence || 0}%</span>
                        </div>
                        <div>
                            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1.5px; color: #6366F1; font-weight: 800; line-height: 1;">Persona AI</div>
                            <div style="font-size: 9px; color: #6B7280; font-weight: 500;">Communication Match</div>
                        </div>
                    </div>
                </div>

                <div style="display: flex; gap: 6px; margin-bottom: 12px; overflow-x: auto; padding-bottom: 2px;">
                    <button class="ps-edit-btn" data-type="shorter" style="font-size: 10px; padding: 6px 12px; background: #F3F4F6; border: 1px solid #E5E7EB; border-radius: 8px; color: #4B5563; cursor: pointer; font-weight: 600;">Short</button>
                    <button class="ps-edit-btn" data-type="warmer" style="font-size: 10px; padding: 6px 12px; background: #FDF2F8; border: 1px solid #FBCFE8; border-radius: 8px; color: #BE185D; cursor: pointer; font-weight: 600;">Warm</button>
                    <button class="ps-edit-btn" data-type="polite" style="font-size: 10px; padding: 6px 12px; background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; color: #047857; cursor: pointer; font-weight: 600;">Polite</button>
                    <button class="ps-regenerate-btn" style="font-size: 10px; padding: 6px 12px; background: #EEF2FF; border: 1px solid #C7D2FE; border-radius: 8px; color: #4338CA; cursor: pointer; font-weight: 600;">Retry</button>
                </div>

                <div style="position: relative; background: #f8fafc; padding: 20px; border-radius: 20px; border: 1.5px solid #f1f5f9; margin-bottom: 20px;">
                    <div id="ps-suggestion-text" style="line-height: 1.6; font-size: 15px; color: #0F172A; font-weight: 600;">"${suggestion}"</div>
                </div>
            </div>
            <div style="display: flex; gap: 10px;">
                <button id="ps-accept" style="
                    flex: 1.5;
                    background: #6366F1; 
                    color: white; 
                    border: none; 
                    padding: 12px; 
                    border-radius: 14px; 
                    font-size: 14px; 
                    font-weight: 700; 
                    cursor: pointer;
                    transition: all 0.2s;
                    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
                ">Send reply</button>
                <button id="ps-draft" style="
                    flex: 1;
                    background: #F3F4F6; 
                    color: #4B5563; 
                    border: 1px solid #E5E7EB; 
                    padding: 12px; 
                    border-radius: 14px; 
                    font-size: 14px; 
                    font-weight: 600; 
                    cursor: pointer;
                    transition: all 0.2s;
                ">Edit</button>
                <button id="ps-reject" style="
                    flex: 0.8;
                    background: transparent; 
                    color: #9CA3AF; 
                    border: 1px solid #E5E7EB; 
                    padding: 12px; 
                    border-radius: 14px; 
                    font-size: 14px; 
                    font-weight: 600; 
                    cursor: pointer;
                    transition: all 0.2s;
                ">Skip</button>
            </div>
        `;

        document.body.appendChild(suggestionBox);

        // Show 'regenerated' badge if this was a retry
        if (data._regenerating) {
            const badge = suggestionBox.querySelector('#ps-regenerated-badge');
            if (badge) {
                badge.style.opacity = '1';
                setTimeout(() => {
                    badge.style.opacity = '0';
                }, 3000);
            }
        }

        // --- Logic Handlers (Promise-based for awaiting completion) ---
        return new Promise(resolve => {
            const editBtns = suggestionBox.querySelectorAll('.ps-edit-btn');
            const suggestionText = suggestionBox.querySelector('#ps-suggestion-text');
            const acceptBtn = document.getElementById('ps-accept');
            const draftBtn = document.getElementById('ps-draft');
            const rejectBtn = document.getElementById('ps-reject');
            const explainBtn = document.getElementById('ps-explain');
            const explainBox = document.getElementById('ps-explanation-box');

            let currentDraft = suggestion;

            const closeUI = (delay = 400) => {
                suggestionBox.style.opacity = '0';
                suggestionBox.style.transform = 'translateY(10px) scale(0.98)';
                setTimeout(() => suggestionBox.remove(), delay);
            };

            acceptBtn.onclick = () => {
                closeUI();
                this.sendApprovedMessage({
                    platform,
                    conversationId: convId,
                    message: currentDraft,
                    sender: sender || 'Unknown',
                    originalSuggestion: suggestion
                });
                resolve({ approved: true, message: currentDraft });
            };

            draftBtn.onclick = () => {
                closeUI();
                chrome.runtime.sendMessage({
                    type: 'INSERT_MESSAGE',
                    data: {
                        platform: platform,
                        message: currentDraft
                    }
                });
                resolve({ approved: true, type: 'drafted', message: currentDraft });
            };

            rejectBtn.onclick = () => {
                closeUI();
                resolve({ approved: false });
            };

            editBtns.forEach(btn => {
                btn.onclick = async () => {
                    const type = btn.dataset.type;
                    suggestionText.style.opacity = '0.5';
                    btn.textContent = '...';

                    try {
                        chrome.runtime.sendMessage({
                            type: 'ONE_CLICK_EDIT',
                            data: { draft: currentDraft, editType: type, platform: platform, conversationId: convId }
                        }, (response) => {
                            suggestionText.style.opacity = '1';
                            // ... (existing btn text updates)
                            if (type === 'polite') btn.textContent = '✨ Polite';
                            if (type === 'shorter') btn.textContent = '✂️ Short';
                            if (type === 'warmer') btn.textContent = '🔥 Warm';
                            if (type === 'grammar') btn.textContent = '📝 Fix';

                            if (response && response.success && response.suggestion) {
                                currentDraft = response.suggestion;
                                suggestionText.textContent = `"${currentDraft}"`;
                            }
                        });
                    } catch (error) {
                        console.warn('PersonaSync AI: Failed to send edit request:', error);
                        suggestionText.style.opacity = '1';
                        // Restore button text
                        if (type === 'polite') btn.textContent = '✨ Polite';
                        if (type === 'shorter') btn.textContent = '✂️ Short';
                        if (type === 'warmer') btn.textContent = '🔥 Warm';
                        if (type === 'grammar') btn.textContent = '📝 Fix';
                    }
                };
            });

            // --- Regenerate Handler ---
            const regenerateBtn = suggestionBox.querySelector('.ps-regenerate-btn');
            if (regenerateBtn) {
                regenerateBtn.onclick = () => {
                    closeUI(200); // Close current UI immediately
                    // Re-request using original inputs
                    this.requestSuggestion({
                        incomingMessage: data.incomingMessage || "",
                        platform: platform,
                        conversationId: convId,
                        sender: sender,
                        _regenerating: true // flag to trigger badge
                    });
                    resolve({ approved: false, reason: 'regeneration' });
                };
            }

            if (explainBtn && explainBox) {
                explainBtn.onclick = (e) => {
                    e.stopPropagation();
                    const isVisible = explainBox.style.display === 'block';
                    explainBox.style.display = isVisible ? 'none' : 'block';
                    explainBtn.innerHTML = isVisible ? '🔍' : '✖';
                    explainBtn.style.background = isVisible ? 'none' : 'rgba(161, 138, 255, 0.2)';
                };
            }

            // Visual Polish & Hover Status
            acceptBtn.onmouseover = () => { acceptBtn.style.transform = 'translateY(-2px)'; acceptBtn.style.boxShadow = '0 6px 16px rgba(124, 92, 255, 0.4)'; };
            acceptBtn.onmouseout = () => { acceptBtn.style.transform = 'translateY(0)'; acceptBtn.style.boxShadow = '0 4px 12px rgba(124, 92, 255, 0.3)'; };

            [draftBtn, rejectBtn].forEach(btn => {
                if (!btn) return;
                btn.onmouseover = () => {
                    btn.style.background = 'rgba(255, 255, 255, 0.1)';
                    if (btn === rejectBtn) btn.style.color = '#fff';
                };
                btn.onmouseout = () => {
                    btn.style.background = btn === draftBtn ? 'rgba(124, 92, 255, 0.15)' : 'rgba(255, 255, 255, 0.05)';
                    if (btn === rejectBtn) btn.style.color = '#ccc';
                };
            });

            // Auto-dismiss after 45 seconds of inactivity
            setTimeout(() => {
                if (document.getElementById('persona-sync-suggestion')) {
                    closeUI(600);
                    resolve({ approved: false, reason: 'timeout' });
                }
            }, 45000);
        });
    }

    sendApprovedMessage(data) {
        // Record Productivity Stat
        if (data.message) {
            try {
                chrome.runtime.sendMessage({
                    type: 'RECORD_PRODUCTIVITY_STAT',
                    data: {
                        messageLength: data.message.length,
                        timestamp: Date.now()
                    }
                });
            } catch (error) {
                console.warn('PersonaSync AI: Failed to record productivity stat:', error);
            }
        }

        if (data.originalSuggestion && data.message) {
            try {
                chrome.runtime.sendMessage({
                    type: 'RECORD_FEEDBACK',
                    data: {
                        platform: data.platform,
                        conversationId: data.conversationId,
                        original: data.originalSuggestion,
                        sent: data.message
                    }
                });
            } catch (error) {
                console.warn('PersonaSync AI: Failed to record feedback:', error);
            }
        }

        // Add error handling for the final message send
        try {
            chrome.runtime.sendMessage({ type: 'APPROVE_MESSAGE', data }, (response) => {
                if (chrome.runtime.lastError) {
                    console.warn('PersonaSync AI: Error sending approval message:', chrome.runtime.lastError);
                } else if (response?.success) {
                    console.log('PersonaSync AI: Message delivered to platform');
                }
            });
        } catch (error) {
            console.error('PersonaSync AI: Failed to send approval message:', error);
        }
    }
}

// Global export
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncSuggestionManager = new SuggestionManager();
        console.log('PersonaSync AI: Suggestion Manager initialized');
    }
})();
