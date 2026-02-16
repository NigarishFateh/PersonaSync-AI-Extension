document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const isTrainingMode = urlParams.get('mode') === 'training';

    const welcomeTitle = document.getElementById('welcomeTitle');
    const welcomeSubtitle = document.getElementById('welcomeSubtitle');
    const heroIcon = document.getElementById('heroIcon');
    const finishTitle = document.getElementById('finishTitle');
    const finishSubtitle = document.getElementById('finishSubtitle');

    // ---- DOM Elements ----
    const steps = {
        1: document.getElementById('step1'),
        2: document.getElementById('step2'),
        3: document.getElementById('step3'),
        4: document.getElementById('step4')
    };

    const progressBar = document.getElementById('progressBar');

    // Navigation Buttons
    const btnStart = document.getElementById('btnStart');
    const btnStep2 = document.getElementById('btnStep2');
    const btnStep3 = document.getElementById('btnStep3');
    const btnFinish = document.getElementById('btnFinish');
    const backButtons = document.querySelectorAll('[data-back-to]');

    // Step 2: Cards
    const toneCards = document.querySelectorAll('.selection-card');

    // Step 3: Sliders & Preview
    const emojiRange = document.getElementById('emojiRange');
    const lengthRange = document.getElementById('lengthRange');
    const livePreview = document.getElementById('livePreview');
    const emojiValLabel = document.getElementById('emojiVal');
    const lengthValLabel = document.getElementById('lengthVal');

    // Step 4: Settings
    const checkLearning = document.getElementById('checkLearning');

    // ---- State ----
    let currentStep = 1;
    let userSettings = {
        tone: 'casual',
        emojiIntensity: 50,
        replyLength: 50
    };

    if (isTrainingMode) {
        if (heroIcon) heroIcon.textContent = '🎯';
        if (welcomeTitle) welcomeTitle.textContent = "Teach PersonaSync your style";
        if (welcomeSubtitle) welcomeSubtitle.innerHTML = "This takes about <b>2 minutes</b>. You'll see a before/after preview in real time.";
        if (finishTitle) finishTitle.textContent = "Style saved!";
        if (finishSubtitle) finishSubtitle.textContent = "Nice. I’ll use this baseline immediately for new suggestions.";
    }

    // ---- Navigation Logic ----
    function showStep(stepNum) {
        // Validation for step 2 (optional check, though casual is default)
        if (stepNum > 2 && !userSettings.tone) {
            const cards = document.querySelector('.selection-grid');
            cards.classList.add('shake');
            setTimeout(() => cards.classList.remove('shake'), 400);
            return;
        }

        // Hide all
        Object.values(steps).forEach(s => {
            s.classList.remove('active');
        });

        // Show current
        steps[stepNum].classList.add('active');

        // Auto-scroll to top on step change
        window.scrollTo({ top: 0, behavior: 'instant' });

        // Update Progress
        progressBar.style.width = `${(stepNum / 4) * 100}%`;
        currentStep = stepNum;

        // Refresh preview if moving to step 3
        if (stepNum === 3) {
            updatePreview();
        }
    }

    // ---- Event Listeners ----

    // Step 1 -> 2
    btnStart.addEventListener('click', () => showStep(2));

    // Step 2: Selection
    toneCards.forEach(card => {
        card.addEventListener('click', () => {
            toneCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            userSettings.tone = card.dataset.tone;

            // Subtle haptic-like scaling
            card.style.transform = 'scale(0.95)';
            setTimeout(() => card.style.transform = 'scale(1.05)', 80);
        });
    });

    btnStep2.addEventListener('click', () => {
        if (!userSettings.tone) {
            userSettings.tone = 'casual';
            document.querySelector('[data-tone="casual"]').classList.add('selected');
        }
        showStep(3);
    });

    // Step 3 -> 4
    btnStep3.addEventListener('click', () => showStep(4));

    // Back Buttons
    backButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = parseInt(btn.dataset.backTo);
            showStep(target);
        });
    });

    // Step 4 -> Finish
    btnFinish.addEventListener('click', async () => {
        // visual feedback
        btnFinish.textContent = "Syncing...";
        btnFinish.style.opacity = "0.7";
        btnFinish.disabled = true;

        const toneMap = {
            casual: 'casual',
            semi_formal: 'semi-formal',
            formal: 'formal'
        };

        const preferences = {
            styleOverride: 'auto',
            emojiIntensity: parseInt(userSettings.emojiIntensity),
            responseSpeed: 50,
            userTonePreference: toneMap[userSettings.tone] || 'casual',
            replyLengthPreference: parseInt(userSettings.replyLength)
        };

        try {
            // Save to Sync
            await new Promise((resolve, reject) => {
                chrome.storage.sync.set({ uiPrefs: preferences }, () => {
                    if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
                    else resolve();
                });
            });

            // Save Onboarding Complete Flag
            await new Promise((resolve, reject) => {
                chrome.storage.local.set({
                    onboardingComplete: true,
                    dataCollectionEnabled: checkLearning.checked
                }, () => {
                    if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
                    else resolve();
                });
            });

            // Smooth exit
            document.body.style.opacity = '0';
            setTimeout(() => {
                window.location.href = "popup.html";
            }, 300);
        } catch (e) {
            console.error('PersonaSync: Onboarding save failed:', e);
            btnFinish.textContent = "Error - Try Again";
            btnFinish.disabled = false;
        }
    });

    // ---- Live Preview Logic ----
    function updatePreview() {
        if (!livePreview) return;

        let finalMsg = "Got them — I’ll check soon.";

        // 1. Tone
        if (userSettings.tone === 'casual') {
            finalMsg = "got them — i'll check soon";
        } else if (userSettings.tone === 'semi_formal' || userSettings.tone === 'polite') {
            finalMsg = "Got them — I’ll take a look shortly.";
        } else if (userSettings.tone === 'formal' || userSettings.tone === 'pro') {
            finalMsg = "I’ve received the files and will review them shortly.";
        }

        // 2. Length
        const len = parseInt(userSettings.replyLength);
        if (len < 30) {
            if (userSettings.tone === 'casual') finalMsg = "got it, checking soon";
            else if (userSettings.tone === 'semi_formal' || userSettings.tone === 'polite') finalMsg = "Got it — will check shortly.";
            else finalMsg = "Files received.";
        } else if (len > 70) {
            if (userSettings.tone === 'casual') finalMsg = "got them — thanks for sending. i'll check in a bit and get back to you.";
            else if (userSettings.tone === 'semi_formal' || userSettings.tone === 'polite') finalMsg = "Got them — thanks for sending these over. I’ll review shortly and follow up.";
            else finalMsg = "Thank you for sending the files. I’ve received them and will review them shortly before I follow up.";
        }

        // 3. Emojis
        const emo = parseInt(userSettings.emojiIntensity);
        if (emo > 60) {
            if (!finalMsg.includes('👍')) finalMsg += " 👍";
            if (emo > 85) finalMsg += " ✨";
        } else if (emo < 20) {
            // Strip emojis
            finalMsg = finalMsg.replace(/[\u{1F600}-\u{1F64F}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F300}-\u{1F5FF}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F680}-\u{1F6FF}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F700}-\u{1F77F}]/gu, "");
        }

        // Animated update
        livePreview.style.opacity = '0';
        livePreview.style.transform = 'translateY(5px)';
        setTimeout(() => {
            livePreview.textContent = finalMsg;
            livePreview.style.opacity = '1';
            livePreview.style.transform = 'translateY(0)';
        }, 150);
    }

    // Input Listeners
    if (emojiRange) {
        emojiRange.addEventListener('input', (e) => {
            userSettings.emojiIntensity = e.target.value;
            const val = parseInt(e.target.value);
            if (val < 30) emojiValLabel.textContent = "None";
            else if (val < 70) emojiValLabel.textContent = "Balanced";
            else emojiValLabel.textContent = "Lots";
            updatePreview();
        });
    }

    if (lengthRange) {
        lengthRange.addEventListener('input', (e) => {
            userSettings.replyLength = e.target.value;
            const val = parseInt(e.target.value);
            if (val < 30) lengthValLabel.textContent = "Concise";
            else if (val < 70) lengthValLabel.textContent = "Balanced";
            else lengthValLabel.textContent = "Detailed";
            updatePreview();
        });
    }

    // Initialize Default Selection
    const defaultTone = document.querySelector('[data-tone="casual"]');
    if (defaultTone) defaultTone.click();
});
