document.addEventListener('DOMContentLoaded', () => {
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

    // ---- Navigation Logic ----
    function showStep(stepNum) {
        // Validation for step 2
        if (stepNum > 2 && !userSettings.tone) {
            // Shake the cards to indicate required selection if no tone selected (though casual is default here)
            return;
        }

        // Hide all
        Object.values(steps).forEach(s => {
            s.style.display = 'none';
            s.classList.remove('active');
        });

        // Show current
        steps[stepNum].style.display = 'flex';
        // Small delay to trigger CSS transition/animation
        setTimeout(() => steps[stepNum].classList.add('active'), 10);

        // Update Progress
        progressBar.style.width = `${(stepNum / 4) * 100}%`;
        currentStep = stepNum;
    }

    // ---- Event Listeners ----

    // Step 1 -> 2
    btnStart.addEventListener('click', () => showStep(2));

    // Step 2 -> 3
    toneCards.forEach(card => {
        card.addEventListener('click', () => {
            // visual selection
            toneCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');

            // set state
            userSettings.tone = card.dataset.tone;
        });
    });

    btnStep2.addEventListener('click', () => {
        // Enforce selection if somehow missed
        if (!document.querySelector('.selection-card.selected')) {
            userSettings.tone = 'casual'; // default
            document.querySelector('[data-tone="casual"]').classList.add('selected');
        }
        showStep(3);
        updatePreview(); // Initial update
    });

    // Step 3 -> 4
    btnStep3.addEventListener('click', () => showStep(4));

    // Step 4 -> Finish
    btnFinish.addEventListener('click', async () => {
        // Save Everything
        const preferences = {
            styleOverride: 'auto', // Keep auto as main setting, but we seed the "baseline"
            emojiIntensity: parseInt(userSettings.emojiIntensity),
            responseSpeed: 50, // default
            // Seed a "contact profile" hint?
            userTonePreference: userSettings.tone,
            replyLengthPreference: parseInt(userSettings.replyLength)
        };

        // Save to Sync
        await new Promise(r => chrome.storage.sync.set({ uiPrefs: preferences }, r));

        // Save Onboarding Complete Flag & toggle learning
        await new Promise(r => chrome.storage.local.set({
            onboardingComplete: true,
            dataCollectionEnabled: checkLearning.checked
        }, r));

        // Close or Redirect
        window.location.href = "popup.html";
    });


    // ---- Live Preview Logic ----
    function updatePreview() {
        // Simple heuristic for preview text
        const baseMsg = "I received the files, will check shortly.";
        let finalMsg = baseMsg;

        // 1. Tone
        if (userSettings.tone === 'casual') {
            finalMsg = "got the files, checking soon.";
        } else if (userSettings.tone === 'professional') {
            finalMsg = "I have received the files and will review them shortly.";
        } else if (userSettings.tone === 'funny') {
            finalMsg = "Files received! Time to dive in! 🏊‍♂️";
        }

        // 2. Length
        const len = parseInt(userSettings.replyLength);
        if (len < 30) {
            // Shorten
            if (userSettings.tone === 'casual') finalMsg = "files received checking soon";
            else if (userSettings.tone === 'professional') finalMsg = "Files received.";
            else finalMsg = "Got em!";
        } else if (len > 70) {
            // Lengthen
            if (userSettings.tone === 'casual') finalMsg = "hey got the files! thanks for sending them over, i'll take a look in a bit.";
            else if (userSettings.tone === 'professional') finalMsg = "Thank you for sending the files. I have received them and will proceed with the review process shortly.";
            else finalMsg = "Woohoo! Files secured! 📂 Thanks a bunch, will check 'em out ASAP!";
        }

        // 3. Emojis
        const emo = parseInt(userSettings.emojiIntensity);
        if (emo > 60) {
            if (!finalMsg.includes('📂')) finalMsg += " 👍";
            if (userSettings.tone === 'funny' && emo > 80) finalMsg += " 🔥";
        } else if (emo < 20) {
            // Strip emojis
            finalMsg = finalMsg.replace(/[\u{1F600}-\u{1F64F}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F300}-\u{1F5FF}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F680}-\u{1F6FF}]/gu, "");
            finalMsg = finalMsg.replace(/[\u{1F700}-\u{1F77F}]/gu, "");
        }

        livePreview.textContent = finalMsg;
    }

    // Input Listeners
    emojiRange.addEventListener('input', (e) => {
        userSettings.emojiIntensity = e.target.value;
        const val = parseInt(e.target.value);
        if (val < 30) emojiValLabel.textContent = "None";
        else if (val < 70) emojiValLabel.textContent = "Some";
        else emojiValLabel.textContent = "Lots";
        updatePreview();
    });

    lengthRange.addEventListener('input', (e) => {
        userSettings.replyLength = e.target.value;
        const val = parseInt(e.target.value);
        if (val < 30) lengthValLabel.textContent = "Short";
        else if (val < 70) lengthValLabel.textContent = "Balanced";
        else lengthValLabel.textContent = "Detailed";
        updatePreview();
    });

    // Initialize Default Selection
    document.querySelector('[data-tone="casual"]').click();
});
