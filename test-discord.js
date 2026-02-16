/**
 * Discord Extension Test Script
 * 
 * Run this in the Discord page console (F12 → Console tab) to verify the extension is working
 */

(function () {
    console.log('=== PersonaSync AI Discord Extension Test ===\n');

    // Test 1: Check if core dependencies are loaded
    console.log('1. Checking Core Dependencies:');
    const deps = {
        'PlatformAdapter': !!window.PersonaSyncPlatformAdapter,
        'DiscordAdapter': !!window.PersonaSyncDiscordAdapter,
        'MessageObserver': !!window.PersonaSyncMessageObserver,
        'DOMSimulator': !!window.PersonaSyncDOMSimulator,
        'AttachmentUI': !!window.PersonaSyncAttachmentUI,
        'SuggestionManager': !!window.PersonaSyncSuggestionManager
    };

    console.table(deps);

    const allLoaded = Object.values(deps).every(v => v === true);
    if (allLoaded) {
        console.log('✅ All dependencies loaded successfully!\n');
    } else {
        console.error('❌ Some dependencies are missing. Extension may not work properly.\n');
        return;
    }

    // Test 2: Check Discord DOM elements
    console.log('2. Checking Discord DOM Elements:');
    const elements = {
        'App Mount': !!document.querySelector('#app-mount'),
        'Slate Editors': document.querySelectorAll('[data-slate-editor="true"]').length,
        'Textboxes': document.querySelectorAll('[role="textbox"]').length,
        'Messages': document.querySelectorAll('[data-message-id]').length,
        'Message Input': document.querySelectorAll('[class*="slateTextArea"]').length
    };

    console.table(elements);

    if (elements['App Mount']) {
        console.log('✅ Discord DOM is ready!\n');
    } else {
        console.warn('⚠️ Discord app mount not found. Page may not be fully loaded.\n');
    }

    // Test 3: Try to create adapter instance
    console.log('3. Testing Discord Adapter:');
    try {
        const adapter = new window.PersonaSyncDiscordAdapter();
        console.log('✅ Discord adapter created successfully');
        console.log('   Platform ID:', adapter.platformId);
        console.log('   Platform Name:', adapter.metadata.name);
        console.log('   Initialized:', adapter._initialized);

        // Test 4: Try to find input
        console.log('\n4. Testing Input Detection:');
        const input = adapter.getComposeBox();
        if (input) {
            console.log('✅ Input element found!');
            console.log('   Tag:', input.tagName);
            console.log('   Content Editable:', input.isContentEditable);
            console.log('   Aria Label:', input.getAttribute('aria-label'));
        } else {
            console.warn('⚠️ Input element not found. Make sure you are in a chat where you can type.');
        }

        // Test 5: Try to get active contact
        console.log('\n5. Testing Contact Detection:');
        const contact = adapter.getActiveContact();
        if (contact) {
            console.log('✅ Active contact detected:', contact);
        } else {
            console.warn('⚠️ No active contact detected. Open a DM or channel.');
        }

        // Test 6: Check self identity
        console.log('\n6. Testing Self Identity:');
        const selfIdentity = adapter.getSelfIdentity();
        if (selfIdentity) {
            console.log('✅ Self identity detected:', selfIdentity);
        } else {
            console.warn('⚠️ Could not detect self identity.');
        }

    } catch (error) {
        console.error('❌ Error creating adapter:', error);
        return;
    }

    // Test 7: Check Chrome extension API
    console.log('\n7. Testing Chrome Extension API:');
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        console.log('✅ Chrome extension API available');
        console.log('   Extension ID:', chrome.runtime.id);

        // Try to send a test message to background
        chrome.runtime.sendMessage({ type: 'PING' }, (response) => {
            if (chrome.runtime.lastError) {
                console.warn('⚠️ Background script not responding:', chrome.runtime.lastError.message);
            } else {
                console.log('✅ Background script is responsive');
            }
        });
    } else {
        console.error('❌ Chrome extension API not available');
    }

    // Summary
    console.log('\n=== Test Summary ===');
    console.log('If all tests passed (✅), the extension should be working!');
    console.log('If you see warnings (⚠️), check the specific test details above.');
    console.log('If you see errors (❌), refer to DISCORD_DEBUG_GUIDE.md for troubleshooting.');
    console.log('\nTo test message sending:');
    console.log('1. Receive a message in this chat');
    console.log('2. Wait for AI suggestion');
    console.log('3. Approve and send');
    console.log('4. Watch console for "Message sent successfully"');

})();
