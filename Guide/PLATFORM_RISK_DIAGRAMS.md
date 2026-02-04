# Platform Risk Mitigation - Visual Architecture & Flow Diagrams

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    PersonaSync AI Extension                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                      USER INTERFACE                          │  │
│  │                    (Popup Window)                            │  │
│  │                                                              │  │
│  │  ┌──────────────────────────────────────────────────────┐   │  │
│  │  │  ⚠️  PLATFORM RISK MITIGATION                       │   │  │
│  │  ├──────────────────────────────────────────────────────┤   │  │
│  │  │  Max Replies/Hour      [20]                         │   │  │
│  │  │  Random Delay Min/Max  [2000 - 8000] ms           │   │  │
│  │  │  Non-Reply Chance      [10] %                      │   │  │
│  │  │  Per-Conversation      [5]                         │   │  │
│  │  │                                                     │   │  │
│  │  │  Risk Level: LOW ✅ • Replies: 5/20 (25%)          │   │  │
│  │  │                                                     │   │  │
│  │  │  [View Risk Stats]  [Reset Metrics]                │   │  │
│  │  └──────────────────────────────────────────────────────┘   │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   │ sends messages
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    BACKGROUND SERVICE WORKER                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │        RiskMitigationService (NEW)                          │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  checkRateLimit(platform, conversationId)                   │  │
│  │    ├─ Check platform limit (20/hour)                        │  │
│  │    ├─ Check conversation limit (5/hour)                     │  │
│  │    ├─ Check random skip (10% chance)                        │  │
│  │    └─ Return: {allowed, delayMs, reason, type}             │  │
│  │                                                              │  │
│  │  recordReply(platform, conversationId)                      │  │
│  │    └─ Log activity to storage                               │  │
│  │                                                              │  │
│  │  getStatistics() / getPlatformMetrics()                     │  │
│  │    └─ Return metrics and risk level                         │  │
│  │                                                              │  │
│  │  updateConfig() / resetMetrics()                            │  │
│  │    └─ Configure and manage data                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│              ↓                                                      │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │        Message Handlers                                      │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  GENERATE_REPLY                                             │  │
│  │    1. Check rate limit                                      │  │
│  │    2. Apply delay if allowed                                │  │
│  │    3. Generate reply via AI                                 │  │
│  │    4. Record metrics                                        │  │
│  │    5. Send to content script                                │  │
│  │                                                              │  │
│  │  CHECK_RATE_LIMIT  / RECORD_REPLY  / RECORD_SKIP           │  │
│  │  GET_RISK_STATISTICS / UPDATE_RISK_CONFIG                  │  │
│  │  RESET_RISK_METRICS                                         │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         STORAGE LAYER                               │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  chrome.storage.local['PersonaSyncRiskMetrics']                    │
│  ┌───────────────────────────────────────────────┐                │
│  │ [                                             │                │
│  │   {                                           │                │
│  │     platform: 'whatsapp',                    │                │
│  │     conversationId: 'chat_123',              │                │
│  │     timestamp: 1707052800000,                │                │
│  │     type: 'reply' | 'skip'                   │                │
│  │   },                                          │                │
│  │   ...more records...                         │                │
│  │ ]                                             │                │
│  │ (Auto-cleanup: 24 hours)                    │                │
│  └───────────────────────────────────────────────┘                │
│                                                                     │
│  chrome.storage.local['PersonaSyncRiskConfig']                     │
│  ┌───────────────────────────────────────────────┐                │
│  │ {                                             │                │
│  │   maxRepliesPerHour: 20,                     │                │
│  │   randomDelayMin: 2000,                      │                │
│  │   randomDelayMax: 8000,                      │                │
│  │   nonReplyChance: 0.1,                       │                │
│  │   perConversationLimit: 5                    │                │
│  │ }                                             │                │
│  │ (Persisted across sessions)                  │                │
│  └───────────────────────────────────────────────┘                │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Message Flow Diagram

```
User Sends Message on Platform (WhatsApp/Discord/etc.)
                    │
                    ▼
         ┌──────────────────────┐
         │ Message Detected     │
         │ (Content Script)     │
         └──────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────┐
    │ Send: GENERATE_REPLY              │
    │   • platform: 'whatsapp'          │
    │   • conversationId: 'chat_123'    │
    │   • incomingMessage: '...'        │
    │   • senderName: 'John'            │
    └───────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────┐
    │ Service Worker receives GENERATE_REPLY        │
    └───────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────┐
    │ Call: checkRateLimit(                         │
    │         'whatsapp',                           │
    │         'chat_123'                            │
    │       )                                        │
    └───────────────────────────────────────────────┘
                    │
           ┌────────┴────────┐
           │                 │
           ▼                 ▼
    ┌─────────────┐   ┌─────────────┐
    │ LIMIT OK    │   │ LIMIT HIT   │
    │ allowed=✓   │   │ allowed=✗   │
    └──────┬──────┘   └──────┬──────┘
           │                 │
           ▼                 ▼
    ┌────────────────────────────────────┐
    │ If not allowed:                    │
    │   • Log skip/block reason          │
    │   • Return error to content script  │
    │   • User sees no suggestion        │
    │   • DONE                           │
    └────────────────────────────────────┘
           │
           │ (if allowed)
           ▼
    ┌────────────────────────────────────┐
    │ Sleep for random delay             │
    │ (2000-8000 ms)                     │
    └────────────────────────────────────┘
           │
           ▼
    ┌────────────────────────────────────┐
    │ Generate Reply                     │
    │ (AI via Ollama)                    │
    └────────────────────────────────────┘
           │
           ▼
    ┌────────────────────────────────────┐
    │ Record: recordReply(               │
    │   'whatsapp',                      │
    │   'chat_123',                      │
    │   'msg_789'                        │
    │ )                                   │
    │                                     │
    │ Stores metric in IndexedDB          │
    └────────────────────────────────────┘
           │
           ▼
    ┌────────────────────────────────────┐
    │ Send to Content Script:            │
    │   {                                │
    │     success: true,                 │
    │     data: {                        │
    │       suggestion: "Hey! ..."      │
    │     }                              │
    │   }                                │
    └────────────────────────────────────┘
           │
           ▼
    ┌────────────────────────────────────┐
    │ Content Script shows Suggestion    │
    │   • Modal appears                  │
    │   • User can edit/approve          │
    │   • User can reject                │
    └────────────────────────────────────┘
           │
           ├─────────────────┬──────────────┐
           ▼                 ▼              ▼
    ┌─────────────┐   ┌─────────────┐  ┌──────────┐
    │ APPROVE     │   │ EDIT        │  │ REJECT   │
    │ Send as-is  │   │ Modify text │  │ Cancel   │
    │             │   │ Then send   │  │          │
    └─────────────┘   └─────────────┘  └──────────┘
           │                 │              │
           └─────────────────┴──────────────┘
                             │
                             ▼
                    ┌────────────────┐
                    │ Message Sent   │
                    │ to Platform    │
                    └────────────────┘
```

---

## Rate Limit Check Logic

```
checkRateLimit(platform, conversationId)
{
    ├─ Step 1: Random Skip Check
    │  │
    │  └─ if random() < 10%
    │     return { allowed: false, type: 'skip' }
    │
    ├─ Step 2: Get Metrics from Storage
    │  │
    │  └─ Load all activity records
    │     Filter: last 60 minutes
    │
    ├─ Step 3: Check Platform Limit
    │  │
    │  ├─ Count replies where:
    │  │  • platform === 'whatsapp'
    │  │  • timestamp > 60 minutes ago
    │  │  • type === 'reply'
    │  │
    │  └─ if count >= 20
    │     return { allowed: false, type: 'rate-limit' }
    │
    ├─ Step 4: Check Conversation Limit
    │  │
    │  ├─ Count replies where:
    │  │  • conversationId === 'chat_123'
    │  │  • timestamp > 60 minutes ago
    │  │  • type === 'reply'
    │  │
    │  └─ if count >= 5
    │     return { allowed: false, type: 'conversation-limit' }
    │
    └─ Step 5: Calculate Random Delay
       │
       └─ delayMs = random(2000, 8000)
          return {
            allowed: true,
            delayMs: delayMs,
            type: 'allowed'
          }
}
```

---

## Risk Level Visualization

```
0%                                              100%
├──────────────────────────────────────────────────┤
│
├────────────┤ VERY LOW (0-40%)   ✅
│            │
│            ├────────────────┤ LOW (40-70%)   ✅
│                             │
│                             ├──────────────┤ MEDIUM (70-90%)   ⚠️
│                                            │
│                                            ├──────┤ HIGH (90-100%)   ⚠️
│                                                   │
│                                                   ├──── BLOCKED (100%+)   ⛔


Real Examples:

Replies: 0/20   (0%)    │████░░░░░░░░░░░░░░░░│  VERY LOW ✅
Replies: 5/20   (25%)   │████████░░░░░░░░░░░░│  LOW ✅
Replies: 10/20  (50%)   │████████████░░░░░░░░│  LOW ✅
Replies: 15/20  (75%)   │████████████████░░░░│  MEDIUM ⚠️
Replies: 19/20  (95%)   │██████████████████░░│  HIGH ⚠️
Replies: 20/20  (100%)  │████████████████████│  BLOCKED ⛔
```

---

## Data Flow: Configuration Update

```
User Interface (Popup)
         │
         │ User changes:
         │ Max Replies/Hour: 20 → 30
         │
         ▼
    Input change event
         │
         ▼
    popup.js listener
         │
         ▼
    chrome.runtime.sendMessage({
        type: 'UPDATE_RISK_CONFIG',
        data: { 
          key: 'maxRepliesPerHour',
          value: 30
        }
    })
         │
         ▼
    Service Worker
         │
         ▼
    riskMitigation.updateConfig('maxRepliesPerHour', 30)
         │
         │ 1. Update in-memory config
         │ 2. Save to storage
         │
         ▼
    chrome.storage.local.set({
        'PersonaSyncRiskConfig': {
            maxRepliesPerHour: 30,  ← UPDATED
            ...
        }
    })
         │
         ▼
    Storage Updated
         │
         ▼
    Future rate checks use new value
    "Max is now 30 replies/hour instead of 20"
```

---

## Storage Lifecycle Diagram

```
Time ───────────────────────────────────────────────→

User Activity (Metrics)
├─ 10:00 Reply 1        ┐
├─ 10:05 Reply 2        │
├─ 10:10 Reply 3        │
├─ 10:15 Skip 1         │
├─ 10:20 Reply 4        │  ← Active Records
├─ 10:25 Reply 5        │    (Used for rate limiting)
│ ...                   │
├─ 23:55 Reply 20       ┘
│
│ (1 hour passes)
│
├─ 11:00 Reply 21       ┐
├─ 11:05 Skip 2         │  ← New Hour Starts
└─ 11:10 Reply 22       ┘    (Old records still valid for 24h)

After 24 hours (10:00 next day):
├─ 10:00 (Day 1) Reply 1       ← DELETED (24h retention)
├─ 10:05 (Day 1) Reply 2       ← DELETED
│ ...                          ← DELETED
│
├─ 11:00 (Day 2) Reply 21      ┐
├─ 11:05 (Day 2) Skip 2        │  ← Kept (< 24h old)
└─ 11:10 (Day 2) Reply 22      ┘

Clean-up runs every time:
  • checkRateLimit() is called
  • getStatistics() is called
  • Automatic purge of records > 24h old
```

---

## Metrics Per Platform Visualization

```
Platform: WhatsApp
  Total Replies: 8/20
  Total Skipped: 1
  Risk Level: LOW ✅
  
  Per Conversation:
    chat_123:     3 replies
    chat_456:     3 replies
    chat_789:     2 replies
    
Platform: Discord
  Total Replies: 12/20
  Total Skipped: 0
  Risk Level: MEDIUM ⚠️
  
  Per Conversation:
    channel_abc:  6 replies (⚠️ at limit)
    channel_def:  4 replies
    channel_ghi:  2 replies

Platform: Google Chat
  Total Replies: 2/20
  Total Skipped: 1
  Risk Level: LOW ✅
  
  Per Conversation:
    space_001:    2 replies

Platform: Instagram
  Total Replies: 0/20
  Total Skipped: 0
  Risk Level: VERY LOW ✅
  
  No conversations yet
```

---

## Configuration State Diagram

```
                    ┌─────────────────────┐
                    │   USER OPENS POPUP  │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  LOAD SETTINGS      │
                    │  FROM STORAGE       │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │   DISPLAY VALUES    │
                    │   IN INPUT FIELDS   │
                    │  - Max: 20          │
                    │  - Delay: 2-8s      │
                    │  - Skip: 10%        │
                    │  - Conv: 5          │
                    └──────────┬──────────┘
                               │
                    ┌──────────┴──────────┐
                    │                    │
                    ▼                    ▼
        ┌─────────────────────┐  ┌─────────────────────┐
        │ USER CHANGES VALUE  │  │  USER VIEWS STATS   │
        │ Max: 20 → 30        │  │ (no change needed)  │
        └──────────┬──────────┘  └──────────┬──────────┘
                   │                        │
                   ▼                        │
        ┌─────────────────────┐             │
        │ SEND UPDATE MESSAGE │             │
        │ UPDATE_RISK_CONFIG  │             │
        └──────────┬──────────┘             │
                   │                        │
                   ▼                        │
        ┌─────────────────────┐             │
        │ SERVICE WORKER:     │             │
        │ Update Config       │             │
        │ Save to Storage     │             │
        │ Log change          │             │
        └──────────┬──────────┘             │
                   │                        │
                   ├────────────┬───────────┘
                   │            │
                   ▼            ▼
        ┌──────────────────────────────┐
        │  UPDATE DISPLAY (NEXT CHECK) │
        │  Max is now 30/hour          │
        │  Future limits use new value │
        └──────────────────────────────┘
```

---

## Risk Escalation Timeline

```
Time ──────────────────────────────────────────→

User Activity (Platform: WhatsApp)
├─ 10:00  1 reply    [Risk: 5%]   ✅ VERY LOW
├─ 10:05  2 replies  [Risk: 10%]  ✅ VERY LOW
├─ 10:10  3 replies  [Risk: 15%]  ✅ VERY LOW
├─ 10:15  4 replies  [Risk: 20%]  ✅ VERY LOW
├─ 10:20  5 replies  [Risk: 25%]  ✅ VERY LOW
├─ 10:25  6 replies  [Risk: 30%]  ✅ VERY LOW
├─ 10:30  7 replies  [Risk: 35%]  ✅ VERY LOW
├─ 10:35  8 replies  [Risk: 40%]  ✅ LOW (borderline)
├─ 10:40  9 replies  [Risk: 45%]  ✅ LOW
├─ 10:45  10 replies [Risk: 50%]  ✅ LOW
│
│ ⚠️ USER INCREASES PACE
│
├─ 10:50  11 replies [Risk: 55%]  ✅ LOW
├─ 10:52  12 replies [Risk: 60%]  ✅ LOW
├─ 10:54  13 replies [Risk: 65%]  ✅ LOW (approaching caution)
├─ 10:56  14 replies [Risk: 70%]  ⚠️ MEDIUM
├─ 10:58  15 replies [Risk: 75%]  ⚠️ MEDIUM
├─ 11:00  16 replies [Risk: 80%]  ⚠️ MEDIUM
│
│ ⚠️⚠️ CRITICAL ZONE
│
├─ 11:02  17 replies [Risk: 85%]  ⚠️ MEDIUM
├─ 11:04  18 replies [Risk: 90%]  ⚠️ HIGH (at warning)
├─ 11:06  19 replies [Risk: 95%]  ⚠️ HIGH (very close)
├─ 11:08  20 replies [Risk: 100%] ⛔ BLOCKED
│
│ ✗ NEXT REPLY BLOCKED
│
└─ 11:10  [BLOCKED] [Risk: 100%] ⛔ CANNOT SEND

UI Progression:
10:00 - Risk Level: LOW ✅ • Replies: 1/20 (5%)
10:30 - Risk Level: LOW ✅ • Replies: 8/20 (40%)
10:50 - Risk Level: MEDIUM ⚠️ • Replies: 14/20 (70%)
11:00 - Risk Level: HIGH ⚠️ • Replies: 20/20 (100%)
11:10 - Risk Level: HIGH ⚠️ • Replies: 20/20 (100%) [BLOCKED]
```

---

## Conclusion

The Platform Risk Mitigation system uses multi-layered rate limiting, random behavior, and transparent monitoring to prevent bot detection while keeping users in full control through configurable settings.
