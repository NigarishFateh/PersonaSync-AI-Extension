// Debug Popup Script
const statusDiv = document.getElementById('status');
const logDiv = document.getElementById('log');

function addLog(message, type = 'info') {
    const time = new Date().toLocaleTimeString();
    const color = type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6';
    logDiv.innerHTML += `<div style="color: ${color}">[${time}] ${message}</div>`;
    logDiv.scrollTop = logDiv.scrollHeight;
}

function addStatus(message, type = 'info') {
    const div = document.createElement('div');
    div.className = `status-item ${type}`;
    div.textContent = message;
    statusDiv.appendChild(div);
}

// Initial checks
addLog('Debug popup loaded', 'success');
addLog(`Extension ID: ${chrome.runtime.id}`, 'info');

// Check onboarding status
chrome.storage.local.get(['onboardingComplete'], (result) => {
    const status = result.onboardingComplete;
    addStatus(`Onboarding Status: ${status ? '✅ Complete' : '❌ Not Complete'}`, status ? 'success' : 'error');
    addLog(`Onboarding complete: ${status}`, status ? 'success' : 'error');
});

// Check if files exist
fetch(chrome.runtime.getURL('src/ui/popup/popup.html'))
    .then(r => {
        addStatus(`popup.html: ${r.ok ? '✅ Found' : '❌ Missing'}`, r.ok ? 'success' : 'error');
        addLog(`popup.html status: ${r.status}`, r.ok ? 'success' : 'error');
    })
    .catch(e => {
        addStatus('popup.html: ❌ Error', 'error');
        addLog(`Error loading popup.html: ${e.message}`, 'error');
    });

fetch(chrome.runtime.getURL('src/ui/popup/popup.css'))
    .then(r => {
        addStatus(`popup.css: ${r.ok ? '✅ Found' : '❌ Missing'}`, r.ok ? 'success' : 'error');
        addLog(`popup.css status: ${r.status}`, r.ok ? 'success' : 'error');
    })
    .catch(e => {
        addStatus('popup.css: ❌ Error', 'error');
        addLog(`Error loading popup.css: ${e.message}`, 'error');
    });

// Button event listeners
document.getElementById('btnSetOnboarding').addEventListener('click', () => {
    chrome.storage.local.set({ onboardingComplete: true }, () => {
        addLog('Onboarding marked as complete!', 'success');
        addStatus('✅ Onboarding set to complete', 'success');
        setTimeout(() => {
            location.reload();
        }, 1000);
    });
});

document.getElementById('btnCheckStorage').addEventListener('click', () => {
    chrome.storage.local.get(null, (items) => {
        addLog('Storage contents:', 'info');
        addLog(JSON.stringify(items, null, 2), 'info');
        console.log('Full storage:', items);
    });
});

document.getElementById('btnTestFiles').addEventListener('click', () => {
    const files = [
        'src/ui/popup/popup.html',
        'src/ui/popup/popup.css',
        'src/ui/popup/popup.js',
        'src/ui/popup/onboarding.html',
        'logo.png'
    ];

    addLog('Testing file access...', 'info');
    files.forEach(file => {
        fetch(chrome.runtime.getURL(file))
            .then(r => addLog(`${file}: ${r.ok ? '✅' : '❌'} (${r.status})`, r.ok ? 'success' : 'error'))
            .catch(e => addLog(`${file}: ❌ ${e.message}`, 'error'));
    });
});

document.getElementById('btnOpenMain').addEventListener('click', () => {
    window.location.href = 'popup.html';
});
