/**
 * Suggestion Manager v2.2
 */

class SuggestionManager {
    constructor() {
        this.approvalService = null;
        this.approvalMode = 'auto-send';
        this.init();
    }

    async init() {
        let attempts = 0;
        while (!window.PersonaSyncApprovalService && attempts < 50) {
            await new Promise(r => setTimeout(r, 100));
            attempts++;
        }
        if (window.PersonaSyncApprovalService) this.approvalService = window.PersonaSyncApprovalService;

        chrome.storage.local.get(['approvalMode'], (data) => {
            this.approvalMode = data.approvalMode || 'auto-send';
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
                // Handle async response properly
                this.showSuggestion(message.data).then(res => {
                    try {
                        sendResponse({ success: true, data: res });
                    } catch (error) {
                        // Channel might be closed, log but don't crash
                        console.warn('PersonaSync AI: Message channel closed when sending suggestion response:', error.message);
                    }
                }).catch(error => {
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
            selectedModel: null
        };

        chrome.storage.local.get(['uiPrefs'], (prefs) => {
            const uiPrefs = prefs.uiPrefs || {};
            payload.selectedModel = uiPrefs.selectedModel || null;

            chrome.runtime.sendMessage({ type: 'GENERATE_REPLY', data: payload }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error('PersonaSync AI: Runtime error:', chrome.runtime.lastError.message);
                    this.hideThinkingIndicator();
                    return;
                }

                this.hideThinkingIndicator();

                if (response?.success && response.data?.success) {
                    this.showSuggestion(response.data);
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
        });
    }

    showThinkingIndicator() {
        if (document.getElementById('persona-sync-thinking')) return;
        const indicator = document.createElement('div');
        indicator.id = 'persona-sync-thinking';

        // Premium Glassmorphism Thinking Indicator
        indicator.style.cssText = `
            position: fixed; 
            bottom: 30px; 
            right: 30px; 
            background: rgba(20, 20, 30, 0.7);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            color: white; 
            padding: 12px 24px; 
            border-radius: 100px; 
            font-size: 13px; 
            font-weight: 600; 
            z-index: 10000; 
            display: flex; 
            align-items: center; 
            gap: 12px; 
            border: 1px solid rgba(124, 92, 255, 0.3); 
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4), 0 0 15px rgba(124, 92, 255, 0.2);
            animation: ps-pulse 2s infinite ease-in-out, ps-slideIn 0.4s ease-out;
            letter-spacing: 0.5px;
        `;

        indicator.innerHTML = `
            <div style="display: flex; gap: 4px;">
                <span style="width: 5px; height: 5px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0s;"></span>
                <span style="width: 5px; height: 5px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0.2s;"></span>
                <span style="width: 5px; height: 5px; background: #7c5cff; border-radius: 50%; animation: ps-blink 1.4s infinite 0.4s;"></span>
            </div>
            <span>AI Simulation active...</span>
        `;
        document.body.appendChild(indicator);
    }

    hideThinkingIndicator() {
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
        const storage = await new Promise(resolve => chrome.storage.local.get(['approvalMode'], resolve));
        this.approvalMode = storage.approvalMode || 'auto-send';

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

        // If not auto-sending (Manual mode OR Requires Approval), insert the draft automatically
        // This handles the "first message written but not sent" requirement
        console.log('PersonaSync AI: Auto-inserting draft message (Manual Approval Required)');
        chrome.runtime.sendMessage({
            type: 'INSERT_MESSAGE',
            data: {
                platform: platform,
                message: suggestion
            }
        });

        // --- Manual Approval UI ---
        const existing = document.getElementById('persona-sync-suggestion');
        if (existing) existing.remove();

        const suggestionBox = document.createElement('div');
        suggestionBox.id = 'persona-sync-suggestion';
        suggestionBox.style.cssText = `
            position: fixed;
            bottom: 40px;
            right: 40px;
            background: rgba(25, 25, 35, 0.85);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            color: #f0f0f5;
            padding: 24px;
            border-radius: 20px;
            z-index: 2147483647;
            max-width: 350px;
            box-shadow: 0 15px 45px rgba(0, 0, 0, 0.6), 0 0 20px rgba(124, 92, 255, 0.15);
            border: 1px solid rgba(255, 255, 255, 0.1);
            animation: ps-slideIn 0.4s cubic-bezier(0.18, 0.89, 0.32, 1.28);
            font-family: 'Inter', -apple-system, system-ui, sans-serif;
        `;

        const burnoutWarning = data.isBurnout ? `
            <div style="
                background: rgba(255, 107, 107, 0.2); 
                border: 1px solid #ff6b6b; 
                padding: 8px; 
                border-radius: 10px; 
                margin-bottom: 12px; 
                font-size: 11px; 
                color: #ff9e9e; 
                font-weight: 700; 
                display: flex; 
                align-items: center; 
                gap: 8px;
            ">
                <span style="font-size: 14px;">🔥</span>
                <span>ANTI-BURNOUT MODE ACTIVE: Auto-replies paused due to high message volume.</span>
            </div>
        ` : '';

        const riskWarnings = (data.sentimentRisks && data.sentimentRisks.length > 0) ? `
            <div style="
                background: rgba(255, 193, 7, 0.15); 
                border: 1px solid rgba(255, 193, 7, 0.5); 
                padding: 10px; 
                border-radius: 12px; 
                margin-bottom: 12px; 
                font-size: 11px; 
                color: #ffca28; 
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

        const liteAiBadge = data.isLite ? `
            <div style="
                background: rgba(124, 92, 255, 0.2); 
                border: 1px solid #7c5cff; 
                padding: 4px 10px; 
                border-radius: 20px; 
                font-size: 10px; 
                color: #bfaaff; 
                font-weight: 700; 
                display: flex; 
                align-items: center; 
                gap: 4px;
                position: absolute;
                top: -12px;
                right: 20px;
                box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            ">
                <span>⚡</span>
                <span>Lite AI (Offline)</span>
            </div>
        ` : '';

        suggestionBox.innerHTML = `
            ${liteAiBadge}
            ${burnoutWarning}
            ${riskWarnings}
            <div style="margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #a18aff; font-weight: 800;">Persona AI Output</div>
                    <button id="ps-explain" style="
                        background: none; 
                        border: 1px solid rgba(161, 138, 255, 0.4); 
                        color: #a18aff; 
                        font-size: 11px; 
                        padding: 0; 
                        width: 20px;
                        height: 20px;
                        border-radius: 50%; 
                        cursor: pointer;
                        font-weight: 700;
                        transition: all 0.2s;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    ">🔍</button>
                </div>

                <!-- Draft Actions Toolbar -->
                <div style="display: flex; gap: 6px; margin-bottom: 8px; overflow-x: auto; padding-bottom: 4px;">
                    <button class="ps-edit-btn" data-type="polite" style="font-size: 10px; padding: 4px 8px; background: rgba(255,255,255,0.1); border: none; border-radius: 4px; color: #ddd; cursor: pointer;">✨ Polite</button>
                    <button class="ps-edit-btn" data-type="shorter" style="font-size: 10px; padding: 4px 8px; background: rgba(255,255,255,0.1); border: none; border-radius: 4px; color: #ddd; cursor: pointer;">✂️ Short</button>
                    <button class="ps-edit-btn" data-type="warmer" style="font-size: 10px; padding: 4px 8px; background: rgba(255,255,255,0.1); border: none; border-radius: 4px; color: #ddd; cursor: pointer;">🔥 Warm</button>
                    <button class="ps-edit-btn" data-type="grammar" style="font-size: 10px; padding: 4px 8px; background: rgba(255,255,255,0.1); border: none; border-radius: 4px; color: #ddd; cursor: pointer;">📝 Fix</button>
                </div>

                <div id="ps-suggestion-text" style="line-height: 1.6; font-size: 15px; color: #fff; font-weight: 500; font-style: italic;">"${suggestion}"</div>
                
                <div id="ps-explanation-box" style="
                    display: none; 
                    margin-top: 12px; 
                    padding: 10px; 
                    background: rgba(124, 92, 255, 0.1); 
                    border-radius: 10px; 
                    font-size: 11px; 
                    color: #d1c5ff; 
                    line-height: 1.5;
                    border-left: 2px solid #7c5cff;
                ">
                    <strong>Transparency Report:</strong><br>
                    • ${(data.explanation || data.detailedExplanation || "I followed your general communication style.").replace(/\. /g, '.<br>• ')}
                </div>
            </div>
            <div style="display: flex; gap: 12px;">
                <button id="ps-accept" style="
                    flex: 1;
                    background: linear-gradient(135deg, #7c5cff 0%, #5a4fcf 100%); 
                    color: white; 
                    border: none; 
                    padding: 10px 16px; 
                    border-radius: 12px; 
                    font-size: 13px; 
                    font-weight: 700; 
                    cursor: pointer;
                    transition: all 0.2s;
                    box-shadow: 0 4px 12px rgba(124, 92, 255, 0.3);
                ">Send Reply</button>
                <button id="ps-reject" style="
                    background: rgba(255, 255, 255, 0.05); 
                    color: #ccc; 
                    border: 1px solid rgba(255, 255, 255, 0.1); 
                    padding: 10px 16px; 
                    border-radius: 12px; 
                    font-size: 13px; 
                    font-weight: 600; 
                    cursor: pointer;
                    transition: all 0.2s;
                ">Dismiss</button>
            </div>
        `;

        document.body.appendChild(suggestionBox);

        // --- Edit Logic ---
        const editBtns = suggestionBox.querySelectorAll('.ps-edit-btn');
        const suggestionText = suggestionBox.querySelector('#ps-suggestion-text');

        let currentDraft = suggestion; // Track local state of draft

        editBtns.forEach(btn => {
            btn.onclick = async () => {
                const type = btn.dataset.type;

                // UI Feedback: Loading state
                suggestionText.style.opacity = '0.5';
                btn.textContent = '...';

                chrome.runtime.sendMessage({
                    type: 'ONE_CLICK_EDIT',
                    data: {
                        draft: currentDraft,
                        editType: type,
                        platform: platform,
                        conversationId: convId
                    }
                }, (response) => {
                    // UI Feedback: Reset
                    suggestionText.style.opacity = '1';

                    if (type === 'polite') btn.textContent = '✨ Polite';
                    if (type === 'shorter') btn.textContent = '✂️ Short';
                    if (type === 'warmer') btn.textContent = '🔥 Warm';
                    if (type === 'grammar') btn.textContent = '📝 Fix';

                    if (response && response.success && response.suggestion) {
                        currentDraft = response.suggestion;
                        suggestionText.textContent = `"${currentDraft}"`;

                        // Also update the hidden logic so that "Send Reply" sends the NEW draft
                        // We need to update the onclick handler for Accept button to use the new draft
                        const accept = document.getElementById('ps-accept');
                        accept.onclick = () => {
                            suggestionBox.style.opacity = '0';
                            suggestionBox.style.transform = 'scale(0.95)';
                            setTimeout(() => suggestionBox.remove(), 200);
                            console.log(`PersonaSync AI: Sending edited draft: ${currentDraft}`);
                            this.sendApprovedMessage({
                                platform,
                                conversationId: convId,
                                message: currentDraft,
                                sender: sender || 'Unknown',
                                originalSuggestion: suggestion // Keep tracking original for feedback loop diffs
                            });
                            // Don't resolve here because we are inside the edit button handler, but the outer promise is waiting
                        };
                    }
                });
            };
        });

        // Explainer Logic
        const explainBtn = document.getElementById('ps-explain');
        const explainBox = document.getElementById('ps-explanation-box');
        if (explainBtn && explainBox) {
            explainBtn.innerHTML = '🔍'; // Initial icon
            explainBtn.onclick = (e) => {
                e.stopPropagation();
                const isVisible = explainBox.style.display === 'block';
                explainBox.style.display = isVisible ? 'none' : 'block';
                explainBtn.innerHTML = isVisible ? '🔍' : '✖';
                explainBtn.style.background = isVisible ? 'none' : 'rgba(161, 138, 255, 0.2)';
            };
        }

        // Hover effects
        const acceptBtn = document.getElementById('ps-accept');
        const rejectBtn = document.getElementById('ps-reject');

        acceptBtn.onmouseover = () => { acceptBtn.style.transform = 'translateY(-2px)'; acceptBtn.style.boxShadow = '0 6px 16px rgba(124, 92, 255, 0.4)'; };
        acceptBtn.onmouseout = () => { acceptBtn.style.transform = 'translateY(0)'; acceptBtn.style.boxShadow = '0 4px 12px rgba(124, 92, 255, 0.3)'; };

        rejectBtn.onmouseover = () => { rejectBtn.style.background = 'rgba(255, 255, 255, 0.1)'; rejectBtn.style.color = '#fff'; };
        rejectBtn.onmouseout = () => { rejectBtn.style.background = 'rgba(255, 255, 255, 0.05)'; rejectBtn.style.color = '#ccc'; };

        return new Promise(resolve => {
            acceptBtn.onclick = () => {
                suggestionBox.style.opacity = '0';
                suggestionBox.style.transform = 'scale(0.95)';
                setTimeout(() => suggestionBox.remove(), 200);
                this.sendApprovedMessage({ platform, conversationId: convId, message: suggestion, sender: sender || 'Unknown', originalSuggestion: suggestion });
                resolve({ approved: true, message: suggestion });
            };

            rejectBtn.onclick = () => {
                suggestionBox.style.opacity = '0';
                setTimeout(() => suggestionBox.remove(), 200);
                resolve({ approved: false });
            };

            // Auto-dismiss
            setTimeout(() => {
                if (document.getElementById('persona-sync-suggestion')) {
                    suggestionBox.style.opacity = '0';
                    setTimeout(() => suggestionBox.remove(), 500);
                    resolve({ approved: false });
                }
            }, 15000);
        });
    }

    sendApprovedMessage(data) {
        // Record Productivity Stat
        if (data.message) {
            chrome.runtime.sendMessage({
                type: 'RECORD_PRODUCTIVITY_STAT',
                data: {
                    messageLength: data.message.length,
                    timestamp: Date.now()
                }
            });
        }

        if (data.originalSuggestion && data.message) {
            chrome.runtime.sendMessage({
                type: 'RECORD_FEEDBACK',
                data: {
                    platform: data.platform,
                    conversationId: data.conversationId,
                    original: data.originalSuggestion,
                    sent: data.message
                }
            });
        }
        chrome.runtime.sendMessage({ type: 'APPROVE_MESSAGE', data }, (response) => {
            if (response?.success) console.log('PersonaSync AI: Message delivered to platform');
        });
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
