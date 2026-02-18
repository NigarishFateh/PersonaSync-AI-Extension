importScripts('../../shared/constants/StorageSchema.js');
importScripts('../../shared/config/EnvLoader.js');

importScripts('../../shared/utils/ScrubbingUtils.js');
importScripts('../../infrastructure/network/CircuitBreaker.js');
importScripts('../../infrastructure/security/InputSanitizer.js');
importScripts('../../domain/context/ContextWindowManager.js');
importScripts('../../infrastructure/persistence/StorageLockManager.js');
importScripts('../../infrastructure/network/AIClient.js');
importScripts('../../domain/ai/LiteEngine.js');
importScripts('../../infrastructure/persistence/ChatDatabase.js');
importScripts('../../shared/utils/ConversationHelpers.js');
importScripts('../../domain/importers/LanguageDetector.js');
importScripts('../../domain/personality/PersonalityEngine.js');
importScripts('../../domain/personality/EnhancedPersonalityEngine.js');
importScripts('../../domain/personality/StyleFeatureExtractor.js');
importScripts('../../domain/personality/Humanizer.js');
importScripts('../../domain/personality/ContactProfileManager.js');
importScripts('../../domain/ai/ContextValidator.js');
importScripts('../../domain/ai/MoodAnalyzer.js');
importScripts('../../domain/ai/PromptManager.js');
importScripts('../../domain/context/BulkViewContextManager.js');
importScripts('../../ui/shared/components/ReplyStylePresets.js');
importScripts('../../domain/humanization/SmartDelayEngine.js');
importScripts('../../domain/ai/ExplainableAI.js');
importScripts('../../shared/utils/ReplyServiceHelpers.js');
importScripts('../../domain/context/CrossPlatformContextManager.js');
importScripts('../../domain/ai/SentimentRiskDetector.js');
importScripts('../services/ReplyService.js');
importScripts('../../infrastructure/security/PrivacyManager.js');
importScripts('../../infrastructure/security/RiskMitigation.js');
importScripts('../../domain/personality/TypingSimulator.js');
importScripts('../../domain/analytics/SocialMetricsEngine.js');
importScripts('../../shared/utils/RecoveryHandler.js');
importScripts('../../shared/utils/SelectorValidator.js');

// Initialize services
const replyGenerator = new ReplyService();
const privacyManager = new PersonaSyncPrivacyManager();
const riskMitigation = new RiskMitigation();
const recoveryHandler = self.PersonaSyncRecoveryHandler;
const socialMetrics = new PersonaSyncSocialMetrics(personaSyncDB);
const scrubbingUtils = self.PersonaSyncScrubbingUtils;
const styleExtractor = new self.PersonaSyncStyleFeatureExtractor();
const enhancedEngine = new self.EnhancedPersonalityEngine();

// Initialize Enhanced Engine
enhancedEngine.initialize().catch(err => console.error('PersonaSync AI: Enhanced Engine Init Failed', err));

// Force Storage Migration & Initialization
if (typeof PersonaSyncStorage !== 'undefined') {
  PersonaSyncStorage.initialize().then(() => {
    PersonaSyncStorage.migrate();
  }).catch(err => console.error('PersonaSync: Storage init failed', err));
}

// Thread-safe lock for conversation updates
// Async Lock Manager to prevent race conditions and deadlocks
const ConversationLockManager = {
  locks: new Map(),

  /**
   * Acquire a lock for a specific conversation.
   * Returns a release function that MUST be called in a finally block.
   */
  async acquire(platform, conversationId) {
    const key = `${platform}:${conversationId}`;

    // If locked, wait for the previous promise to resolve
    while (this.locks.has(key)) {
      try {
        await this.locks.get(key);
      } catch (e) {
        // If previous operation failed/crashed, we still proceed
        this.locks.delete(key);
      }
    }

    // Create a new lock
    let release;
    const lockPromise = new Promise(resolve => {
      release = () => {
        if (this.locks.get(key) === lockPromise) {
          this.locks.delete(key);
        }
        resolve();
      };
    });

    this.locks.set(key, lockPromise);
    return release;
  }
};

function resolveConversationId(platform, data) {
  // Priority 1: Explicit ID
  if (data.conversationId) return data.conversationId;
  // Priority 2: Standardized Contact Name (used by detectors)
  if (data.contact) return data.contact;

  // Priority 3: Platform specific fallbacks
  switch (platform) {
    case 'whatsapp':
      return (data.sender && data.sender !== 'Me') ? data.sender : 'Unknown';
    case 'discord':
      return data.channel || (data.sender && data.sender !== 'Me' ? data.sender : 'Unknown');
    case 'instagram':
      return data.threadId || (data.sender && data.sender !== 'Me' ? data.sender : 'Them');
    case 'google_chat':
      return data.chat || (data.sender && data.sender !== 'Me' ? data.sender : 'Unknown');
    default:
      return 'default';
  }
}

// 1. Sender Validation Utility
const ALLOWED_ORIGINS = [
  'https://web.whatsapp.com',
  'https://discord.com',
  'https://chat.google.com',
  'https://mail.google.com',
  'https://www.google.com',
  'https://www.instagram.com'
];

function isSenderAuthorized(sender) {
  if (!sender.tab) return true; // Internal or popup
  const url = sender.tab.url;
  return ALLOWED_ORIGINS.some(origin => url.startsWith(origin));
}

// 2. Startup Initialization
chrome.runtime.onStartup.addListener(async () => {
  try {
    await PersonaSyncStorage.initialize();
    await PersonaSyncStorage.migrate();
    await privacyManager.loadSettings();
  } catch (e) {
    console.error('PersonaSync AI: Startup initialization failed', e);
  }
});

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('PersonaSync AI: Extension installed/updated', details.reason);
  await PersonaSyncStorage.initialize();
  await PersonaSyncStorage.migrate();
  await personaSyncDB.init()
    .then(() => console.log('PersonaSync AI: Database initialized'))
    .catch(err => console.error('PersonaSync AI: Database init failed', err));
});

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isSenderAuthorized(sender)) {
    console.warn('PersonaSync AI: Unauthorized message from', sender.tab?.url);
    sendResponse({ success: false, error: 'Unauthorized origin' });
    return;
  }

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
          if (tabId && contactName && contactName !== 'Unknown') {
            // Consolidated storage for active contexts
            const res = await chrome.storage.local.get(['activeContexts']);
            const contexts = res.activeContexts || {};
            contexts[tabId] = {
              platform,
              contactName,
              url: sender.tab.url,
              timestamp: Date.now()
            };

            // Cleanup: remove old contexts (older than 1 hour or for non-existent tabs)
            const now = Date.now();
            Object.keys(contexts).forEach(id => {
              if (now - contexts[id].timestamp > 3600000) delete contexts[id];
            });

            await chrome.storage.local.set({ activeContexts: contexts });
            console.log(`PersonaSync AI: [ServiceWorker] Context updated for tab ${tabId}: ${contactName}`);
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
          // Check for Personality Lock
          const lockRes = await new Promise(resolve => chrome.storage.local.get(['personalityLocked'], resolve));
          if (lockRes.personalityLocked) {
            console.log('PersonaSync AI: [ServiceWorker] Calibration skipped - Personality is LOCKED.');
            sendResponse({ success: false, error: 'Personality is locked' });
            return;
          }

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

    case 'IMPORT_MESSAGES':
      (async () => {
        try {
          // Destructure conversationId from message data (provided by the user in popup)
          const { messages, platform, conversationId: providedId } = message.data;

          if (!messages || !Array.isArray(messages) || messages.length === 0) {
            sendResponse({ success: false, error: 'No valid messages to import' });
            return;
          }

          // Use providedId or fallback to name inference ONLY if not provided
          let conversationId = providedId;
          if (!conversationId) {
            const senderCounts = {};
            messages.forEach(m => {
              if (!m.isOutgoing) senderCounts[m.sender] = (senderCounts[m.sender] || 0) + 1;
            });
            conversationId = Object.keys(senderCounts).reduce((a, b) => senderCounts[a] > senderCounts[b] ? a : b, 'Unknown Contact');
          }

          console.log(`PersonaSync AI: [ServiceWorker] Importing ${messages.length} messages for ${platform} / ${conversationId}`);

          let added = 0;
          const chunkSize = 100;
          for (let i = 0; i < messages.length; i += chunkSize) {
            const chunk = messages.slice(i, i + chunkSize);

            // Map consistent convoId to all messages in the batch
            const mappedChunk = chunk.map(msg => ({
              ...msg,
              platform: platform,
              conversation_id: conversationId,
              metadata: { ...msg.metadata, source: 'imported' }
            }));

            const result = await personaSyncDB.importMessages(mappedChunk);
            added += result.added;
          }

          // Trigger calibration after import
          console.log('PersonaSync AI: [ServiceWorker] Triggering personality calibration after import...');
          await handlePersonalityExtraction(platform, conversationId);

          sendResponse({ success: true, added, conversationId });
        } catch (err) {
          console.error('PersonaSync AI: [ServiceWorker] Import error:', err);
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
        let releaseLock = null;
        const platform = message.data.platform;
        // Resolve ID early for locking
        const conversationId = resolveConversationId(platform, message.data);

        try {
          console.log(`PersonaSync AI: [ServiceWorker] Received GENERATE_REPLY request for ${platform}/${conversationId}`);

          // 0. Acquire Lock to ensure sequential processing
          releaseLock = await ConversationLockManager.acquire(platform, conversationId);

          // 1. Check if chat is blacklisted/disabled
          const blacklistData = await new Promise(resolve => {
            chrome.storage.local.get(['disabledChats'], res => resolve(res.disabledChats || []));
          });
          if (blacklistData.includes(`${platform}:${conversationId}`)) {
            console.log(`PersonaSync AI: [ServiceWorker] Reply blocked. Conversation ${conversationId} is in disabled list.`);
            sendResponse({ success: false, error: 'Conversation disabled' });
            return;
          }

          // 2. Check rate limits
          // 2. Check rate limits
          const rateCheck = await riskMitigation.checkRateLimit(platform, conversationId);
          let isBurnoutMode = false;

          if (!rateCheck.allowed) {
            // Anti-Burnout Special Handling: ALLOW generation but enforce manual approval
            if (rateCheck.type === 'burnout') {
              console.warn(`PersonaSync AI: [ServiceWorker] Anti-Burnout active for ${conversationId} - Proceeding with generation (Manual Approval Enforced)`);
              isBurnoutMode = true;
            } else {
              // Block other rate limits (spam, burst, etc.)
              // Record the skip/block
              if (rateCheck.type === 'skip') {
                await riskMitigation.recordSkip(platform, conversationId);
              }
              console.warn(`PersonaSync AI: [ServiceWorker] Reply suppressed for ${conversationId}. Reason: ${rateCheck.reason}`);
              sendResponse({
                success: false,
                error: rateCheck.reason,
                type: rateCheck.type
              });
              return;
            }
          }

          // Apply delay for human-like behavior
          if (rateCheck.delayMs > 0) {
            console.log(`PersonaSync AI: [ServiceWorker] Applying human-like delay: ${rateCheck.delayMs}ms`);
            await new Promise(resolve => setTimeout(resolve, rateCheck.delayMs));
          }

          // Generate reply
          console.log(`PersonaSync AI: [ServiceWorker] Handing off to ReplyService for generation...`);
          // Ensure we pass the resolved conversationId
          const generationData = { ...message.data, conversationId };
          const result = await replyGenerator.generateReply(generationData);

          if (result && result.success) {
            // Inject Burnout flags if active (force manual approval)
            if (isBurnoutMode) {
              result.isBurnout = true;
              result.requiresApproval = true;
              result.explanation = (result.explanation || "") + " [Anti-Burnout Active]";
            }

            console.log(`PersonaSync AI: [ServiceWorker] Successfully generated suggestion for ${conversationId}`);
            // Record successful reply
            await riskMitigation.recordReply(platform, conversationId, result.messageId || null);
          } else {
            console.warn(`PersonaSync AI: [ServiceWorker] ReplyService failed to generate reply:`, result?.error);
          }

          sendResponse({ success: true, data: result });
        } catch (error) {
          console.error('PersonaSync AI: [ServiceWorker] CRITICAL error in GENERATE_REPLY:', error);
          try {
            sendResponse({ success: false, error: error.message });
          } catch (sendErr) {
            console.warn('PersonaSync AI: Failed to send error response (context invalidated?)', sendErr);
          }
        } finally {
          if (releaseLock) releaseLock();
        }
      })();
      return true;

    case 'INSERT_MESSAGE':
      if (sender.tab?.id) {
        chrome.tabs.sendMessage(sender.tab.id, message)
          .catch(err => console.debug('PersonaSync AI: Target tab context invalid or busy', err.message));
      }
      sendResponse({ success: true });
      return true;

    case 'APPROVE_MESSAGE':
      (async () => {
        try {
          let tabId = sender?.tab?.id;

          // If no tabId (e.g., from popup), find the best candidate for the platform
          if (!tabId && message.data?.platform) {
            const platform = message.data.platform;
            const res = await new Promise(resolve => chrome.storage.local.get(['activeTabs'], resolve));
            const activeTabs = res.activeTabs || {};

            // Priority 1: Find tab with correct platform and most recent activity
            const candidates = Object.entries(activeTabs)
              .filter(([id, data]) => data.platform === platform)
              .sort((a, b) => (b[1].timestamp || 0) - (a[1].timestamp || 0));

            if (candidates.length > 0) {
              tabId = parseInt(candidates[0][0]);
            }
          }

          // Final fallback: platform-specific URL query
          if (!tabId && message.data?.platform === 'whatsapp') {
            const [tab] = await chrome.tabs.query({ url: '*://web.whatsapp.com/*', active: true });
            if (tab) tabId = tab.id;
          }

          const result = await replyGenerator.handleApprovedMessage(message.data, tabId);

          if (result && result.success) {
            // RECORD the approved reply in Risk Mitigation and Stats
            await riskMitigation.recordReply(message.data.platform, message.data.conversationId);

            // Record productivity stat
            await recordProductivityStat(message.data.message?.length || 0, Date.now());
          }

          sendResponse({ success: true, data: result });
        } catch (error) {
          console.error('Message approval error:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'SET_APPROVAL_MODE':
      replyGenerator.setApprovalMode(message.data.mode);
      chrome.storage.sync.set({ approvalMode: message.data.mode }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'RECORD_PRODUCTIVITY_STAT':
      (async () => {
        try {
          // Defer to avoid blocking
          setTimeout(() => {
            recordProductivityStat(message.data.messageLength, message.data.timestamp);
          }, 0);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'LINK_IDENTITY':
      (async () => {
        try {
          const { targetPlatform, targetId, identityName } = message.data;
          // We use the identityName (or a UUID) as the shared 'identityId'
          // If we are linking A to B, we need to know if B already has an identityId.
          // For simplicity in this version, we'll use a user-provided or generated identityId.

          const identityId = message.data.identityId || crypto.randomUUID();

          await personaSyncDB.linkIdentity(targetPlatform, targetId, identityId);
          console.log(`PersonaSync AI: Linked ${targetPlatform}/${targetId} to identity ${identityId}`);

          sendResponse({ success: true, identityId });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'UNLINK_IDENTITY':
      (async () => {
        try {
          const { targetPlatform, targetId } = message.data;
          await personaSyncDB.unlinkIdentity(targetPlatform, targetId);
          console.log(`PersonaSync AI: Unlinked ${targetPlatform}/${targetId}`);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_LINKED_IDENTITIES':
      (async () => {
        try {
          const { platform, conversationId } = message.data;
          const links = await personaSyncDB.getLinkedProfiles(platform, conversationId);

          // Also fetch suggestions if no links found? 
          // For now, just return what we have.

          sendResponse({ success: true, links });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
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

    case 'GET_ALL_PROFILES':
      (async () => {
        try {
          const profiles = await personaSyncDB.getAllProfiles();
          sendResponse({ success: true, profiles });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'FORCE_CALIBRATION':
      (async () => {
        try {
          const lock = await new Promise(resolve => chrome.storage.local.get(['personalityLocked'], resolve));
          if (lock.personalityLocked) {
            return sendResponse({ success: false, error: 'Identity is currently LOCKED. Unlock to recalibrate.' });
          }

          const { platform, conversationId } = message.data || {};

          if (platform && conversationId) {
            console.log(`PersonaSync AI: [ServiceWorker] Targeted recalibration for [${platform}:${conversationId}]`);
            await handlePersonalityExtraction(platform, conversationId);
          } else {
            console.log('PersonaSync AI: [ServiceWorker] Global recalibration started');
            const profiles = await personaSyncDB.getAllProfiles();

            // Batch parallel extraction to avoid blocking but finish quickly
            const batchSize = 5;
            for (let i = 0; i < profiles.length; i += batchSize) {
              const batch = profiles.slice(i, i + batchSize);
              await Promise.all(batch.map(p => handlePersonalityExtraction(p.platform, p.conversation_id)));
              // Tiny breathe for the event loop
              await new Promise(r => setTimeout(r, 10));
            }
          }
          sendResponse({ success: true });
        } catch (err) {
          console.error('PersonaSync AI: Calibration failed', err);
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;

    case 'GET_PRODUCTIVITY_STATS':
      (async () => {
        try {
          chrome.storage.local.get(['PersonaSyncStats'], (res) => {
            const stats = res.PersonaSyncStats || { history: [] };
            sendResponse({ success: true, data: stats });
          });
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

    case 'RESET_PERSONALITY':
      (async () => {
        try {
          console.log('PersonaSync AI: [ServiceWorker] Resetting all personality data...');
          // 1. Clear global baseline from storage
          await chrome.storage.local.remove(['PersonaSyncGlobalBaseline']);

          // 2. Find and remove all profile_* keys from storage
          const allData = await new Promise(resolve => chrome.storage.local.get(null, resolve));
          const profileKeys = Object.keys(allData).filter(key => key.startsWith('profile_'));
          if (profileKeys.length > 0) {
            await chrome.storage.local.remove(profileKeys);
          }

          // 3. Clear profiles from IndexedDB
          await personaSyncDB.clearProfiles();

          // 4. Reset Enhanced Engine
          if (enhancedEngine && enhancedEngine.isInitialized) {
            await enhancedEngine.resetProfiles();
          }

          // 5. Reset Contact Profile Manager
          if (replyGenerator && replyGenerator.contactProfileManager) {
            await replyGenerator.contactProfileManager.reset();
          }

          // 6. Reset Risk Metrics
          if (riskMitigation) {
            await riskMitigation.resetMetrics();
          }

          console.log('PersonaSync AI: [ServiceWorker] Personality data completely reset.');

          sendResponse({ success: true });
        } catch (error) {
          console.error('PersonaSync AI: Reset personality failed:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'TOGGLE_PERSONALITY_LOCK':
      chrome.storage.local.set({ personalityLocked: message.data.locked }, () => {
        sendResponse({ success: true, locked: message.data.locked });
      });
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

    case 'TOGGLE_CURRENT_CHAT_AI':
      (async () => {
        try {
          const tabId = sender.tab?.id;
          if (!tabId) {
            sendResponse({ success: false, error: 'No tab ID found' });
            return;
          }

          const res = await chrome.storage.local.get(['activeContexts', 'disabledChats']);
          let context = (res.activeContexts || {})[tabId];

          // Use data hint from message if tab-level context is not yet registered
          if (!context && message.data) {
            console.log('PersonaSync AI: [ServiceWorker] Using message data-hint for toggle context');
            context = message.data;
          }

          if (!context) {
            sendResponse({ success: false, error: 'No active context for this tab' });
            return;
          }

          const platform = context.platform;
          const conversationId = context.contactName; // Use contactName as ID for now
          const key = `${platform}:${conversationId}`;

          let disabled = res.disabledChats || [];
          const wasDisabled = disabled.includes(key);

          if (wasDisabled) {
            disabled = disabled.filter(k => k !== key);
          } else {
            disabled.push(key);
          }

          await chrome.storage.local.set({ disabledChats: disabled });
          console.log(`PersonaSync AI: [ServiceWorker] Toggled AI for ${key}. New State: ${!wasDisabled ? 'DISABLED' : 'ENABLED'}`);

          sendResponse({ success: true, disabled: !wasDisabled });
        } catch (error) {
          console.error('PersonaSync AI: Toggle failed', error);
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

    case 'EXPORT_PERSONA':
      (async () => {
        try {
          const baseline = await new Promise(resolve => chrome.storage.local.get(['PersonaSyncGlobalBaseline'], resolve));
          const prefs = await new Promise(resolve => chrome.storage.sync.get(['uiPrefs'], resolve));

          const exportData = {
            version: '1.0',
            exportedAt: Date.now(),
            baseline: baseline.PersonaSyncGlobalBaseline || null,
            preferences: prefs.uiPrefs || {}
          };

          sendResponse({ success: true, data: JSON.stringify(exportData, null, 2) });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'IMPORT_PERSONA':
      (async () => {
        try {
          const { json } = message.data;
          const data = JSON.parse(json);

          if (!data.baseline && !data.preferences) {
            throw new Error("Invalid persona file format");
          }

          if (data.baseline) {
            await chrome.storage.local.set({ 'PersonaSyncGlobalBaseline': data.baseline });
          }

          if (data.preferences) {
            await chrome.storage.sync.set({ 'uiPrefs': data.preferences });
          }

          // Trigger re-init of engines if needed
          if (enhancedEngine) await enhancedEngine.initialize();

          sendResponse({ success: true });
        } catch (error) {
          console.error("Persona Import Failed", error);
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
          console.error('PersonaSync AI: [ServiceWorker] Failed to get risk stats:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'UPDATE_MEMORY_SETTINGS':
      (async () => {
        try {
          await chrome.storage.local.set({ memorySettings: message.data });
          // Trigger immediate prune for all platforms enabled
          const platforms = ['whatsapp', 'discord', 'google_chat', 'instagram'];
          for (const p of platforms) {
            await personaSyncDB.pruneOldMessages(p);
          }
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'FORGET_CONVERSATION':
      (async () => {
        try {
          const { platform, conversationId } = message.data;
          // 1. Delete messages from IndexedDB
          await personaSyncDB.deleteMessagesForConversation(platform, conversationId);
          // 2. Clear profile from storage
          const profileKey = `profile_${platform}_${conversationId}`;
          await chrome.storage.local.remove([profileKey]);
          sendResponse({ success: true });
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

    case 'ONE_CLICK_EDIT':
      (async () => {
        try {
          const { draft, editType, platform, conversationId } = message.data;

          if (!draft) {
            sendResponse({ success: false, error: "No draft provided" });
            return;
          }

          console.log(`PersonaSync AI: [ServiceWorker] One-Click Edit '${editType}' requested for ${conversationId}`);

          // 1. Get Profile to ensure we keep the user's voice even when editing
          const profileKey = `profile_${platform}_${conversationId}`;
          const profile = await personaSyncDB.getProfile(profileKey);

          // 2. Build the refinement prompt
          // We construct a specific prompt that asks the AI to rewrite the draft 
          // while applying the requested transformation AND maintaining the user's baseline style.

          let instruction = "";
          switch (editType) {
            case 'polite': instruction = "Make it more polite and diplomatic, but keep it natural."; break;
            case 'shorter': instruction = "Make it shorter and more concise. Remove fluff."; break;
            case 'warmer': instruction = "Add warmth and friendliness. Use softer language."; break;
            case 'grammar': instruction = "Fix grammar and spelling errors only. Do not change the tone."; break;
            case 'formal': instruction = "Make it more formal and professional."; break;
            default: instruction = "Improve the clarity and flow.";
          }

          const styleContext = profile ?
            `Your Baseline Style: ${profile.summary}\nTraits: ${profile.traits?.tone || 'neutral'}` :
            "Style: Casual and conversational.";

          const prompt = `
System: You are an AI writing assistant. You must rewrite the user's draft based on their instruction, while strictly adhering to their personal style voice.

${styleContext}

Task: Rewrite the following draft.
Instruction: ${instruction}
Draft: "${draft}"

Output only the rewritten text. nothing else.
`.trim();

          // 3. Generate
          const improvedDraft = await replyGenerator.generateFromAI('smart', prompt, {
            temperature: 0.6,
            max_tokens: 150
          }, draft); // Fallback is the original draft

          sendResponse({ success: true, suggestion: improvedDraft });

        } catch (error) {
          console.error("PersonaSync AI: One-Click Edit failed", error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'GET_SOCIAL_METRICS':
      (async () => {
        try {
          const metrics = await socialMetrics.calculateMetrics();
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
          console.error('PersonaSync AI: [ServiceWorker] Failed to reset risk metrics:', error);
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



    case 'UPDATE_CONTACT_CATEGORY':
      (async () => {
        try {
          const { platform, conversationId, category } = message.data;
          const storageKey = `profile_${platform}_${conversationId}`;
          const currentProfile = await personaSyncDB.getProfile(storageKey);

          if (currentProfile) {
            currentProfile.category = category;
            // Regenerate summary with the new category hints
            currentProfile.summary = self.personaSyncEngine.generateSummary(currentProfile);

            await personaSyncDB.saveProfile(storageKey, currentProfile);
            await chrome.storage.local.set({ [storageKey]: currentProfile });

            console.log(`PersonaSync AI: Relationship category updated for ${storageKey}: ${category}`);
            sendResponse({ success: true });
          } else {
            // Create a dummy profile if none exists so the category is at least saved
            const newProfile = {
              category,
              traits: { tone: 'neutral', lengthPreference: 'conversational', grammarStyle: 'standard', emojiUsage: 'occasional' },
              commonPhrases: [],
              stats: { msgCount: 0 }
            };
            newProfile.summary = self.personaSyncEngine.generateSummary(newProfile);
            await personaSyncDB.saveProfile(storageKey, newProfile);
            await chrome.storage.local.set({ [storageKey]: newProfile });
            sendResponse({ success: true });
          }
        } catch (error) {
          console.error('PersonaSync AI: [ServiceWorker] Failed to update category:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;

    case 'RECORD_PRODUCTIVITY_STAT':
      (async () => {
        try {
          const { messageLength, timestamp } = message.data;
          await recordProductivityStat(messageLength, timestamp);
          sendResponse({ success: true });
        } catch (error) {
          console.error('PersonaSync AI: Error recording stats:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();
      return true;
  }
});

async function handleMessageDetected(data) {
  // Check privacy and consent
  const operational = await privacyManager.isOperational();
  if (!operational) {
    console.warn(`PersonaSync AI: Message detection SKIPPED. operational=${operational}. Check Privacy Shield/Consent.`);
    return;
  }

  // Normalize conversation ID and sender based on platform
  const conversation_id = resolveConversationId(data.platform, data);
  const sender = data.sender || data.username || data.contact || 'Unknown';

  // Enhanced thread-safe locking with release
  let releaseLock = null;

  try {
    releaseLock = await ConversationLockManager.acquire(data.platform, conversation_id);

    // Apply data minimization/scrubbing
    const scrubbedMessage = self.PersonaSyncScrubbingUtils?.scrubText(data.message) || data.message;

    const messageRecord = {
      platform: data.platform,
      conversation_id: conversation_id,
      sender: sender,
      message: scrubbedMessage,
      timestamp: data.timestamp || Date.now(),
      isOutgoing: data.direction === 'outgoing' || data.isOutgoing === true
    };

    // Calculate Style Metrics for Self Messages
    if (messageRecord.isOutgoing) {
      try {
        const features = styleExtractor.extract(messageRecord.message);
        console.log('PersonaSync AI: [Style Extractor] Computed features:', features);

        // Persist with message for fine-grained analysis later
        messageRecord.styleFeatures = features;

        // --- Incremental Learning ---
        if (enhancedEngine && enhancedEngine.isInitialized) {
          // Map StyleExtractor features to EnhancedEngine traits
          const mappedFeatures = {
            sentenceLength: features.length.avgWordLength,
            emojiFrequency: features.emojiDensity.density,
            formalityScore: features.formality.score,
            slangUsage: features.slang.score,
            punctuationHabits: {
              exclamationUsage: features.punctuation.density, // basic mapping
              ellipsisUsage: features.punctuation.ellipsis > 0 ? 0.1 : 0 // basic presence check
            },
            wordChoice: features.wordChoice
          };

          console.log('PersonaSync AI: Incrementally updating global personality with:', mappedFeatures);
          await enhancedEngine.updateGlobalProfile(mappedFeatures);

          // Also update contact-specific profile if meaningful context exists
          if (conversation_id && conversation_id !== 'Unknown') {
            await enhancedEngine.updateProfile(`${data.platform}_${conversation_id}`, mappedFeatures);
          }
        }

      } catch (err) {
        console.error('PersonaSync AI: Failed to extract style features or update incrementally', err);
      }
    }

    console.log(`PersonaSync AI: Persisting message for ${data.platform}/${conversation_id} (Context: ${data.isOutgoing ? 'Outgoing' : 'Incoming'})`);

    // Save message with enhanced error handling
    await personaSyncDB.saveMessage(messageRecord);

    // Record incoming for anti-burnout check (only for incoming messages)
    if (!messageRecord.isOutgoing) {
      await riskMitigation.recordIncoming(data.platform, conversation_id);
    }

    // Enhanced personality training with better context awareness
    chrome.storage.local.get(['messageCounters'], (result) => {
      const counters = result.messageCounters || {};
      const key = `${data.platform}_${conversation_id}`;
      counters[key] = (counters[key] || 0) + 1;

      // Train more frequently for better adaptation
      const trainingInterval = messageRecord.isOutgoing ? 1 : 3; // Train every outgoing, every 3rd incoming

      if (counters[key] % trainingInterval === 0) {
        console.log(`PersonaSync AI: Training on message ${counters[key]} for ${key}`);
        // Add small delay to ensure message is saved before training
        setTimeout(() => handlePersonalityExtraction(data.platform, conversation_id), 500);
      }

      chrome.storage.local.set({ messageCounters: counters });
    });

    // --- Learn Response Time Distribution ---
    // Track delays between incoming and outgoing messages
    (async () => {
      try {
        const key = `${data.platform}_${conversation_id}`;
        if (!messageRecord.isOutgoing) {
          // Store incoming timestamp for future matching
          const res = await chrome.storage.local.get(['lastIncomingTimestamps']);
          const timestops = res.lastIncomingTimestamps || {};
          timestops[key] = data.timestamp || Date.now();
          await chrome.storage.local.set({ lastIncomingTimestamps: timestops });
        } else {
          // Outgoing message detected - check for a matching incoming one
          const res = await chrome.storage.local.get(['lastIncomingTimestamps']);
          const timestops = res.lastIncomingTimestamps || {};
          const incomingTs = timestops[key];

          if (incomingTs) {
            const outgoingTs = data.timestamp || Date.now();
            console.log(`PersonaSync AI: [Delay Learning] User responded in ${outgoingTs - incomingTs}ms to ${key}`);

            // Hand off to SmartDelayEngine for processing/learning
            if (replyGenerator && replyGenerator.smartDelayEngine) {
              await replyGenerator.smartDelayEngine.recordResponse(
                conversation_id,
                data.platform,
                incomingTs,
                outgoingTs
              );
            }

            // Cleanup matched incoming to prevent stale pairings
            delete timestops[key];
            await chrome.storage.local.set({ lastIncomingTimestamps: timestops });
          }
        }
      } catch (err) {
        console.warn('PersonaSync AI: Delay Learning failed for this message', err);
      }
    })();

    // Enhanced context validation trigger
    if (!messageRecord.isOutgoing) {
      // Trigger context validation for incoming messages
      setTimeout(async () => {
        try {
          const contextData = await replyGenerator.getContextData(data.platform, conversation_id, true); // Force refresh
          const validation = replyGenerator.validateContextIntegrity(contextData);
          console.log(`PersonaSync AI: Context validation after message save: ${validation.type} (${validation.reason || 'OK'})`);
        } catch (error) {
          console.error('PersonaSync AI: Context validation error:', error);
        }
      }, 1000);
    }

  } finally {
    if (releaseLock) releaseLock();
  }

  return true;
}

/**
 * Perform analysis and store the personality profile
 */
async function handlePersonalityExtraction(platform, conversationId) {
  try {
    // 0. Check for Personality Lock
    const lockRes = await new Promise(resolve => chrome.storage.local.get(['personalityLocked'], resolve));
    if (lockRes.personalityLocked) {
      console.log('PersonaSync AI: [ServiceWorker] Style extraction skipped - Personality is LOCKED.');
      return null;
    }

    // Get last 1000 messages for deeper analysis (important for imports)
    const messages = await personaSyncDB.getMessages(platform, conversationId, 1000);

    // Check if we have enough outgoing messages for a valid profile
    const outgoingCount = messages.filter(m => m.isOutgoing).length;

    if (outgoingCount < 5) {
      console.warn(`PersonaSync AI: Not enough outgoing messages (${outgoingCount}/5) for personality extraction on ${platform}/${conversationId}`);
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

      // CRITICAL: Update the global baseline stats for the dashboard
      await updateGlobalBaseline();
    }

    return profile;
  } catch (error) {
    console.error('PersonaSync AI: Style extraction failed', error);
    throw error;
  }
}

/**
 * Aggregates all context profiles into a single global baseline for the dashboard
 */
async function updateGlobalBaseline() {
  try {
    const allProfiles = await personaSyncDB.getAllProfiles();
    if (!allProfiles || allProfiles.length === 0) return;

    const globalBaseline = self.personaSyncEngine?.averageProfiles(allProfiles);
    if (globalBaseline) {
      // Calculate total history count for stats display
      const allMessages = await personaSyncDB.getAllMessages();
      globalBaseline.historyCount = allMessages.length;

      await chrome.storage.local.set({ PersonaSyncGlobalBaseline: globalBaseline });
      console.log('PersonaSync AI: Global personality baseline updated');
    }
  } catch (err) {
    console.error('PersonaSync AI: Global baseline update failed', err);
  }
}

/**
 * Unified recording for productivity metrics
 */
async function recordProductivityStat(messageLength, timestamp) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['PersonaSyncStats'], (result) => {
      const stats = result.PersonaSyncStats || { history: [] };
      const date = new Date(timestamp || Date.now()).toISOString().split('T')[0];

      let daily = stats.history.find(d => d.date === date);
      if (!daily) {
        daily = { date, handled: 0, savedMinutes: 0 };
        stats.history.push(daily);
      }

      daily.handled += 1;
      const estimatedTypingTime = (messageLength / 200);
      const thinkingTime = 0.5;
      daily.savedMinutes += (estimatedTypingTime + thinkingTime);

      if (stats.history.length > 30) {
        stats.history = stats.history.slice(-30);
      }

      chrome.storage.local.set({ PersonaSyncStats: stats }, resolve);
      console.log(`PersonaSync AI: [Stats] Recorded productivity. Handled: ${daily.handled}, Saved: ${daily.savedMinutes.toFixed(2)}m`);
    });
  });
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

  // Initialize Selector Validator for automated verification
  if (typeof PersonaSyncSelectorValidator !== 'undefined') {
    const validator = new PersonaSyncSelectorValidator();
    validator.initialize().catch(error => {
      console.error('PersonaSync AI: Selector Validator initialization failed:', error);
    });
  }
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
