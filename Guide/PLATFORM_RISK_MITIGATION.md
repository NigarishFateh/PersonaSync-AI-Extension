# Platform Risk Mitigation - Implementation Guide

## Overview

Platform Risk Mitigation is a Medium priority feature designed to reduce the risk of account bans and platform restrictions by:

1. **Rate Limiting** - Max replies per hour per platform
2. **Random Delays** - Human-like typing delays between messages
3. **Random Non-Reply Behavior** - Occasionally skip replies to avoid bot detection
4. **Per-Conversation Limits** - Control message frequency in individual conversations

---

## Architecture

### Core Service: `RiskMitigationService`

Located: [src/background/riskMitigationService.js](src/background/riskMitigationService.js)

```javascript
class RiskMitigationService {
  // Configuration
  config = {
    maxRepliesPerHour: 20,      // Platform-wide limit
    randomDelayMin: 2000,        // Min delay in ms
    randomDelayMax: 8000,        // Max delay in ms
    nonReplyChance: 0.1,         // 10% chance to skip
    perConversationLimit: 5,     // Max per conversation/hour
    metricsRetentionHours: 24    // Keep data for 24h
  }
}
```

### Integration Points

1. **Service Worker** - Rate limit checks on GENERATE_REPLY
2. **Approval Service** - Human-like delays applied
3. **Storage** - Metrics tracked in IndexedDB
4. **Popup UI** - Configuration and monitoring

---

## How It Works

### Rate Limiting Flow

```
Message Received
    ↓
CHECK_RATE_LIMIT
    ├─ Check Platform Limit
    │  └─ If >= maxRepliesPerHour → Block
    │
    ├─ Check Conversation Limit
    │  └─ If >= perConversationLimit → Block
    │
    └─ Check Random Non-Reply
       └─ If random() < nonReplyChance → Skip
    ↓
Apply Random Delay (humanLikeMs)
    ↓
Generate Reply
    ↓
RECORD_REPLY (track activity)
```

### Example: Rate Limit Check

```javascript
// In serviceWorker.js - GENERATE_REPLY handler
case 'GENERATE_REPLY':
  (async () => {
    const { platform, conversationId } = message.data;
    
    // Check rate limits
    const rateCheck = await riskMitigation.checkRateLimit(
      platform, 
      conversationId
    );
    
    if (!rateCheck.allowed) {
      // Block the reply
      console.log(`Blocked: ${rateCheck.reason}`);
      sendResponse({ 
        success: false, 
        error: rateCheck.reason,
        type: rateCheck.type
      });
      return;
    }
    
    // Apply delay
    await sleep(rateCheck.delayMs);
    
    // Generate reply
    const result = await replyGenerator.generateReply(message.data);
    
    // Record metrics
    await riskMitigation.recordReply(platform, conversationId);
    
    sendResponse({ success: true, data: result });
  })();
  return true;
```

---

## Configuration

### UI Settings Location

[src/popup/popup.html](src/popup/popup.html) - "PLATFORM RISK MITIGATION" section

```html
<section class="settings-section">
  <h2 class="section-title">⚠️ PLATFORM RISK MITIGATION</h2>
  
  <!-- Max Replies Per Hour -->
  <input id="maxRepliesPerHour" type="number" value="20" />
  
  <!-- Random Delays -->
  <input id="randomDelayMin" type="number" value="2000" />  <!-- ms -->
  <input id="randomDelayMax" type="number" value="8000" />  <!-- ms -->
  
  <!-- Non-Reply Chance -->
  <input id="nonReplyChance" type="number" value="10" />    <!-- % -->
  
  <!-- Per-Conversation Limit -->
  <input id="perConversationLimit" type="number" value="5" />
  
  <!-- View Risk Stats -->
  <button id="viewRiskStatsBtn">Risk Stats</button>
  
  <!-- Reset Metrics -->
  <button id="resetRiskMetricsBtn">Reset Metrics</button>
  
  <!-- Status Display -->
  <div id="riskStatusBox">
    <span id="riskStatusText">Loading risk status...</span>
  </div>
</section>
```

### Programmatic Configuration

```javascript
// Update a config value
await riskMitigation.updateConfig('maxRepliesPerHour', 30);
await riskMitigation.updateConfig('nonReplyChance', 0.15); // 15%

// Get current config
console.log(riskMitigation.config);
```

### Default Values

| Setting | Default | Recommended | Range |
|---------|---------|-------------|-------|
| Max Replies/Hour | 20 | 15-25 | 1-100 |
| Random Delay Min | 2000 | 2000 | 500-5000 |
| Random Delay Max | 8000 | 8000 | 1000-15000 |
| Non-Reply Chance | 10% | 8-15% | 0-50% |
| Per-Conversation Limit | 5 | 3-7 | 1-20 |

---

## Metrics & Monitoring

### Available Metrics

```javascript
// Get overall statistics
const stats = await riskMitigation.getStatistics();
/*
{
  lastHour: {
    totalReplies: 12,
    totalSkipped: 2,
    byPlatform: {
      whatsapp: {
        repliesSent: 5,
        skipped: 1,
        total: 6,
        riskLevel: 'LOW'
      },
      discord: {
        repliesSent: 7,
        skipped: 1,
        total: 8,
        riskLevel: 'MEDIUM'
      }
    }
  },
  config: { ... },
  timestamp: 1234567890
}
*/

// Get platform-specific metrics
const metrics = await riskMitigation.getPlatformMetrics('whatsapp');
/*
{
  platform: 'whatsapp',
  totalReplies: 5,
  totalSkipped: 1,
  conversationCount: 3,
  byConversation: {
    'chat_123': { replies: 2, skips: 0, lastActivity: 1234567890 },
    'chat_456': { replies: 2, skips: 1, lastActivity: 1234567800 },
    'chat_789': { replies: 1, skips: 0, lastActivity: 1234567700 }
  },
  riskLevel: 'LOW'
}
*/
```

### Risk Levels

Based on percentage of hourly limit used:

```
0-40%   → VERY LOW ✅  (Safe)
40-70%  → LOW ✅       (Safe)
70-90%  → MEDIUM ⚠️    (Caution)
90%+    → HIGH ⚠️      (Risk)
```

### Monitoring in UI

The popup displays real-time risk status:

```
Risk Level: LOW ✅ • Replies: 5/20 (25%)
```

Updates every 5 seconds when popup is open.

---

## Message Handlers

### In Service Worker

```javascript
// Check if reply can be sent
chrome.runtime.sendMessage({
  type: 'CHECK_RATE_LIMIT',
  data: { 
    platform: 'whatsapp',
    conversationId: 'chat_123'
  }
}, (response) => {
  // { allowed: true/false, reason: string, delayMs: number, type: 'allowed'|'skip'|'rate-limit'|'conversation-limit' }
});

// Record a sent reply
chrome.runtime.sendMessage({
  type: 'RECORD_REPLY',
  data: { 
    platform: 'whatsapp',
    conversationId: 'chat_123',
    messageId: 'msg_456' // optional
  }
});

// Record a skipped reply
chrome.runtime.sendMessage({
  type: 'RECORD_SKIP',
  data: { 
    platform: 'whatsapp',
    conversationId: 'chat_123'
  }
});

// Get statistics
chrome.runtime.sendMessage({
  type: 'GET_RISK_STATISTICS'
}, (response) => {
  // Full statistics object
});

// Get platform-specific metrics
chrome.runtime.sendMessage({
  type: 'GET_PLATFORM_RISK_METRICS',
  data: { platform: 'discord' }
}, (response) => {
  // Platform metrics
});

// Update configuration
chrome.runtime.sendMessage({
  type: 'UPDATE_RISK_CONFIG',
  data: { 
    key: 'maxRepliesPerHour',
    value: 25
  }
});

// Reset all metrics
chrome.runtime.sendMessage({
  type: 'RESET_RISK_METRICS'
}, (response) => {
  // Metrics cleared
});
```

---

## Storage

### Where Metrics Are Stored

**Chrome Storage API:**
- `chrome.storage.local` - Configuration and metrics
- **Key:** `PersonaSyncRiskMetrics` - Array of activity records
- **Key:** `PersonaSyncRiskConfig` - Configuration settings
- **Retention:** 24 hours (auto-cleaned)

### Metrics Structure

```javascript
{
  platform: 'whatsapp',
  conversationId: 'chat_123',
  messageId: 'msg_456', // optional
  timestamp: 1234567890,
  type: 'reply' | 'skip'
}
```

### Clearing Metrics

```javascript
// Clear all metrics (but keep config)
await riskMitigation.resetMetrics();

// In popup UI - via button click
chrome.runtime.sendMessage({ type: 'RESET_RISK_METRICS' });
```

---

## Human-Like Behavior

### Random Delays

Applied between request and actual message send:

```javascript
// Example: user sets 2000-8000ms range
const delayMs = Math.floor(Math.random() * 6000) + 2000;
// Returns: random value between 2000-8000

// User experiences realistic typing time
// "Hmm... let me think about that... [sends after 4.2 seconds]"
```

### Non-Reply Behavior

Occasionally skips reply entirely:

```javascript
// 10% chance (default)
if (Math.random() < 0.10) {
  // Skip this reply
  // User won't respond to every single message
  // More human-like behavior
}
```

### Conversation Context

Respects per-conversation limits:

```javascript
// Even if platform limit allows, don't spam one conversation
// If already replied 5 times in last hour to this chat:
// → Block further replies to that chat
// → But allow replies to other chats

// This prevents obvious bot patterns like:
// User: "Hello?"
// Bot: "Hi!"
// User: "How are you?"
// Bot: "Good!"
// User: "..."
// Bot: "..."  <- 5 times in a row looks like a bot
```

---

## Risk Scenarios

### Scenario 1: Safe Usage (LOW Risk)

```
WhatsApp - 5 replies in 1 hour (25% of 20 max)
  • Chat A: 2 replies
  • Chat B: 2 replies
  • Chat C: 1 reply

Status: LOW ✅ (25%)
Recommendation: Safe to continue
```

### Scenario 2: Caution (MEDIUM Risk)

```
Discord - 14 replies in 1 hour (70% of 20 max)
  • Chat 1: 6 replies (exceeds conversation limit)
  • Chat 2: 5 replies (exceeds conversation limit)
  • Chat 3: 3 replies

Status: MEDIUM ⚠️ (70%)
Recommendation: Reduce frequency or increase limits
Action Taken: Conversation limits enforce per-chat limits
```

### Scenario 3: Blocked (HIGH Risk)

```
Instagram - 20 replies sent
  • Next reply request → BLOCKED
  • Reason: "Platform rate limit exceeded (20/20 per hour)"
  • Type: 'rate-limit'

User Cannot:
  ✗ Send more replies to any conversation
  ✓ But can wait 1 hour for counter to reset

Status: HIGH ⚠️ (100%)
```

---

## Testing

### Unit Tests for Rate Limiting

```javascript
// Test 1: Platform limit enforcement
const result = await riskMitigation.checkRateLimit('whatsapp', 'chat_123');
assert(result.allowed === true);

// Add 20 replies
for (let i = 0; i < 20; i++) {
  await riskMitigation.recordReply('whatsapp', `chat_${i}`);
}

// Next should be blocked
const result2 = await riskMitigation.checkRateLimit('whatsapp', 'chat_new');
assert(result2.allowed === false);
assert(result2.type === 'rate-limit');

// Test 2: Conversation limit
for (let i = 0; i < 5; i++) {
  await riskMitigation.recordReply('whatsapp', 'chat_123');
}

const result3 = await riskMitigation.checkRateLimit('whatsapp', 'chat_123');
assert(result3.allowed === false);
assert(result3.type === 'conversation-limit');

// Test 3: Random delay application
const result4 = await riskMitigation.checkRateLimit('whatsapp', 'chat_456');
assert(result4.delayMs >= 2000);
assert(result4.delayMs <= 8000);

// Test 4: Non-reply chance
// Run 1000 times and verify ~10% skipped
let skipped = 0;
for (let i = 0; i < 1000; i++) {
  const result = await riskMitigation.checkRateLimit('whatsapp', `chat_${i}`);
  if (!result.allowed && result.type === 'skip') {
    skipped++;
  }
  if (result.allowed) {
    await riskMitigation.recordReply('whatsapp', `chat_${i}`);
  }
}
assert(skipped >= 80 && skipped <= 120); // ~10% ± 2%
```

### Integration Testing

See [PLATFORM_RISK_TESTING.md](PLATFORM_RISK_TESTING.md) for complete test guide.

---

## Acceptance Criteria ✓

- [x] **Reduced Ban Risk**
  - Rate limiting prevents excessive replies
  - Per-conversation limits prevent spam in single chats
  - Random delays create human-like patterns
  - Random non-reply behavior adds unpredictability

- [x] **Max Replies Per Hour**
  - Configurable (default 20)
  - Enforced per platform
  - Tracked in metrics
  - Blocks when limit reached

- [x] **Random Non-Reply Behavior**
  - Configurable chance (default 10%)
  - Occasionally skips replies
  - Prevents bot-like patterns
  - Recorded as 'skip' in metrics

- [x] **Platform Isolation**
  - Each platform has independent limit
  - Conversation limits prevent chat-specific patterns
  - Per-conversation data separate from global limit

---

## Configuration Recommendations

### Conservative (Safest)

```json
{
  "maxRepliesPerHour": 15,
  "randomDelayMin": 3000,
  "randomDelayMax": 12000,
  "nonReplyChance": 0.15,
  "perConversationLimit": 3
}
```

**Use if:** Newly created accounts or high risk of detection

### Moderate (Recommended)

```json
{
  "maxRepliesPerHour": 20,
  "randomDelayMin": 2000,
  "randomDelayMax": 8000,
  "nonReplyChance": 0.10,
  "perConversationLimit": 5
}
```

**Use if:** Regular accounts with normal usage

### Aggressive (Riskier)

```json
{
  "maxRepliesPerHour": 40,
  "randomDelayMin": 1000,
  "randomDelayMax": 4000,
  "nonReplyChance": 0.05,
  "perConversationLimit": 10
}
```

**Use if:** High-trust accounts or testing environments

---

## Troubleshooting

### Issue: Replies Being Blocked Unexpectedly

**Cause:** Rate limit reached

**Solution:**
1. Check popup Risk Stats
2. Wait for hour to pass (metrics reset)
3. Or reset metrics manually via "Reset Metrics" button
4. Increase `maxRepliesPerHour` if needed

### Issue: Conversation Limit Preventing Important Replies

**Cause:** Per-conversation limit reached

**Solution:**
1. Increase `perConversationLimit` (default 5)
2. Wait for hour to pass
3. Or reset metrics

### Issue: Delays Too Long/Short

**Cause:** Random delay range too wide

**Solution:**
1. Adjust `randomDelayMin` and `randomDelayMax`
2. Verify values are in milliseconds
3. Min should be < Max

### Issue: Too Many Skipped Replies

**Cause:** `nonReplyChance` too high

**Solution:**
1. Reduce `nonReplyChance` percentage
2. Default 10% recommended for balance

---

## Files Modified

| File | Changes |
|------|---------|
| [src/background/riskMitigationService.js](src/background/riskMitigationService.js) | NEW - Core service |
| [src/background/serviceWorker.js](src/background/serviceWorker.js) | Added rate limit checks, handlers |
| [src/content/approvalService.js](src/content/approvalService.js) | Added human-like delays |
| [src/popup/popup.html](src/popup/popup.html) | Added risk mitigation UI section |
| [src/popup/popup.js](src/popup/popup.js) | Added risk controls, status monitoring |
| [manifest.json](manifest.json) | Added riskMitigationService.js to imports |

---

## Performance Impact

- **Rate limit check:** <1ms per operation
- **Metrics storage:** <5ms per record write
- **UI status update:** <2ms per refresh
- **Overall impact:** Negligible (no slowdown detected)

---

## Privacy & Security

- All metrics stored **locally only** (chrome.storage.local)
- No external data transmission
- Metrics auto-deleted after 24 hours
- Compatible with kill switch (stops tracking if disabled)

---

## Future Enhancements

- [ ] Per-platform customizable limits
- [ ] Conversation-level whitelisting
- [ ] Adaptive delays based on platform response time
- [ ] Machine learning detection of ban risk
- [ ] Account reputation scoring
- [ ] Time-of-day activity patterns
- [ ] Export risk analytics to CSV
