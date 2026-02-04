# Platform Risk Mitigation - Testing Guide

## Quick Testing Checklist

### Test 1: Rate Limit Enforcement (10 min)

**Prerequisites:**
- Extension installed and working
- Ollama running
- AI model selected

**Steps:**
1. Open DevTools Console
2. Create test script:
```javascript
// Send 20 test replies in rapid succession
for (let i = 0; i < 20; i++) {
  chrome.runtime.sendMessage({
    type: 'GENERATE_REPLY',
    data: {
      platform: 'whatsapp',
      conversationId: 'test_chat_1',
      incomingMessage: `Test message ${i}`,
      senderName: 'TestUser'
    }
  }, (response) => {
    if (!response.success) {
      console.log(`Reply ${i+1} blocked:`, response.error);
    } else {
      console.log(`Reply ${i+1} allowed`);
    }
  });
}
```
3. Observe: First 20 should succeed, subsequent should be blocked
4. Expected result:
   - Replies 1-20: `success: true`
   - Replies 21+: `success: false, error: "Platform rate limit exceeded"`

**Verify in Popup:**
- Open popup
- Check "Risk Level: HIGH ⚠️ • Replies: 20/20 (100%)"

---

### Test 2: Per-Conversation Limit (5 min)

**Setup:**
- Reset metrics (click "Reset Metrics" button in popup)

**Steps:**
1. Send 5 replies to same conversation:
```javascript
for (let i = 0; i < 5; i++) {
  chrome.runtime.sendMessage({
    type: 'GENERATE_REPLY',
    data: {
      platform: 'discord',
      conversationId: 'same_channel',
      incomingMessage: `Message ${i}`,
      senderName: 'User'
    }
  }, (response) => {
    console.log(`Reply ${i+1}:`, response.success ? 'OK' : response.error);
  });
}
```

2. Try 6th reply:
```javascript
chrome.runtime.sendMessage({
  type: 'GENERATE_REPLY',
  data: {
    platform: 'discord',
    conversationId: 'same_channel',
    incomingMessage: 'One more',
    senderName: 'User'
  }
}, (response) => {
  console.log('Reply 6:', response.error);
});
```

**Expected:**
- Replies 1-5: Success ✓
- Reply 6: Blocked with "Conversation rate limit exceeded (5/5 per hour)"

---

### Test 3: Random Delays (3 min)

**Steps:**
1. In popup, set delays:
   - Min: 1000ms
   - Max: 2000ms

2. Send a reply and time it:
```javascript
const start = Date.now();
chrome.runtime.sendMessage({
  type: 'GENERATE_REPLY',
  data: {
    platform: 'whatsapp',
    conversationId: 'delay_test',
    incomingMessage: 'Test delay',
    senderName: 'User'
  }
}, (response) => {
  const elapsed = Date.now() - start;
  console.log(`Took ${elapsed}ms (should be 1000-2000ms)`);
});
```

3. Repeat 5 times

**Expected:**
- All responses take between 1000-2000ms
- Variable timing each time (not consistent)
- No two responses take exactly same time

---

### Test 4: Random Non-Reply Behavior (5 min)

**Setup:**
- Set "Non-Reply Chance" to 50% (easier to test)
- Reset metrics

**Steps:**
1. Send 20 replies:
```javascript
let successCount = 0;
let blockCount = 0;

for (let i = 0; i < 20; i++) {
  chrome.runtime.sendMessage({
    type: 'GENERATE_REPLY',
    data: {
      platform: 'instagram',
      conversationId: 'skip_test',
      incomingMessage: `Test ${i}`,
      senderName: 'User'
    }
  }, (response) => {
    if (response.success) {
      successCount++;
      console.log(`${i+1}: SUCCESS`);
    } else if (response.type === 'skip') {
      blockCount++;
      console.log(`${i+1}: SKIPPED`);
    }
  });
  
  // Stagger requests
  await new Promise(r => setTimeout(r, 100));
}
```

2. Check stats in popup

**Expected:**
- ~10 successes, ~10 skips (at 50% chance)
- Approximately equal distribution
- Type reported as 'skip' for non-replies

---

### Test 5: Risk Status Monitoring (2 min)

**Steps:**
1. Open extension popup
2. Look at "⚠️ PLATFORM RISK MITIGATION" section
3. Check risk status box shows live data

**Expected Displays:**
- Risk Level: LOW ✅ (0-40%)
- Risk Level: MEDIUM ⚠️ (40-70%)
- Risk Level: HIGH ⚠️ (70-100%)
- Shows current reply count
- Percentage of limit used

**Verify Updates:**
- Generate a reply
- Status should update within 5 seconds
- Count increases

---

### Test 6: Configuration Persistence (3 min)

**Steps:**
1. Open popup
2. Change settings:
   - Max Replies: 30
   - Delay Min: 3000
   - Delay Max: 10000
   - Non-Reply: 15%
   - Per-Conversation: 8

3. Close popup
4. Wait 10 seconds
5. Reopen popup

**Expected:**
- All values still showing same changes
- Settings persisted to local storage

**Verify in Code:**
```javascript
chrome.storage.local.get('PersonaSyncRiskConfig', (data) => {
  console.log('Saved config:', data.PersonaSyncRiskConfig);
});
```

---

### Test 7: Risk Statistics Report (2 min)

**Setup:**
- Generate some replies first

**Steps:**
1. Click "Risk Stats" button in popup
2. Wait for download
3. Open downloaded `PersonaSync-Risk-Report-*.txt`

**Expected Report Contains:**
```
Platform Risk Mitigation Report
================================

Generated: [Current timestamp]

Configuration:
  Max Replies/Hour: 20
  Random Delay: 2000ms - 8000ms
  Non-Reply Chance: 10%
  Per-Conversation Limit: 5

Last Hour Activity:
  Total Replies: [Count]
  Total Skipped: [Count]

Per-Platform Breakdown:
  WHATSAPP:
    Replies: X/20
    Skipped: Y
    Risk Level: [LEVEL]
  ...
```

---

### Test 8: Reset Metrics (2 min)

**Setup:**
- Have some metrics (send a few replies)

**Steps:**
1. Open popup
2. Click "Reset Metrics"
3. Click OK in confirmation dialog
4. Check risk status

**Expected:**
- Status updates to show 0 replies
- Risk Level: LOW ✅ (0%)
- Metrics cleared from storage

**Verify:**
```javascript
chrome.storage.local.get('PersonaSyncRiskMetrics', (data) => {
  console.log('Metrics after reset:', data.PersonaSyncRiskMetrics);
  // Should be empty array []
});
```

---

### Test 9: Multi-Platform Isolation (5 min)

**Steps:**
1. Max replies set to 10
2. Send 10 replies to WhatsApp
3. Send replies to Discord

**Expected:**
- WhatsApp: Blocked after 10 replies ✓
- Discord: Still allows replies (independent limit) ✓
- Each platform has separate counter

**Verify in Stats:**
- WhatsApp: 10/10 (100%)
- Discord: X/10 (X%) - much lower

---

### Test 10: Conversation Isolation (5 min)

**Setup:**
- Per-conversation limit: 3
- Reset metrics

**Steps:**
1. Send 3 replies to Chat A
2. Send 3 replies to Chat B
3. Try 4th reply to Chat A
4. Try 4th reply to Chat B

**Expected:**
- Chat A Reply 4: BLOCKED (conversation limit) ✓
- Chat B Reply 4: BLOCKED (conversation limit) ✓
- Each conversation has separate limit
- Platform limit not reached (6 total < 20 max)

---

## Load Testing

### Test 11: High-Volume Stress Test (10 min)

**Steps:**
```javascript
// Send 100 replies rapidly
const results = { success: 0, blocked: 0, skipped: 0 };

for (let i = 0; i < 100; i++) {
  chrome.runtime.sendMessage({
    type: 'GENERATE_REPLY',
    data: {
      platform: ['whatsapp', 'discord', 'google_chat', 'instagram'][i % 4],
      conversationId: `conv_${i % 5}`,
      incomingMessage: `Test ${i}`,
      senderName: 'User'
    }
  }, (response) => {
    if (response.success) results.success++;
    else if (response.type === 'skip') results.skipped++;
    else results.blocked++;
  });
}

// After all complete (wait 5s)
setTimeout(() => {
  console.log('Results:', results);
  // Expected: ~60 success, ~10 skipped, ~30 blocked
}, 5000);
```

**Expected:**
- No crashes
- No memory leaks
- Proper rate limit enforcement
- Consistent behavior under load

---

## Edge Cases

### Test 12: Exact Limit Boundary (3 min)

**Setup:**
- Max replies: 20

**Steps:**
1. Send exactly 20 replies
2. Check reply 20: Should succeed
3. Send reply 21: Should fail

**Expected:**
- 20th: `success: true` ✓
- 21st: `success: false, type: 'rate-limit'` ✓

---

### Test 13: Time-Based Reset (30 min) ⏱️

**Long Test - Skip if Needed**

**Steps:**
1. Send 20 replies (fill quota)
2. Check: blocked
3. Wait 60 minutes (or modify time in code)
4. Next reply should succeed

**Expected:**
- After hour passes, metrics reset
- Quota available again

---

### Test 14: Kill Switch Interaction (5 min)

**Steps:**
1. Send reply → succeeds
2. Toggle Master Kill Switch OFF
3. Try to send reply → should fail immediately
4. Check risk stats → should return error
5. Toggle ON
6. Send reply → succeeds again

**Expected:**
- Kill switch stops all operations
- Risk mitigation still respects kill switch
- Reset when kill switch ON again

---

## Performance Benchmarks

### Test 15: Check Rate Limit Performance (2 min)

**Steps:**
```javascript
// Time 1000 rate limit checks
const times = [];
for (let i = 0; i < 1000; i++) {
  const start = performance.now();
  await riskMitigation.checkRateLimit('whatsapp', 'chat_123');
  times.push(performance.now() - start);
}

const avg = times.reduce((a,b) => a+b) / times.length;
const max = Math.max(...times);
const min = Math.min(...times);

console.log(`Avg: ${avg.toFixed(2)}ms, Min: ${min.toFixed(2)}ms, Max: ${max.toFixed(2)}ms`);
```

**Expected:**
- Average: <1ms
- Max: <5ms
- No significant slowdown

---

## Testing Checklist

- [ ] Test 1: Rate Limit Enforcement
- [ ] Test 2: Per-Conversation Limit
- [ ] Test 3: Random Delays
- [ ] Test 4: Random Non-Reply Behavior
- [ ] Test 5: Risk Status Monitoring
- [ ] Test 6: Configuration Persistence
- [ ] Test 7: Risk Statistics Report
- [ ] Test 8: Reset Metrics
- [ ] Test 9: Multi-Platform Isolation
- [ ] Test 10: Conversation Isolation
- [ ] Test 11: High-Volume Stress Test
- [ ] Test 12: Exact Limit Boundary
- [ ] Test 13: Time-Based Reset (Optional)
- [ ] Test 14: Kill Switch Interaction
- [ ] Test 15: Performance Benchmarks

---

## Acceptance Criteria Verification

### ✓ Reduced Ban Risk
- Rate limiting prevents >20 replies/hour per platform
- Per-conversation limits prevent chat spam
- Random delays simulate human behavior
- Random skips prevent bot detection

### ✓ Max Replies Per Hour
- Default: 20 replies
- Configurable in UI
- Enforced per platform
- Tracked in metrics

### ✓ Random Non-Reply Behavior
- Default: 10% chance
- Configurable in UI
- Prevents bot-like patterns
- Recorded as 'skip' type

---

## Reporting Issues

If tests fail, collect:

1. **Console output** - All error messages
2. **Metrics state** - Run:
```javascript
chrome.runtime.sendMessage(
  { type: 'GET_RISK_STATISTICS' },
  (r) => console.log('Stats:', r.data)
);
```

3. **Configuration** - Run:
```javascript
chrome.storage.local.get('PersonaSyncRiskConfig', 
  (d) => console.log('Config:', d)
);
```

4. **Browser version** - Check Help → About

5. **Reproduction steps** - Exact steps to reproduce
