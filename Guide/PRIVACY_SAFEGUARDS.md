# Privacy Safeguards - Implementation Guide

## Overview

PersonaSync AI implements comprehensive privacy safeguards to ensure all user data remains local-only. This document outlines the privacy architecture, user consent mechanisms, and kill switch functionality.

## Core Privacy Principles

✅ **Local-Only Processing**
- All message analysis happens on your device
- No cloud sync or external transmission
- IndexedDB for local persistent storage
- Browser storage API for settings

✅ **Zero External Data Leakage**
- Fetch interceptors block non-localhost requests
- Only Ollama (localhost:11434) used for AI
- No third-party analytics or trackers
- No personal data collected

✅ **User in Complete Control**
- Master kill switch disables all features instantly
- Data collection can be toggled independently
- Clear user consent required on first use
- Privacy report available anytime

## Components

### 1. Privacy Manager (`privacyManager.js`)

**Responsibilities:**
- Enforces privacy settings
- Prevents external data transmission
- Manages kill switch state
- Tracks user consent

**Key Methods:**

```javascript
// Check if extension is operational
await privacyManager.isOperational()
// Returns: true/false based on consent & kill switch

// Check if data collection allowed
privacyManager.canCollectData()
// Returns: true/false

// Toggle master kill switch
await privacyManager.toggleMasterSwitch(enabled)

// Toggle data collection
await privacyManager.toggleDataCollection(enabled)

// Get privacy report
privacyManager.getPrivacyReport()

// Clear all data
await privacyManager.clearAllData()

// Get audit log
await privacyManager.getAuditLog()
```

**Fetch Interceptor:**
```javascript
// Blocks all fetch requests except:
// - localhost:* (Ollama)
// - 127.0.0.1:* (Ollama)
// - chrome-extension://* (Extension)
```

### 2. Privacy Disclosure (`privacyDisclosure.js`)

**Modal Dialog Shows:**
- Clear explanation of data handling
- What data is stored (locally only)
- What data is never collected
- Storage location (IndexedDB + Extension Storage)
- User controls (Master Switch, Data Collection toggle)
- Explicit consent checkbox

**User Must:**
1. Read privacy disclosure
2. Check consent box
3. Click "Accept & Continue" to use extension

**User Can:**
- Enable/disable Master Kill Switch
- Toggle data collection independently
- Decline (extension won't initialize)

### 3. Privacy UI Controls (popup.html/js)

**Settings Section: "PRIVACY & SECURITY"**

```html
<!-- Master Kill Switch -->
<div class="setting-item">
  <div class="setting-info">
    <span class="setting-label">Master Kill Switch</span>
    <span class="setting-description">Disable all extension features instantly</span>
  </div>
  <label class="toggle-switch">
    <input type="checkbox" id="toggleMasterSwitch" checked>
    <span class="toggle-slider"></span>
  </label>
</div>

<!-- Data Collection Toggle -->
<div class="setting-item">
  <div class="setting-info">
    <span class="setting-label">Data Collection</span>
    <span class="setting-description">Allow local message analysis</span>
  </div>
  <label class="toggle-switch">
    <input type="checkbox" id="toggleDataCollection" checked>
    <span class="toggle-slider"></span>
  </label>
</div>

<!-- Privacy Report Button -->
<button id="privacyReportBtn">📋 Privacy Report</button>
```

## Data Storage Architecture

### IndexedDB (Chat History)
```
Database: PersonaSyncHistory
Store: messages
├── Indexes:
│   ├── platform (for filtering by platform)
│   ├── conversation_id (for specific conversations)
│   ├── timestamp (for sorting)
│   └── platform_conversation (compound index)
```

**Stored Data:**
- Chat messages (local analysis only)
- Sender name
- Platform identifier
- Timestamp
- Personality features calculated from messages

**NOT Stored:**
- Personally identifiable information (PII)
- Contact phone numbers/emails
- Location data
- Browser history
- Passwords or credentials

### chrome.storage.local (Settings)
```
Keys:
├── uiPrefs (UI settings)
├── privacyConsent (consent status)
├── privacyEnabled (kill switch state)
├── dataCollectionEnabled (data collection toggle)
├── approvalMode (manual/auto settings)
├── platforms (active platforms)
└── messageCounters (for analytics trigger)
```

**Access Level:** Extension-only, not synced to cloud

### chrome.storage.sync (Cloud Sync) - NOT USED
- Extension deliberately does NOT use chrome.storage.sync
- All sensitive data stays in chrome.storage.local only
- User settings isolated to their device

## Privacy Consent Flow

### First Launch
1. Extension starts
2. Privacy manager checks consent status
3. If not consented:
   - Privacy disclosure modal shows
   - User reads disclosure
   - User must:
     - Check consent box
     - Click "Accept & Continue"
   - Consent is stored locally

### During Operation
1. Any message detected
2. Privacy check: `isOperational()` called
   - Verifies `privacyEnabled === true`
   - Verifies `consentGiven === true`
3. Privacy check: `canCollectData()` called
   - Verifies `dataCollectionEnabled === true`
4. If both pass → Process message
5. If either fails → Skip processing, log reason

### Kill Switch Behavior

**When Disabled:**
```
Master Switch OFF
└─ Extension stops:
   ├─ Message detection
   ├─ Reply generation
   ├─ Data collection
   └─ AI processing
```

**Content scripts notified via:**
```javascript
chrome.runtime.sendMessage({
  type: 'PRIVACY_KILL_SWITCH',
  data: { enabled: false }
})
```

Content scripts then:
- Stop listening for messages
- Don't request suggestions
- Remain inert but don't unload

**When Re-enabled:**
- Extension resumes full operation
- Content scripts resume listening

## Message Handlers

### Background → Popup Communication

```javascript
// Set Master Switch
{
  type: 'SET_MASTER_SWITCH',
  data: { enabled: boolean }
}

// Set Data Collection
{
  type: 'SET_DATA_COLLECTION',
  data: { enabled: boolean }
}

// Get Privacy Report
{
  type: 'GET_PRIVACY_REPORT'
}
// Response includes all privacy metrics

// Clear All Data
{
  type: 'CLEAR_ALL_DATA'
}
// Clears IndexedDB + local storage (except privacy settings)

// Get Privacy Status
{
  type: 'GET_PRIVACY_STATUS'
}
// Response: { isEnabled, consentGiven, dataCollectionEnabled }
```

## Privacy Report

**Generated On Demand** - Click "Privacy Report" button

```
Privacy Report
==============

Extension Enabled: true
User Consent: true
Data Collection: true

Storage Location: Local Only (Browser IndexedDB + Extension Storage)
External Data Leakage: None

Data Types Stored:
  • Chat messages (local analysis only)
  • Personality analysis (local calculation)
  • User settings (local storage)
  • Conversation history (local cache)

Data Never Collected:
  • Personal identifiable information (PII)
  • Location data
  • IP addresses (except Ollama localhost)
  • Browser history
  • Third-party analytics

Local Servers: Ollama (http://localhost:11434)
External Servers: None

Generated: 2026-02-04T...
```

**Report is downloaded as:** `PersonaSync-Privacy-Report-{timestamp}.txt`

## Data Deletion

### Clear All Data
User can click "Clear Data" button which:
1. Deletes entire IndexedDB database
2. Removes all local storage entries (except privacy settings)
3. Preserves: privacy consent, kill switch state, data collection setting
4. User can then reconfigure or delete extension completely

**Privacy settings retained:**
- `privacyConsent`
- `privacyEnabled`
- `dataCollectionEnabled`

## No External Data Transmission

### Fetch Interceptor Architecture
```javascript
const originalFetch = window.fetch;
window.fetch = async function (...args) {
  const url = args[0] instanceof Request ? args[0].url : args[0];
  
  // Allow only:
  if (url.includes('localhost') ||      // Ollama
      url.includes('127.0.0.1') ||      // Ollama
      url.includes('chrome-extension')) // Extension
  {
    return originalFetch.apply(this, args);
  }
  
  // Block everything else
  console.warn(`PersonaSync AI Privacy: Blocked external request to ${url}`);
  return new Response(
    JSON.stringify({ error: 'External requests blocked' }),
    { status: 403 }
  );
};
```

### External API Usage - NONE
- No Google Analytics
- No Segment/Mixpanel
- No Error tracking (Sentry, etc.)
- No Cloud backends
- No Data brokers

### Local API Usage - ONLY
- Ollama API (http://localhost:11434)
  - `POST /api/generate` - Generate replies
  - `GET /api/tags` - Check connection
  - Runs on user's machine

## Compliance

### Browser Requirements Met
- ✅ Chrome Web Store privacy policies
- ✅ GDPR-compliant (no external data)
- ✅ No persistent identifiers
- ✅ Local storage only
- ✅ User consent required
- ✅ Clear data deletion

### Extension Permissions Used
- ✅ `storage` - Local storage only
- ✅ `scripting` - Content script injection
- ✅ `activeTab` - Platform detection
- ✅ `declarativeNetRequest` - Request filtering

### Permissions NOT Used
- ❌ `webRequest` - Not needed (using interceptors)
- ❌ `tabs` - Only for targeted messaging
- ❌ Cloud sync
- ❌ Analytics

## Testing Privacy

### Test Kill Switch
1. Open popup
2. Toggle "Master Kill Switch" OFF
3. Send message on platform
4. Verify: No suggestion generated
5. Toggle ON
6. Send message
7. Verify: Suggestion works again

### Test Data Collection
1. Toggle "Data Collection" OFF
2. Send message on platform
3. Verify: No message stored
4. Check browser IndexedDB (empty)
5. Toggle ON
6. Send message
7. Verify: Message stored

### Test Consent
1. Clear extension storage: `chrome://extensions/`
2. Reload extension
3. Verify: Privacy disclosure shows
4. Decline
5. Verify: Extension doesn't initialize
6. Reload and accept
7. Verify: Extension works

### Test Privacy Report
1. Click "Privacy Report" button
2. Verify: File downloads
3. Check content: All details present
4. Verify: No sensitive data in report

### Test Data Deletion
1. Generate some messages (populate DB)
2. Click "Clear Data"
3. Confirm deletion
4. Check IndexedDB: Empty
5. Verify extension still works (fresh start)

## Transparency Log

All privacy operations logged to console:

```
PersonaSync AI: Privacy interceptors enabled - blocking external requests
PersonaSync AI: User consent granted
PersonaSync AI: KILL SWITCH ACTIVATED - All data collection stopped
PersonaSync AI: Extension re-enabled
PersonaSync AI: Data collection disabled
PersonaSync AI: Data collection enabled
PersonaSync AI: IndexedDB cleared
```

## User Communication

### On First Launch
- Privacy disclosure modal forces consent
- Cannot proceed without accepting

### In Settings
- Clear "Master Kill Switch" control
- Data Collection toggle with description
- Privacy Report button for audit
- Clear Data button with confirmation

### In Console (Dev Mode)
- Full privacy status log
- All operations logged
- Transparency for developers

## Future Enhancements

- [ ] Scheduled data purging (auto-delete old messages)
- [ ] Encryption of local storage
- [ ] Data export feature (user copies)
- [ ] Privacy-focused error reporting
- [ ] Audit log of all privacy actions
- [ ] Per-conversation privacy controls
- [ ] Anonymized personality analysis option
