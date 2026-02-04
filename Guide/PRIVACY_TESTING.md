# Privacy Safeguards - Testing & Verification Guide

## Quick Start Privacy Check

### Test 1: Initial Consent Disclosure (5 min)

**Setup:**
1. Clear extension storage:
   - Open `chrome://apps`
   - Right-click PersonaSync AI
   - Select "Remove from Chrome"
2. Reinstall extension from folder

**Test Steps:**
1. Click extension icon (or go to popup)
2. Observe: Privacy disclosure modal appears
3. Modal shows:
   - 🔒 Header
   - Data protection explanation
   - List of what IS stored
   - List of what is NOT collected
   - Your Controls section
   - Privacy guarantee box
   - Consent checkbox
   - Master Switch toggle
   - Data Collection toggle

**Verify Modal Content:**
- [ ] Header says "Privacy & Data Protection"
- [ ] Shows "How We Protect Your Data" section
- [ ] Lists 6 protection points
- [ ] Shows privacy guarantee
- [ ] Explains what data is stored
- [ ] Explains storage location (IndexedDB)
- [ ] Your Controls section visible
- [ ] Consent checkbox shown
- [ ] Accept/Decline buttons visible

**User Interactions:**
- [ ] Can toggle Master Switch in modal
- [ ] Can toggle Data Collection in modal
- [ ] Clicking outside modal doesn't close it
- [ ] Must check consent box to proceed
- [ ] Clicking "Decline" prevents extension use

**Expected Result:**
- Modal is clear, professional, informative
- Cannot proceed without consent
- User understands privacy implications

---

## Privacy Kill Switch Testing

### Test 2: Master Kill Switch - OFF (5 min)

**Prerequisite:** User has consented

**Test Steps:**
1. Open extension popup
2. Go to "PRIVACY & SECURITY" section
3. Find "Master Kill Switch" toggle
4. Toggle it OFF
5. Observe UI update
6. Open messaging platform (WhatsApp, Discord, etc.)
7. Have someone send you a message
8. Wait 5 seconds
9. Observe: No suggestion appears

**Verify Behavior:**
- [ ] Kill switch toggle shows OFF state
- [ ] Toggle smoothly transitions
- [ ] Console message appears: "KILL SWITCH ACTIVATED"
- [ ] Message received but NO suggestion generated
- [ ] Extension features completely disabled
- [ ] Content scripts stop listening

**Expected Result:**
- Master kill switch completely disables extension
- All background processing stops
- No AI suggestions, no data collection

### Test 3: Master Kill Switch - Back ON (5 min)

**Continuing from Test 2:**

**Test Steps:**
1. Toggle Master Kill Switch back ON
2. Wait 2 seconds
3. Have another message sent to you
4. Observe: Suggestion generates normally

**Verify Behavior:**
- [ ] Toggle shows ON state
- [ ] Console message: "Extension re-enabled"
- [ ] Message generates suggestion
- [ ] All features resume

**Expected Result:**
- Toggling ON reactivates extension
- Extension resumes normal operation

---

## Data Collection Toggle Testing

### Test 4: Data Collection - OFF (8 min)

**Prerequisite:** Master switch is ON, consent given

**Test Setup:**
1. Open DevTools (F12)
2. Go to Application → IndexedDB → PersonaSyncHistory
3. Note current message count

**Test Steps:**
1. In popup, go to "PRIVACY & SECURITY"
2. Find "Data Collection" toggle
3. Toggle it OFF
4. Observe UI update
5. Go to messaging platform
6. Have someone send you a message
7. Wait 3 seconds (AI generates suggestion)
8. Check IndexedDB again

**Verify Behavior:**
- [ ] Data Collection toggle shows OFF
- [ ] Console message: "Data collection disabled"
- [ ] Message received
- [ ] Suggestion still generates (AI works)
- [ ] Message NOT stored in IndexedDB
- [ ] Message count in DB unchanged
- [ ] But: Suggestion still shows (uses context without storing)

**Expected Result:**
- Data collection OFF stops message storage
- AI processing continues (uses existing data)
- No new messages saved to IndexedDB

### Test 5: Data Collection - Back ON (5 min)

**Continuing from Test 4:**

**Test Steps:**
1. Toggle Data Collection back ON
2. Have another message sent
3. Wait 3 seconds
4. Check IndexedDB message count

**Verify Behavior:**
- [ ] Data Collection toggle shows ON
- [ ] Console message: "Data collection enabled"
- [ ] New message IS stored in IndexedDB
- [ ] Message count increased by 1

**Expected Result:**
- Toggling ON resumes data collection
- Messages stored normally

---

## Fetch Interceptor Testing

### Test 6: Block External Requests (5 min)

**Setup:**
1. Open DevTools Console
2. Extension should have already loaded privacy manager

**Test Steps:**
1. In console, try to fetch external URL:
```javascript
fetch('https://example.com/api')
  .then(r => r.json())
  .catch(e => console.error('Fetch blocked:', e))
```

2. Observe: Request blocked
3. Console shows: "PersonaSync AI Privacy: Blocked external request"

**Verify:**
- [ ] External request fails
- [ ] Warning logged to console
- [ ] Returns 403 Forbidden
- [ ] No data transmitted

### Test 7: Allow Localhost Requests (3 min)

**Test Steps:**
1. Verify Ollama is running on localhost:11434
2. Check extension can still reach it:
```javascript
fetch('http://localhost:11434/api/tags')
  .then(r => r.json())
  .then(d => console.log('Ollama OK:', d))
```

3. Observe: Request succeeds

**Verify:**
- [ ] Ollama request succeeds
- [ ] No warnings in console
- [ ] Returns 200 OK
- [ ] Received model list

**Expected Result:**
- Localhost requests allowed
- External requests blocked
- Only Ollama API accessible

---

## Privacy Report Testing

### Test 8: Generate Privacy Report (3 min)

**Test Steps:**
1. Open extension popup
2. Go to "PRIVACY & SECURITY" section
3. Click "Privacy Report" button
4. Observe: File download starts
5. Verify filename: `PersonaSync-Privacy-Report-{timestamp}.txt`
6. Open downloaded file

**Verify Report Content:**
- [ ] Contains "Privacy Report" header
- [ ] Shows extension enabled status
- [ ] Shows consent status
- [ ] Shows data collection status
- [ ] Lists storage location: "Local Only"
- [ ] External data leakage: "None"
- [ ] Lists data types stored (4-5 items)
- [ ] Lists data never collected (5-6 items)
- [ ] Shows local servers: "Ollama"
- [ ] Shows external servers: "None"
- [ ] Contains timestamp

**Expected Result:**
- Report downloads successfully
- All privacy details included
- No sensitive information leaked
- Timestamp confirms recency

---

## Data Deletion Testing

### Test 9: Clear All Data (5 min)

**Setup:**
1. Generate several messages (populate IndexedDB)
2. Go to popup and note data exists

**Test Steps:**
1. Click "Clear Data" button
2. Confirmation dialog appears
3. Click "OK" to confirm
4. Wait 2 seconds
5. Open DevTools → Application → IndexedDB
6. Navigate to PersonaSyncHistory

**Verify Deletion:**
- [ ] Confirmation dialog shown
- [ ] Can cancel deletion
- [ ] After confirming: IndexedDB cleared
- [ ] All messages deleted
- [ ] No data remains in storage
- [ ] Extension still functional
- [ ] Settings preserved

**Check Preserved Settings:**
```javascript
// These should remain
chrome.storage.local.get(['privacyConsent', 'privacyEnabled', 'dataCollectionEnabled'],
  (data) => console.log('Privacy settings preserved:', data)
)
```

**Expected Result:**
- All user data deleted
- Privacy settings preserved
- Extension remains functional

---

## Transparency Logging

### Test 10: Privacy Operations Log (5 min)

**Test Steps:**
1. Open DevTools Console
2. Clear any existing logs
3. Reload extension
4. Observe console messages

**Expected Log Messages:**
```
PersonaSync AI: Privacy interceptors enabled
PersonaSync AI: Privacy Status...
  Extension Enabled: true
  User Consent: true
  Data Collection: true
  Storage Type: Local-Only
  Data Synced to Cloud: NO
  External APIs Used: Ollama (Localhost Only)
```

**Verify Logs:**
- [ ] Extension logs on startup
- [ ] Shows privacy status
- [ ] Lists what's protected
- [ ] Confirms local-only storage
- [ ] No cloud sync mentioned
- [ ] Only Ollama as external

**Expected Result:**
- All operations logged transparently
- Users can verify privacy in console

---

## Settings Integration

### Test 11: Privacy Settings Persistence (5 min)

**Test Steps:**
1. Set Master Switch to OFF
2. Set Data Collection to OFF
3. Close extension popup
4. Reload extension (reload browser tab)
5. Open popup again

**Verify:**
- [ ] Master Switch still OFF
- [ ] Data Collection still OFF
- [ ] Settings persisted locally
- [ ] No reset to defaults

**Test Steps 2:**
1. Set both back to ON
2. Verify they stay ON after reload

**Expected Result:**
- Privacy settings persist across sessions
- Stored in local storage (not synced)

---

## Cross-Platform Privacy

### Test 12: Kill Switch Affects All Platforms (10 min)

**Test Steps:**
1. Open two platform tabs:
   - Tab A: WhatsApp Web
   - Tab B: Discord
2. Toggle Master Kill Switch OFF in popup
3. Have messages sent to both platforms
4. Observe: No suggestions on either

**Test Steps 2:**
1. Toggle back ON
2. Have messages sent again
3. Verify: Suggestions work on both

**Expected Result:**
- Kill switch affects all platforms
- Central control point works

---

## Edge Cases & Stress Tests

### Test 13: Rapid Toggle (3 min)

**Test Steps:**
1. Rapidly toggle Master Switch ON/OFF/ON/OFF (5 times)
2. Check console for errors
3. Have a message sent
4. Verify extension still works

**Expected Result:**
- No crashes or errors
- Extension remains stable
- Final state honored

### Test 14: Disable with Pending Suggestion (5 min)

**Test Steps:**
1. Send message (suggestion generating)
2. Immediately toggle Master Kill Switch OFF
3. Observe: Suggestion either:
   - Appears but isn't sent, OR
   - Doesn't appear at all

**Expected Result:**
- No suggestion processed
- No data collected
- No message sent

### Test 15: No Consent State (5 min)

**Setup:**
1. Reset extension (remove and reinstall)
2. When privacy modal appears, DON'T accept
3. Click "Decline"

**Test Steps:**
1. Try to have message sent
2. Observe: No suggestion appears
3. Check console: "Extension disabled or consent not given"

**Expected Result:**
- No features work without consent
- User cannot bypass consent requirement

---

## Browser DevTools Inspection

### Test 16: Verify Local Storage Only (5 min)

**Test Steps:**
1. Open DevTools → Application
2. Check Storage sources:
   - [ ] chrome.storage.local - Contains settings
   - [ ] IndexedDB → PersonaSyncHistory - Contains messages
   - [ ] Local Storage - Should be empty
   - [ ] Session Storage - Should be empty
   - [ ] Cookies - Should be empty

**Verify No Cloud Sync:**
```javascript
// Check what's in each storage
chrome.storage.local.get(null, data => {
  console.log('chrome.storage.local:', data)
})

chrome.storage.sync.get(null, data => {
  console.log('chrome.storage.sync:', data) // Should be mostly empty (except non-sensitive)
})
```

**Expected Result:**
- Local storage only
- No cloud sync of sensitive data
- No cookies set
- All data isolated to device

---

## Compliance Verification

### Test 17: Permission Audit (3 min)

**Check Manifest Permissions:**
1. Right-click extension
2. Select "Details"
3. Check "Permissions":
   - [ ] storage - For local data
   - [ ] scripting - For content scripts
   - [ ] activeTab - For platform detection
   - [ ] declarativeNetRequest - For blocking external requests

**Expected Result:**
- Only necessary permissions requested
- No overly broad permissions
- All permissions explained

### Test 18: Network Traffic Inspection (5 min)

**Test Steps:**
1. Open DevTools → Network tab
2. Filter for XHR/Fetch
3. Use extension normally
4. Observe all requests

**Verify Requests:**
- [ ] Only localhost:11434 (Ollama) requests
- [ ] No requests to analytics services
- [ ] No requests to data collection services
- [ ] No requests to third-party APIs
- [ ] All requests from content scripts are internal

**Expected Result:**
- Zero external API calls
- Only local Ollama communication
- Complete network isolation

---

## Sign-Off Checklist

### Privacy Safeguards Testing Complete ✓

- [ ] Test 1: Consent disclosure shows and works
- [ ] Test 2-3: Master kill switch disables/enables
- [ ] Test 4-5: Data collection toggle works
- [ ] Test 6-7: Fetch interceptor blocks/allows correctly
- [ ] Test 8: Privacy report generates correctly
- [ ] Test 9: Data deletion works and preserves settings
- [ ] Test 10: Transparency logging works
- [ ] Test 11: Settings persist
- [ ] Test 12: Kill switch affects all platforms
- [ ] Test 13-15: Edge cases handled
- [ ] Test 16: Storage inspection confirms local-only
- [ ] Test 17: Permissions audit passes
- [ ] Test 18: Network isolation verified

### Privacy Acceptance Criteria Met ✓

- [x] **No external data leakage** - All requests intercepted
- [x] **Transparent operation** - All logged to console
- [x] **Local-only data storage** - IndexedDB + chrome.storage.local
- [x] **Clear user consent** - Disclosure modal required
- [x] **Kill switch toggle** - Disables all features instantly

---

## Troubleshooting

### Issue: Privacy Disclosure Doesn't Show

**Solution:**
```javascript
// Check consent status
chrome.storage.local.get('privacyConsent', (data) => {
  if (!data.privacyConsent) {
    // Reset and reload
    chrome.storage.local.remove('privacyConsent');
  }
})
```

### Issue: Kill Switch Doesn't Work

**Solution:**
1. Reload extension
2. Clear local storage
3. Check console for errors
4. Verify message type is 'SET_MASTER_SWITCH'

### Issue: Fetch Interceptor Not Blocking

**Solution:**
1. Verify interceptor initialized in privacyManager.js
2. Check console for interceptor enable message
3. Clear and reload extension

### Issue: Privacy Report Download Fails

**Solution:**
1. Check browser download permissions
2. Verify file is being generated (check responsefunction)
3. Try with different file location

---

## Performance Impact

**Expected impact:**
- Fetch interceptor: <1ms per request
- Privacy checks: <2ms per operation
- UI toggles: Instant
- Data clearing: 1-2 seconds for large DBs
- No noticeable slowdown

**Verify Performance:**
```javascript
// Measure privacy check
const start = performance.now();
privacyManager.isOperational();
console.log(`Privacy check took ${performance.now() - start}ms`);
```
