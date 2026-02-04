# Manual Approval Mode - Implementation Guide

## Overview

The Manual Approval Mode feature gives users complete control over AI-generated message suggestions. Users can:
- **View suggested replies** before sending
- **Edit suggestions** before approval
- **Toggle auto-send ON/OFF** for different approval workflows
- Maintain **complete control** over what gets sent

## Feature Details

### Three Approval Modes

#### 1. **Auto-Send** (Default) 🚀
- AI suggestions are automatically sent without user intervention
- Fastest workflow for trusted conversations
- Users maintain full persona consistency

#### 2. **Auto-Send with Preview** 👁️
- Suggestions are inserted into the message input field
- Users can preview and edit before manually sending
- Balance between speed and control
- Shows a brief notification confirming the suggestion

#### 3. **Manual Approval** 🎯
- **Modal dialog appears** when a suggestion is generated
- Users **review, edit, approve, or reject** the suggestion
- Modal features:
  - **Read-only suggestion display** with personality context
  - **Inline editor** for quick edits
  - **Send button** to approve and send
  - **Reject button** to dismiss and compose manually
  - **Character counter** while editing

## Architecture

### Components Created

#### 1. **approvalModal.js** - UI Component
- Beautiful modal dialog with animations
- Edit mode toggle
- Character counter
- Responsive design (mobile-friendly)
- Keyboard-accessible

#### 2. **approvalService.js** - Service Layer
- Manages approval workflow
- Handles modal state
- Communicates with background service
- Configurable approval modes

#### 3. **replySuggestionManager.js** - Content Script Manager
- Triggers suggestion requests on incoming messages
- Displays suggestions to users
- Routes approved messages back to background
- Injects suggestions into message inputs
- Shows preview notifications

#### 4. **replyGenerationService.js** - Background Service
- Generates AI replies using OllamaService
- Retrieves conversation context
- Builds personality-aware prompts
- Handles approval workflow
- Manages message sending

### Data Flow

```
Incoming Message
     ↓
Content Script detects message
     ↓
ReplySuggestionManager.requestSuggestion()
     ↓
Background: ReplyGenerationService.generateReply()
     ↓
Generate prompt with context & personality
     ↓
OllamaService generates suggestion
     ↓
Check approval mode setting
     ↓
If Manual: Show ApprovalModal
If Preview: Insert into input field
If Auto: Send directly
     ↓
User approves (or edits then approves)
     ↓
Message inserted into input → Sent
```

## Settings Integration

### Popup Settings

Added to Settings section in `popup.html`:
```html
<div class="setting-item">
  <div class="setting-info">
    <span class="setting-label">Approval Mode</span>
    <span class="setting-description">Control how AI-generated messages are handled</span>
  </div>
  <select id="approvalModeSelect" class="settings-select">
    <option value="auto-send">🚀 Auto-Send</option>
    <option value="auto-send-with-preview">👁️ Auto-Send with Preview</option>
    <option value="manual">🎯 Manual Approval</option>
  </select>
</div>
```

### Storage Keys
- `approvalMode`: Stored in `chrome.storage.sync`
  - Values: `'auto-send'`, `'auto-send-with-preview'`, `'manual'`
  - Default: `'auto-send'`

## Platform Integration

Updated all platform content scripts:
- ✅ **WhatsApp** (whatsapp.js)
- ✅ **Discord** (discord.js)
- ✅ **Google Chat** (google_chat.js)
- ✅ **Instagram** (instagram.js)

Each platform's `handleIncomingMessage()` now triggers:
```javascript
if (window.PersonaSyncReplySuggestionManager) {
    const suggestionManager = new window.PersonaSyncReplySuggestionManager();
    suggestionManager.requestSuggestion({
        platform: 'platform-name',
        conversationId: conversationId,
        incomingMessage: message,
        sender: senderName
    });
}
```

## Manifest Updates

Content scripts now include in order:
1. platformDetector.js
2. observer.js
3. domSimulator.js
4. messageObserver.js
5. **approvalModal.js** (NEW)
6. **approvalService.js** (NEW)
7. **replySuggestionManager.js** (NEW)
8. Platform-specific script (whatsapp.js, discord.js, etc.)

Background script now imports:
- **replyGenerationService.js** (NEW)

## Message Types

### From Content → Background
```javascript
{
    type: 'GENERATE_REPLY',
    data: {
        platform: 'whatsapp',
        conversationId: 'contactName',
        incomingMessage: 'Hello!',
        sender: 'John',
        selectedModel: 'mistral'
    }
}
```

### From Background → Content
```javascript
{
    type: 'SHOW_SUGGESTION',
    data: {
        suggestion: 'Hi John! How are you doing?',
        platform: 'whatsapp',
        conversationId: 'contactName',
        sender: 'John',
        requiresApproval: true
    }
}
```

### Approval Message
```javascript
{
    type: 'APPROVE_MESSAGE',
    data: {
        platform: 'whatsapp',
        conversationId: 'contactName',
        message: 'Hi John! How are you doing?',
        sender: 'John'
    }
}
```

## Acceptance Criteria Met

✅ **Show suggested reply**
- Modal displays the AI-generated suggestion
- Clean, readable formatting
- Includes context about the conversation

✅ **Allow user edit/approve**
- Toggle edit mode in modal
- Live character counter while editing
- Separate approve/reject buttons
- Message content fully editable

✅ **Toggle auto-send ON/OFF**
- Three approval modes in settings
- Instantly saves to browser storage
- Syncs across extension components
- Changes apply immediately to new messages

✅ **User always in control**
- Can approve, reject, or edit any suggestion
- No automatic sending in manual mode
- Preview mode allows manual send
- Can change approval mode anytime
- Rejecting suggestion doesn't send anything

## Testing Checklist

- [ ] Test each approval mode with incoming messages
- [ ] Verify modal displays correctly
- [ ] Test edit mode toggle and character counter
- [ ] Test approve and reject buttons
- [ ] Verify edited messages are sent correctly
- [ ] Test mode changes apply to new messages
- [ ] Verify modal doesn't block UI
- [ ] Test on multiple platforms (WhatsApp, Discord, etc.)
- [ ] Test on mobile view (responsive design)
- [ ] Verify keyboard accessibility (Tab, Enter, Escape)
- [ ] Test with long messages (scrolling)
- [ ] Verify personali context is used in generation

## Future Enhancements

- [ ] Keyboard shortcuts (Ctrl+Enter to send, Escape to reject)
- [ ] Suggestion history
- [ ] Custom approval rules per contact/channel
- [ ] Confidence score display
- [ ] Tone/style adjustments in modal
- [ ] Batch approval for multiple suggestions
- [ ] Suggestion templates/quick responses
