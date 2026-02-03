document.addEventListener('DOMContentLoaded', () => {
  const messagesList = document.getElementById('messagesList');
  const suggestedText = document.getElementById('suggestedText');
  const aiThinking = document.getElementById('aiThinking');
  const regenerateBtn = document.getElementById('regenerateBtn');
  const sendBtn = document.getElementById('sendBtn');
  const editBtn = document.getElementById('editBtn');
  const closeBtn = document.getElementById('closeBtn');

  // sample incoming messages
  const sample = [
    { author: 'Alex', text: 'Hey — can you share the meeting notes?' },
    { author: 'Rina', text: 'Are you available for a quick call?' },
    { author: 'Jordan', text: 'Loved your last update! Any ETA on the next one?'
    }
  ];

  function renderMessages(){
    messagesList.innerHTML = '';
    sample.forEach(m => {
      const li = document.createElement('li'); li.className='message-item';
      li.innerHTML = `<div class="message-author">${m.author}</div><div class="message-text">${m.text}</div>`;
      li.addEventListener('click', () => { suggestFor(m); });
      messagesList.appendChild(li);
    });
  }

  function suggestFor(message){
    aiThinking.hidden = false; suggestedText.value = '';
    // simulate AI
    setTimeout(() => {
      aiThinking.hidden = true;
      suggestedText.value = `Thanks ${message.author}! I'll send the notes shortly and propose some times for a call.`;
    }, 900);
  }

  regenerateBtn.addEventListener('click', () => { // regenerate simulated
    aiThinking.hidden = false; suggestedText.value='';
    setTimeout(() => { aiThinking.hidden = true; suggestedText.value = 'Regenerated reply — keeping it short and friendly.'; }, 900);
  });

  sendBtn.addEventListener('click', () => {
    const text = suggestedText.value.trim();
    if(!text) return;
    // In reality this would call content scripts or background messaging
    sendBtn.disabled = true; sendBtn.textContent = 'Sent';
    setTimeout(()=>{ sendBtn.disabled=false; sendBtn.textContent='Send'; },800);
  });

  editBtn.addEventListener('click', () => { suggestedText.focus(); });

  closeBtn.addEventListener('click', () => { window.close(); });

  // load dashboard settings for toggles
  chrome.storage.sync.get(['uiPrefs'], (res) => {
    const prefs = res.uiPrefs || {};
    const elAuto = document.getElementById('dashAutoSync');
    if(elAuto) elAuto.checked = !!prefs.autoSync;
    const elManual = document.getElementById('dashManualApproval');
    if(elManual) elManual.checked = !!prefs.manualApproval;
  });

  renderMessages();
});
