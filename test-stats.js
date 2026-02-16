/**
 * Stats Testing Script
 * 
 * Run this in the popup console (F12 on popup) to verify stats are working correctly
 */

(async function testStats() {
    console.log('=== PersonaSync AI Stats Test ===\n');

    // Test 1: Check if GET_ALL_PROFILES works
    console.log('1. Testing GET_ALL_PROFILES...');
    chrome.runtime.sendMessage({ type: 'GET_ALL_PROFILES' }, (res) => {
        if (res?.success) {
            console.log('✅ GET_ALL_PROFILES working');
            console.log('   Profiles found:', res.profiles?.length || 0);

            const totalMessages = res.profiles?.reduce((sum, p) => sum + (p.message_count || 0), 0) || 0;
            console.log('   Total messages:', totalMessages);
        } else {
            console.error('❌ GET_ALL_PROFILES failed:', res?.error);
        }
    });

    // Test 2: Check if GET_PRODUCTIVITY_STATS works
    console.log('\n2. Testing GET_PRODUCTIVITY_STATS...');
    chrome.runtime.sendMessage({ type: 'GET_PRODUCTIVITY_STATS' }, (res) => {
        if (res?.success) {
            console.log('✅ GET_PRODUCTIVITY_STATS working');
            console.log('   History entries:', res.data?.history?.length || 0);

            const totalHandled = res.data?.history?.reduce((sum, day) => sum + (day.handled || 0), 0) || 0;
            console.log('   Total handled:', totalHandled);
        } else {
            console.error('❌ GET_PRODUCTIVITY_STATS failed:', res?.error);
        }
    });

    // Test 3: Check PersonaSyncStats storage
    console.log('\n3. Testing PersonaSyncStats storage...');
    chrome.storage.local.get(['PersonaSyncStats'], (res) => {
        const stats = res.PersonaSyncStats || { history: [] };
        console.log('✅ PersonaSyncStats found');
        console.log('   History entries:', stats.history.length);

        if (stats.history.length > 0) {
            console.log('   Recent entries:');
            stats.history.slice(-3).forEach(day => {
                console.log(`     ${day.date}: ${day.handled} handled, ${day.savedMinutes.toFixed(2)}m saved`);
            });
        } else {
            console.log('   ⚠️ No history entries yet');
        }
    });

    // Test 4: Check if Dashboard is initialized
    console.log('\n4. Testing Dashboard initialization...');
    if (window.PersonaSyncDashboard) {
        console.log('✅ Dashboard object found');

        // Check if stats elements exist
        const statsMessages = document.getElementById('statsMessages');
        const statsReplies = document.getElementById('statsReplies');
        const statsAccuracy = document.getElementById('statsAccuracy');

        console.log('   Stats elements:');
        console.log('     Learned:', statsMessages?.textContent || 'Not found');
        console.log('     Generated:', statsReplies?.textContent || 'Not found');
        console.log('     Accuracy:', statsAccuracy?.textContent || 'Not found');
    } else {
        console.error('❌ Dashboard object not found');
    }

    // Test 5: Trigger manual stats update
    console.log('\n5. Triggering manual stats update...');
    if (window.PersonaSyncDashboard && window.PersonaSyncDashboard.updateStats) {
        window.PersonaSyncDashboard.updateStats();
        console.log('✅ updateStats() called');
        console.log('   Check stats in 2 seconds...');

        setTimeout(() => {
            const statsMessages = document.getElementById('statsMessages');
            const statsReplies = document.getElementById('statsReplies');
            const statsAccuracy = document.getElementById('statsAccuracy');

            console.log('\n   Updated values:');
            console.log('     Learned:', statsMessages?.textContent);
            console.log('     Generated:', statsReplies?.textContent);
            console.log('     Accuracy:', statsAccuracy?.textContent);
        }, 2000);
    } else {
        console.error('❌ updateStats() not available');
    }

    // Test 6: Check auto-refresh interval
    console.log('\n6. Checking auto-refresh interval...');
    setTimeout(() => {
        if (window.PersonaSyncDashboard && window.PersonaSyncDashboard._statsInterval) {
            console.log('✅ Auto-refresh interval is running');
        } else {
            console.warn('⚠️ Auto-refresh interval not detected');
        }
    }, 1000);

    console.log('\n=== Test Complete ===');
    console.log('Check the results above. All tests should show ✅');
    console.log('\nTo test real-time updates:');
    console.log('1. Keep this popup open');
    console.log('2. Generate an AI reply on a platform');
    console.log('3. Wait 5 seconds');
    console.log('4. Stats should update automatically');

})();
