// PersonaSync AI - Background Service Worker
// Handles extension lifecycle, message passing, and background tasks

console.log('PersonaSync AI: Service Worker initialized');

// Installation event
chrome.runtime.onInstalled.addListener((details) => {
  console.log('PersonaSync AI: Extension installed/updated', details.reason);
  
  // Initialize default storage
  chrome.storage.local.set({
    isEnabled: true,
    platforms: {
      whatsapp: { enabled: true, personas: [] },
      discord: { enabled: true, personas: [] },
      googleChat: { enabled: true, personas: [] },
      instagram: { enabled: true, personas: [] }
    },
    settings: {
      autoSync: true,
      notifications: true
    }
  }, () => {
    console.log('PersonaSync AI: Default settings initialized');
  });
});

// Message listener for communication between content scripts and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('PersonaSync AI: Message received', message);
  
  switch (message.type) {
    case 'PLATFORM_DETECTED':
      handlePlatformDetection(message.data, sender);
      sendResponse({ success: true });
      break;
      
    case 'SYNC_PERSONA':
      handlePersonaSync(message.data)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true; // Keep channel open for async response
      
    case 'GET_SETTINGS':
      chrome.storage.local.get(['settings', 'platforms'], (data) => {
        sendResponse({ success: true, data });
      });
      return true;
      
    case 'UPDATE_SETTINGS':
      chrome.storage.local.set(message.data, () => {
        sendResponse({ success: true });
      });
      return true;
      
    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

// Handle platform detection from content scripts
function handlePlatformDetection(data, sender) {
  console.log(`PersonaSync AI: Platform detected - ${data.platform}`, sender.tab);
  
  // Store active tab information
  chrome.storage.local.get(['activeTabs'], (result) => {
    const activeTabs = result.activeTabs || {};
    activeTabs[sender.tab.id] = {
      platform: data.platform,
      url: sender.tab.url,
      timestamp: Date.now()
    };
    
    chrome.storage.local.set({ activeTabs });
  });
}

// Handle persona synchronization
async function handlePersonaSync(data) {
  console.log('PersonaSync AI: Syncing persona', data);
  
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['platforms'], (result) => {
      const platforms = result.platforms || {};
      const platform = platforms[data.platform];
      
      if (!platform) {
        reject(new Error('Platform not found'));
        return;
      }
      
      // Add or update persona
      const personaIndex = platform.personas.findIndex(p => p.id === data.personaId);
      
      if (personaIndex >= 0) {
        platform.personas[personaIndex] = {
          ...platform.personas[personaIndex],
          ...data.personaData,
          lastUpdated: Date.now()
        };
      } else {
        platform.personas.push({
          id: data.personaId,
          ...data.personaData,
          created: Date.now(),
          lastUpdated: Date.now()
        });
      }
      
      platforms[data.platform] = platform;
      
      chrome.storage.local.set({ platforms }, () => {
        resolve({ personaId: data.personaId, platform: data.platform });
      });
    });
  });
}

// Tab update listener
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    console.log('PersonaSync AI: Tab updated', tabId, tab.url);
  }
});

// Tab removal listener - cleanup
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.get(['activeTabs'], (result) => {
    const activeTabs = result.activeTabs || {};
    delete activeTabs[tabId];
    chrome.storage.local.set({ activeTabs });
  });
});

// Keep service worker alive
chrome.runtime.onStartup.addListener(() => {
  console.log('PersonaSync AI: Browser started, service worker active');
});
