// Import services
importScripts('../shared/EnvLoader.js');
importScripts('../core/ai/AIClient.js');
importScripts('../infrastructure/storage/ChatDatabase.js');
importScripts('../shared/ConversationHelpers.js');
importScripts('../core/personality/PersonalityEngine.js');
importScripts('../core/personality/Humanizer.js');
importScripts('../core/ai/ReplyService.js');
importScripts('../infrastructure/security/PrivacyManager.js');
importScripts('../infrastructure/security/RiskMitigation.js');
importScripts('../shared/RecoveryHandler.js');

// Initialize services
// personaSyncEngine is initialized in personalityEngine.js
const replyGenerator = new ReplyService();
const privacyManager = new PrivacyManager();
const riskMitigation = new RiskMitigation();
const recoveryHandler = self.PersonaSyncRecoveryHandler;

// Check on startup if user has consented
chrome.runtime.onStartup.addListener(() => {
  privacyManager.loadSettings().then(() => {
    if (!privacyManager.consentGiven) {
      console.log('PersonaSync AI: User consent not yet given - will show disclosure on popup open');
    }
  });
});// Installation event
chrome.runtime.onInstalled.addListener((details) => {
  console.log('PersonaSync AI: Extension installed/updated', details.reason);

  // Initialize database
  personaSyncDB.init()
    .then(() => console.log('PersonaSync AI: Database initialized during installation'))
    .catch(err => console.error('PersonaSync AI: Database initialization failed', err));

  // Initialize default storage
  chrome.storage.local.set({
    isEnabled: true,
    activeTabs: {},
    platforms: {
      whatsapp: { enabled: true, personas: [] },
      discord: { enabled: true, personas: [] },
      google_chat: { enabled: true, personas: [] },
      instagram: { enabled: true, personas: [] }
    },
    settings: {
      autoSync: true,
      notifications: true,
      approvalMode: 'auto-send'
    }
  }, () => {
    console.log('PersonaSync AI: Default settings initialized in local storage');
  });
});

// Message listener for communication between content scripts and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('PersonaSync AI: Message received', message.type);

  switch (message.type) {
    case 'PLATFORM_DETECTED':
      handlePlatformDetection(message.data, sender);
      sendResponse({ success: true });
      break;

    case 'CONTACT_DETECTED':
      (async () => {
        try {
          const { platform, contactName } = message.data;
          const tabId = sender.tab?.id;
          if (tabId) {
            // Store active contact for this tab for later use by popup
            const key = `activeContact_${tabId}`;
            await chrome.storage.local.set({ [key]: { platform, contactName, timestamp: Date.now() } });
            console.log(`PersonaSync AI: [ServiceWorker] Tracked active contact [${contactName}] for tab ${tabId}`);
          }
          sendResponse({ success: true });
        } catch (e) {
          console.error('PersonaSync AI: Error in CONTACT_DETECTED', e);
          sendResponse({ success: false, error: e.message });
        }
      })();
      return true;

    case 'MESSAGE_DETECTED':
      handleMessageDetected(message.data)
        .then(() => sendResponse({ success: true }))
        .catch(error => {
          console.error('PersonaSync AI: Error saving message', error);
          sendResponse({ success: false, error: error.message });
        });
      return true; // Keep channel open

    case 'SYNC_PERSONA':
      handlePersonaSync(message.data)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;

    case 'GET_CHAT_HISTORY':
      personaSyncDB.getMessages(message.platform, message.conversationId, message.limit)
        .then(messages => sendResponse({ success: true, data: messages }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;

    case 'GET_SETTINGS':
      chrome.storage.local.get(['settings', 'platforms'], (data) => {
        sendResponse({ success: true, data });
      });
      return true;

    case 'EXPORT_HISTORY':
      (async () => {
        try {
          const { platform, conversationId, encrypt = false, password } = message;

          let messages = [];
          if (conversationId && platform) {
            messages = await personaSyncDB.getMessages(platform, conversationId, message.limit || 10000);
          } else if (platform) {
            messages = await personaSyncDB.getAllMessages(platform);
          } else {
            messages = await personaSyncDB.getAllMessages();
          }

          const json = JSON.stringify(messages);

          if (encrypt) {
            if (!password) {
              sendResponse({ success: false, error: 'Password required for encrypted export' });
              return;
            }
            const encrypted = await encryptText(password, json);
            sendResponse({ success: true, data: encrypted, encrypted: true });
          } else {
            sendResponse({ success: true, data: json, encrypted: false });
          }
        } catch (err) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    case 'CALIBRATE_PERSONALITY':
      (async () => {
        try {
          console.log('PersonaSync AI: [ServiceWorker] Starting global personality calibration...');
          // Get all messages from all platforms
          const allMessages = await personaSyncDB.getAllMessages();
          if (allMessages.length === 0) {
            sendResponse({ success: false, error: 'No chat history found to calibrate' });
            return;
          }

          // Generate new global profile
          const globalProfile = await personaSyncEngine.analyzeMessages(allMessages);

          // Save as baseline
          await chrome.storage.local.set({ 'PersonaSyncGlobalBaseline': globalProfile });

          console.log('PersonaSync AI: [ServiceWorker] Calibration complete. Baseline refreshed.');
          sendResponse({ success: true });
        } catch (err) {
          console.error('PersonaSync AI: Calibration failed:', err);
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    case 'IMPORT_HISTORY':
      (async () => {
        try {
          const { payload, encrypted = false, password } = message;
          let json = payload;

          if (encrypted) {
            if (!password) {
              sendResponse({ success: false, error: 'Password required for encrypted import' });
              return;
            }
            json = await decryptText(password, payload);
          }

          const data = JSON.parse(json);
          if (!Array.isArray(data)) {
            sendResponse({ success: false, error: 'Imported data must be an array of messages' });
            return;
          }

          const result = await personaSyncDB.importMessages(data);
          sendResponse({ success: true, added: result.added });
        } catch (err) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    case 'GET_CONTEXT':
      (async () => {
        try {
          const { platform, conversationId, limit = 50, includeEmotions = true } = message;

          if (!platform || !conversationId) {
            sendResponse({ success: false, error: 'platform and conversationId required' });
            return;
          }

          // Retrieve last N messages (fetch extra to allow dedupe trimming)
          const raw = await personaSyncDB.getMessages(platform, conversationId, Math.max(limit, 100));

          // Messages are returned chronological; keep last `limit` after processing
          let messages = raw.slice(-Math.max(limit, raw.length));

          // Deduplicate repeated phrases
          messages = ConversationHelpers.dedupeMessages(messages);

          // Trim to requested limit after dedupe
          if (messages.length > limit) messages = messages.slice(-limit);

          // Attach emotional context per message if requested
          if (includeEmotions) {
            messages = messages.map(m => ({ ...m, __emotion: ConversationHelpers.analyzeEmotion(m.message || '') }));
          }

          // Aggregate emotional tone
          const tone = includeEmotions ? ConversationHelpers.aggregateEmotion(messages) : null;

          sendResponse({ success: true, data: { messages, tone } });
        } catch (err) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    case 'EXTRACT_PERSONALITY':
      handlePersonalityExtraction(message.platform, message.conversationId)
        .then(profile => sendResponse({ success: true, data: profile }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;

    case 'UPDATE_SETTINGS':
      chrome.storage.local.set(message.data, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'GENERATE_REPLY':
      (async () => {
        try {
          const { platform, conversationId } = message.data;

          // 1. Check if chat is blacklisted/disabled
          const blacklistData = await new Promise(resolve => {
            chrome.storage.local.get(['disabledChats'], res => resolve(res.disabledChats || []));
          });
          if (blacklistData.includes(`${platform}:${conversationId}`)) {
            console.log(`PersonaSync AI: Reply SKIPPED. Conversation ${conversationId} is disabled.`);
            sendResponse({ success: false, error: 'Conversation disabled' });
            return;
          }

          // 2. Check rate limits
          const rateCheck = await riskMitigation.checkRateLimit(platform, conversationId);

          if (!rateCheck.allowed) {
            // Record the skip/block
            if (rateCheck.type === 'skip') {
              await riskMitigation.recordSkip(platform, conversationId);
            }
            console.log(`PersonaSync AI: Reply blocked - ${rateCheck.reason}`);
            sendResponse({
              success: false,
              error: rateCheck.reason,
              type: rateCheck.type
            });
            return;
          }

          // Apply delay for human-like behavior
          if (rateCheck.delayMs > 0) {
            await new Promise(resolve => setTimeout(resolve, rateCheck.delayMs));
          }

          // Generate reply
          const result = await replyGenerator.generateReply(message.data);

          // Record successful reply
          await riskMitigation.recordReply(platform, conversationId, result.messageId || null);

          sendResponse({ success: true, data: result });
        } catch (error) {
          console.error('Reply generation error:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'APPROVE_MESSAGE':
      (async () => {
        try {
          let tabId = sender?.tab?.id;
          if (!tabId && message.data?.platform === 'whatsapp') {
            const [tab] = await chrome.tabs.query({ url: '*://web.whatsapp.com/*', active: true });
            if (tab) tabId = tab.id;
            if (!tabId) {
              const [anyTab] = await chrome.tabs.query({ url: '*://web.whatsapp.com/*' });
              if (anyTab) tabId = anyTab.id;
            }
          }
          const result = await replyGenerator.handleApprovedMessage(message.data, tabId);
          sendResponse({ success: true, data: result });
        } catch (error) {
          console.error('Message approval error:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'SET_APPROVAL_MODE':
      replyGenerator.setApprovalMode(message.data.mode);
      chrome.storage.local.set({ approvalMode: message.data.mode }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'FORCE_SYNC':
      (async () => {
        try {
          console.log('PersonaSync AI: Manual sync triggered');
          // For now, just ensure db is init
          await personaSyncDB.init();
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'SET_MASTER_SWITCH':
      (async () => {
        try {
          await privacyManager.toggleMasterSwitch(message.data.enabled);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'SET_DATA_COLLECTION':
      (async () => {
        try {
          await privacyManager.toggleDataCollection(message.data.enabled);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_PRIVACY_REPORT':
      try {
        sendResponse({ success: true, data: privacyManager.getPrivacyReport() });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
      return false; // Synchronous response

    case 'CLEAR_ALL_DATA':
      (async () => {
        try {
          await privacyManager.clearAllData();
          await personaSyncDB.clearAllData();
          recoveryHandler?.resetRecovery();
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_PRIVACY_STATUS':
      (async () => {
        try {
          await privacyManager.loadSettings();
          sendResponse({
            success: true,
            data: {
              isEnabled: privacyManager.isEnabled,
              consentGiven: privacyManager.consentGiven,
              dataCollectionEnabled: privacyManager.dataCollectionEnabled
            }
          });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'CHECK_RATE_LIMIT':
      (async () => {
        try {
          const { platform, conversationId } = message.data;
          const result = await riskMitigation.checkRateLimit(platform, conversationId);
          sendResponse({ success: true, data: result });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'RECORD_REPLY':
      (async () => {
        try {
          const { platform, conversationId, messageId } = message.data;
          await riskMitigation.recordReply(platform, conversationId, messageId);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'RECORD_SKIP':
      (async () => {
        try {
          const { platform, conversationId } = message.data;
          await riskMitigation.recordSkip(platform, conversationId);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_RISK_STATISTICS':
      (async () => {
        try {
          const stats = await riskMitigation.getStatistics();
          sendResponse({ success: true, data: stats });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_PLATFORM_RISK_METRICS':
      (async () => {
        try {
          const metrics = await riskMitigation.getPlatformMetrics(message.data.platform);
          sendResponse({ success: true, data: metrics });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'UPDATE_RISK_CONFIG':
      (async () => {
        try {
          const { key, value } = message.data;
          await riskMitigation.updateConfig(key, value);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'RESET_RISK_METRICS':
      (async () => {
        try {
          await riskMitigation.resetMetrics();
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'BLACKLIST_CHAT':
      (async () => {
        try {
          const { platform, conversationId, disabled } = message.data;
          const key = `${platform}:${conversationId}`;

          const res = await new Promise(resolve => chrome.storage.local.get(['disabledChats'], resolve));
          let list = res.disabledChats || [];
          if (disabled) {
            if (!list.includes(key)) list.push(key);
          } else {
            list = list.filter(k => k !== key);
          }

          await new Promise(resolve => chrome.storage.local.set({ disabledChats: list }, resolve));
          sendResponse({ success: true, list });
        } catch (error) {
          console.error('PersonaSync AI: Error in BLACKLIST_CHAT', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'RECORD_FEEDBACK':
      (async () => {
        try {
          const { platform, conversationId, original, sent } = message.data;
          const accuracy = (original === sent) ? 1.0 : 0.5;

          const storageKey = `profile_${platform}_${conversationId}`;
          const currentProfile = await personaSyncDB.getProfile(storageKey);

          if (currentProfile) {
            if (!currentProfile.metadata) currentProfile.metadata = {};
            currentProfile.metadata.lastFeedback = { accuracy, timestamp: Date.now() };
            await personaSyncDB.saveProfile(storageKey, currentProfile);

            // Trigger immediate re-calibration if accuracy is low
            if (accuracy < 1.0) {
              await handlePersonalityExtraction(platform, conversationId);
            }
          }
          sendResponse({ success: true });
        } catch (error) {
          console.error('PersonaSync AI: Error recording feedback:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'FORCE_CALIBRATION':
      (async () => {
        try {
          const { platform, conversationId } = message.data || {};

          if (platform && conversationId) {
            console.log(`PersonaSync AI: [ServiceWorker] Targeted recalibration for [${platform}:${conversationId}]`);
            await handlePersonalityExtraction(platform, conversationId);
          } else {
            // Get baseline profiles and clear/reset them for extraction
            console.log('PersonaSync AI: [ServiceWorker] Global recalibration for all profiles');
            const profiles = await personaSyncDB.getAllProfiles();
            for (const p of profiles) {
              await handlePersonalityExtraction(p.platform, p.conversation_id);
            }
          }
          sendResponse({ success: true });
        } catch (err) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

/**
 * Handle detected messages and store them
 */
async function handleMessageDetected(data) {
  // Check privacy and consent
  const operational = await privacyManager.isOperational();
  if (!operational) {
    console.warn(`PersonaSync AI: Message detection SKIPPED. operational=${operational}. Check Privacy Shield/Consent.`);
    return;
  }

  // Check if data collection is allowed
  if (!privacyManager.dataCollectionEnabled) {
    console.warn('PersonaSync AI: Message detection SKIPPED. Data collection is disabled in settings.');
    return;
  }

  // Normalize conversation ID and sender based on platform
  let conversation_id = '';
  let sender = data.sender || data.username || data.contact || 'Unknown';

  switch (data.platform) {
    case 'whatsapp':
      conversation_id = data.contact || data.sender || 'Unknown';
      break;
    case 'discord':
      conversation_id = data.channel || data.sender || 'Unknown';
      break;
    case 'instagram':
      conversation_id = data.threadId;
      break;
    case 'google_chat':
      conversation_id = data.chat;
      break;
    default:
      conversation_id = 'default';
  }

  const messageRecord = {
    platform: data.platform,
    conversation_id: conversation_id,
    sender: sender,
    message: data.message,
    timestamp: data.timestamp || Date.now(),
    isOutgoing: data.direction === 'outgoing' || data.isOutgoing === true
  };

  console.log(`PersonaSync AI: Persisting message for ${data.platform}/${conversation_id}`);

  // Save message
  await personaSyncDB.saveMessage(messageRecord);

  // Train on every message for faster personality adaptation (outgoing = your style, incoming = context)
  chrome.storage.local.get(['messageCounters'], (result) => {
    const counters = result.messageCounters || {};
    const key = `${data.platform}_${conversation_id}`;
    counters[key] = (counters[key] || 0) + 1;

    // Trigger style update every message for continuous learning
    if (counters[key] % 1 === 0) {
      console.log(`PersonaSync AI: Training on message ${counters[key]} for ${key}`);
      handlePersonalityExtraction(data.platform, conversation_id);
    }

    chrome.storage.local.set({ messageCounters: counters });
  });

  return true;
}

/**
 * Perform analysis and store the personality profile
 */
async function handlePersonalityExtraction(platform, conversationId) {
  try {
    // Get last 100 messages for balanced analysis
    const messages = await personaSyncDB.getMessages(platform, conversationId, 100);

    // Check if we have enough outgoing messages for a valid profile
    const outgoingCount = messages.filter(m => m.isOutgoing).length;

    if (outgoingCount < 5) {
      console.log('PersonaSync AI: Not enough outgoing messages for personality extraction');
      return null;
    }

    // Pass ALL messages so the engine can calculate response latency and timing
    const storageKey = `profile_${platform}_${conversationId}`;
    const existingProfile = await personaSyncDB.getProfile(storageKey);
    const profile = self.personaSyncEngine?.analyzeMessages(messages, existingProfile);

    if (profile) {
      // Store profile locally (for quick access)
      await chrome.storage.local.set({ [storageKey]: profile });

      // Store in IndexedDB (for persistence)
      await personaSyncDB.saveProfile(storageKey, profile);

      console.log(`PersonaSync AI: Style profile updated for ${platform}/${conversationId}`, profile.summary);
    }

    return profile;
  } catch (error) {
    console.error('PersonaSync AI: Style extraction failed', error);
    throw error;
  }
}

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

// --- Encryption helpers for optional export/import ---
function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function deriveKey(password, saltBuffer) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuffer, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptText(password, text) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt.buffer);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text));

  return JSON.stringify({
    salt: arrayBufferToBase64(salt.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(ciphertext)
  });
}

async function decryptText(password, payload) {
  const obj = typeof payload === 'string' ? JSON.parse(payload) : payload;
  const saltBuf = base64ToArrayBuffer(obj.salt);
  const ivBuf = base64ToArrayBuffer(obj.iv);
  const ctBuf = base64ToArrayBuffer(obj.ciphertext);
  const key = await deriveKey(password, saltBuf);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(ivBuf) }, key, ctBuf);
  return new TextDecoder().decode(plain);
}
