# Manual Approval Mode - Testing Guide

## Quick Start

### Setup
1. Ensure Ollama is running with a model (e.g., `mistral` or `phi`)
2. Open extension popup
3. Go to **SETTINGS** section
4. Select desired **Approval Mode**:
   - 🚀 **Auto-Send** (default)
   - 👁️ **Auto-Send with Preview**
   - 🎯 **Manual Approval**

### Testing Each Mode

## Mode 1: Auto-Send (🚀)

**Description**: Suggestions are sent automatically without user intervention.

**Test Steps**:
1. Set Approval Mode to **"Auto-Send"**
2. Open a messaging platform (WhatsApp, Discord, etc.)
3. Have someone send you a message
4. Observe: Message should be generated and sent automatically
5. Check message history to confirm reply was sent

**Expected Behavior**:
- No modal appears
- Message is auto-sent within seconds
- User doesn't see the suggestion

---

## Mode 2: Auto-Send with Preview (👁️)

**Description**: Suggestions are inserted into message input, user can edit before manual send.

**Test Steps**:
1. Set Approval Mode to **"Auto-Send with Preview"**
2. Open a messaging platform
3. Have someone send you a message
4. Observe: 
   - Suggestion appears in message input box
   - Green notification shows at bottom-right: "✓ Suggestion inserted. You can edit before sending."
5. Edit the suggestion (optional)
6. Press Send manually
7. Verify message was sent

**Expected Behavior**:
- Message input populates with suggestion
- Brief notification appears (3 seconds)
- User can edit the text freely
- Notification disappears automatically
- Message sends when user clicks Send

---

## Mode 3: Manual Approval (🎯)

**Description**: Modal dialog requires user to review, edit, approve, or reject each suggestion.

### Test 3.1: Basic Approval

**Steps**:
1. Set Approval Mode to **"Manual Approval"**
2. Open a messaging platform
3. Have someone send you a message (e.g., "How are you?")
4. Observe: **Modal dialog appears** with:
   - Header: "🤖 Suggested Reply"
   - "AI Suggestion" label
   - Suggested message in box
   - "✏️ Edit Reply" button
   - "✗ Reject" and "✓ Send" buttons

5. Click **✓ Send** button
6. Modal closes
7. Verify message appears in conversation and is sent

**Expected Result**:
- Modal appears within 1-2 seconds
- Suggestion is appropriate to context
- Message is sent when approved

### Test 3.2: Edit Suggestion

**Steps**:
1. Modal is open with suggestion
2. Click **"✏️ Edit Reply"** button
3. Observe:
   - Button text changes to "✓ Done Editing"
   - Suggestion box hides
   - Editable textarea appears with suggestion text
   - Character counter appears below (shows character count)

4. Edit the text (e.g., add emoji, change tone)
5. Observe character counter updates in real-time
6. Click **"✓ Done Editing"** button
7. Observe:
   - Edited text is shown in the edit field
   - Button changes back to "✏️ Edit Reply"
   - You can toggle edit mode multiple times

8. Click **✓ Send** with edited text
9. Modal closes
10. Verify **edited message** is sent (not original suggestion)

**Expected Result**:
- Edit mode toggled smoothly
- Character counter working
- Edited message is sent
- Original suggestion is not sent

### Test 3.3: Reject Suggestion

**Steps**:
1. Modal is open with suggestion
2. Click **✗ Reject** button
3. Observe:
   - Modal closes immediately
   - Message input is empty
   - No message is sent

4. Type your own message
5. Send manually
6. Verify your message appears (not the suggested one)

**Expected Result**:
- Modal closes on reject
- No message sent
- User can compose freely

### Test 3.4: Close Modal by Clicking Outside

**Steps**:
1. Modal is open
2. Click on the semi-transparent overlay (dark area outside modal)
3. Observe:
   - Modal closes
   - Triggers reject callback (same as clicking ✗ Reject)
   - No message sent

**Expected Result**:
- Modal dismisses
- Works like reject button

### Test 3.5: Edit Mode Details

**Steps**:
1. Open modal and click "✏️ Edit Reply"
2. Verify textarea:
   - Has proper padding and styling
   - Clear placeholder text
   - Accepts all text input
   - Shows focus border (blue) when clicked
   - Can use multiline text

3. Try keyboard:
   - Tab: Focus moves to buttons
   - Enter: Inserts newline (doesn't submit)
   - Backspace: Deletes characters normally

4. Character counter shows:
   - Current character count
   - Updates as you type
   - Appears below textarea in gray text

**Expected Result**:
- Textarea is fully functional
- Character counter updates instantly
- All keyboard inputs work as expected

---

## Cross-Platform Testing

Test each mode on all platforms:

### WhatsApp Web
- Open web.whatsapp.com
- Receive message in conversation
- Verify suggestion appears correctly
- Test approval workflow

### Discord
- Open discord.com
- Receive message in DM or channel
- Verify context includes channel name
- Test different conversation tones

### Google Chat
- Open chat.google.com
- Receive message in space or DM
- Verify professional tone
- Test with structured context

### Instagram
- Open instagram.com
- Receive DM
- Verify casual/social tone
- Test with abbreviated suggestions

---

## Edge Cases & Stress Tests

### Test 1: Rapid Incoming Messages
**Steps**:
1. Set mode to Manual Approval
2. Have multiple messages sent quickly
3. Verify each generates its own modal
4. Approve first, then second, etc.

**Expected**: Each message gets its own suggestion and modal

### Test 2: Very Long Messages
**Steps**:
1. Receive very long incoming message (200+ words)
2. Open modal
3. Click Edit
4. Verify textarea scrolls
5. Type long response (500+ characters)
6. Verify character counter handles it

**Expected**: No overflow, scrollable textarea, counter works

### Test 3: Special Characters
**Steps**:
1. Receive message with emojis, special chars (😀, @, #, etc.)
2. Verify suggestion is generated correctly
3. Edit suggestion to add more special chars
4. Send and verify all characters preserved

**Expected**: Special characters handled correctly

### Test 4: Mode Switching
**Steps**:
1. Set to Manual Approval
2. Receive message and approve
3. Change to Auto-Send
4. Receive another message
5. Verify no modal appears, message sent automatically
6. Change to Preview mode
7. Receive message
8. Verify suggestion inserted in input

**Expected**: Mode changes apply immediately to new messages

### Test 5: No Model Selected
**Steps**:
1. Don't select a model in settings
2. Receive incoming message
3. Monitor browser console for errors
4. Verify graceful error handling

**Expected**: Should either use default model or show error message

### Test 6: Ollama Disconnected
**Steps**:
1. Stop Ollama service
2. Receive incoming message
3. Verify error handling
4. Restart Ollama
5. Receive message again
6. Verify works after reconnection

**Expected**: Handles disconnection gracefully

---

## UI/UX Tests

### Modal Appearance
- [ ] Modal is centered on screen
- [ ] Modal has shadow/depth effect
- [ ] Smooth slide-up animation when appearing
- [ ] Proper spacing and padding
- [ ] Colors match extension theme
- [ ] Text is readable (good contrast)
- [ ] Buttons are properly sized (touch-friendly)

### Responsiveness
- [ ] Works on narrow screens (mobile view)
- [ ] Modal doesn't exceed 450px width
- [ ] Text wraps properly
- [ ] Buttons stack if needed
- [ ] Scrolling works for long content

### Accessibility
- [ ] Tab navigation works
- [ ] Button focus states visible
- [ ] Color not only differentiator
- [ ] Text has good contrast ratio
- [ ] Font size is readable

---

## Console Testing

### Check for Errors
1. Open Chrome DevTools (F12)
2. Go to Console tab
3. Trigger actions:
   - Receive message
   - Open/close modal
   - Edit suggestion
   - Change approval mode
4. Verify **no red errors** appear
5. Look for PersonaSync AI log messages

### Expected Log Messages
```
PersonaSync AI: Requesting reply suggestion...
PersonaSync AI: Message detected
PersonaSync AI: Generating reply...
PersonaSync AI: Modal showing suggestion
PersonaSync AI: Message sent successfully
```

---

## Performance Tests

### Test 1: Modal Response Time
**Measure**: Time from message detection to modal appearance
- Expected: < 2 seconds (including AI generation)
- Record times for different message lengths

### Test 2: Memory Usage
**Steps**:
1. Open DevTools → Memory tab
2. Take heap snapshot
3. Open/close modal 50 times
4. Take another snapshot
5. Compare memory usage

**Expected**: No significant memory leak

### Test 3: Auto-Send Speed
**Measure**: Time from message detection to send
- Expected: < 3 seconds total
- Includes generation + insertion + sending

---

## Regression Testing

Ensure existing features still work:

- [ ] Message detection still works
- [ ] Personality analysis still works
- [ ] Auto-sync (if enabled) still works
- [ ] Chat history is saved
- [ ] Context retrieval works
- [ ] Other popup settings work
- [ ] Platform detection works

---

## Sign-Off Checklist

- [ ] All 3 modes tested thoroughly
- [ ] Cross-platform testing complete
- [ ] No console errors
- [ ] Modal UI looks good
- [ ] Edit mode works smoothly
- [ ] Character counter accurate
- [ ] Approve/reject/edit all tested
- [ ] Performance acceptable
- [ ] Accessibility basic checks pass
- [ ] No regression in other features

---

## Known Limitations (Document Them)

- [ ] No keyboard shortcuts yet (planned for v2)
- [ ] No suggestion history (planned for v2)
- [ ] No tone adjustment in modal (planned for v2)
- [ ] Preview notification only shows for 3 seconds

---

## Bug Reporting Template

If issues found:
```
**Bug**: [Brief description]
**Mode**: [auto-send / preview / manual]
**Platform**: [WhatsApp / Discord / etc.]
**Steps to reproduce**:
1. ...
2. ...
3. ...
**Expected**: [What should happen]
**Actual**: [What actually happened]
**Screenshots/Video**: [If applicable]
```
