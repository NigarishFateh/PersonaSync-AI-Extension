/**
 * Selector Validator Utility
 * Automated verification of critical selectors on extension load
 */

(function () {
    'use strict';

    class SelectorValidator {
        constructor() {
            this.validationResults = new Map();
            this.criticalSelectors = new Map();
            this.platformDetectionAttempts = 0;
            this.maxRetries = 3;
            this.retryDelay = 1000;
            this.isInitialized = false;
        }

        /**
         * Initialize the validator and run automated checks
         */
        async initialize() {
            if (this.isInitialized) return;

            console.log('🔍 PersonaSync AI: Starting Selector Validator...');

            try {
                // Wait for DOM to be ready
                await this.waitForDOMReady();

                // Detect current platform
                const platform = this.detectPlatform();
                if (!platform) {
                    console.warn('⚠️ PersonaSync AI: Unable to detect platform');
                    return;
                }

                console.log(`🎯 PersonaSync AI: Platform detected: ${platform}`);

                // Validate platform-specific selectors
                await this.validatePlatformSelectors(platform);

                // Run generic selector validation
                await this.validateGenericSelectors();

                // Report results
                this.reportValidationResults(platform);

                this.isInitialized = true;
                console.log('✅ PersonaSync AI: Selector Validator initialization complete');

            } catch (error) {
                console.error('❌ PersonaSync AI: Selector Validator initialization failed:', error);
            }
        }

        /**
         * Wait for DOM to be ready with timeout
         */
        waitForDOMReady() {
            return new Promise((resolve) => {
                if (typeof document === 'undefined') {
                    resolve();
                    return;
                }
                if (document.readyState === 'loading') {
                    const timeout = setTimeout(() => {
                        resolve();
                    }, 5000); // 5 second timeout

                    document.addEventListener('DOMContentLoaded', () => {
                        clearTimeout(timeout);
                        resolve();
                    }, { once: true });
                } else {
                    resolve();
                }
            });
        }

        /**
         * Detect current platform based on hostname
         */
        detectPlatform() {
            const hostname = (typeof location !== 'undefined' ? location.hostname : '').toLowerCase();

            if (hostname.includes('web.whatsapp.com')) return 'whatsapp';
            if (hostname.includes('discord.com')) return 'discord';
            if (hostname.includes('chat.google.com')) return 'google_chat';
            if (hostname.includes('instagram.com')) return 'instagram';
            if (hostname.includes('mail.google.com')) return 'gmail';

            return null;
        }

        /**
         * Validate platform-specific critical selectors
         */
        async validatePlatformSelectors(platform) {
            const platformConfigs = this.getPlatformSelectorConfigs(platform);

            for (const [selectorName, config] of Object.entries(platformConfigs)) {
                await this.validateSelector(platform, selectorName, config);
            }
        }

        /**
         * Get platform-specific selector configurations
         */
        getPlatformSelectorConfigs(platform) {
            const configs = {
                whatsapp: {
                    messageItem: '[data-testid="msg-container"]',
                    input: '[data-testid="conversation-compose-box-input"]',
                    sendButton: '[data-testid="compose-btn-send"]',
                    chatContainer: '[data-testid="conversation-panel-messages"]'
                },
                discord: {
                    // Updated 2026: Robust selectors matching Adapter & AttachmentUI
                    messageItem: '[data-list-item-id^="chat-messages-"], [data-message-id], [class*="messageListItem_"], li[class*="message_"], [class*="messageContent_"]',
                    input: 'div[role="textbox"][contenteditable="true"], [data-slate-editor="true"], [class*="slateTextArea_"] [contenteditable="true"], [contenteditable="true"], [class*="textArea_"] textarea, [class*="chatInput_"] textarea, div[contenteditable="true"][data-testid="chat-input"], div[contenteditable="true"][aria-label*="Message"], textarea[placeholder*="Message"], form[class*="chat_"] textarea, div[class*="channelTextArea_"] textarea, div[class*="form_"] [contenteditable="true"]',
                    sendButton: 'button[aria-label="Send Message"], [role="button"][aria-label="Send Message"], [class*="sendButton_"], [aria-label="Send"]',
                    chatContainer: '[data-list-id="chat-messages"], main, [class*="chatContent_"], [class^="chatContent_"], [class*="messagesWrapper_"]'
                },
                google_chat: {
                    messageItem: '[role="listitem"]',
                    input: 'div[role="textbox"][contenteditable="true"]',
                    sendButton: '[aria-label="Send message"]',
                    chatContainer: '[role="main"]'
                },
                instagram: {
                    messageItem: '[role="row"]',
                    input: '[placeholder="Message..."]',
                    sendButton: 'div[role="button"]',
                    chatContainer: 'section[role="main"]'
                }
            };

            return configs[platform] || {};
        }

        /**
         * Validate a single selector with retry logic
         */
        async validateSelector(platform, selectorName, config) {
            const selector = config.selector;
            const isCritical = config.critical || false;
            const timeout = config.timeout || 3000;

            let result = {
                platform,
                selectorName,
                selector,
                isCritical,
                found: false,
                count: 0,
                error: null,
                retries: 0
            };

            for (let attempt = 0; attempt < this.maxRetries; attempt++) {
                try {
                    result.retries = attempt + 1;

                    // Wait before retry
                    if (attempt > 0) {
                        await this.delay(this.retryDelay * attempt);
                    }

                    // Check if elements exist
                    const elements = typeof document !== 'undefined' ? document.querySelectorAll(selector) : [];
                    result.count = elements.length;
                    result.found = result.count > 0;

                    if (result.found) {
                        console.log(`✅ PersonaSync AI: [${platform}] ${selectorName} selector found: ${result.count} elements`);
                        break;
                    } else {
                        console.warn(`⚠️ PersonaSync AI: [${platform}] ${selectorName} selector not found (attempt ${attempt + 1}/${this.maxRetries})`);
                    }

                } catch (error) {
                    result.error = error.message;
                    console.error(`❌ PersonaSync AI: [${platform}] ${selectorName} selector error:`, error);
                }
            }

            this.validationResults.set(`${platform}_${selectorName}`, result);

            // Log critical failures immediately
            if (isCritical && !result.found) {
                this.logCriticalFailure(platform, selectorName, selector, result);
            }
        }

        /**
         * Validate generic selectors that should work across platforms
         */
        async validateGenericSelectors() {
            const genericSelectors = [
                {
                    name: 'contenteditable',
                    selector: '[contenteditable="true"]',
                    critical: true,
                    timeout: 2000
                },
                {
                    name: 'textarea_elements',
                    selector: 'textarea',
                    critical: false,
                    timeout: 2000
                },
                {
                    name: 'role_main',
                    selector: '[role="main"]',
                    critical: false,
                    timeout: 2000
                },
                {
                    name: 'chat_containers',
                    selector: '[class*="chat"], [class*="message"], [class*="conversation"]',
                    critical: false,
                    timeout: 2000
                }
            ];

            for (const config of genericSelectors) {
                await this.validateSelector('generic', config.name, config);
            }
        }

        /**
         * Log critical selector failures with detailed information
         */
        logCriticalFailure(platform, selectorName, selector, result) {
            const errorDetails = {
                timestamp: new Date().toISOString(),
                platform,
                selectorName,
                selector,
                url: typeof location !== 'undefined' ? location.href : 'unknown',
                userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
                documentReady: typeof document !== 'undefined' ? document.readyState : 'n/a',
                retries: result.retries,
                error: result.error
            };

            console.group(`🚨 PersonaSync AI: CRITICAL SELECTOR FAILURE`);
            console.error('Platform:', platform);
            console.error('Selector Name:', selectorName);
            console.error('Selector:', selector);
            console.error('URL:', typeof location !== 'undefined' ? location.href : 'unknown');
            console.error('Retries:', result.retries);
            console.error('Error:', result.error);
            console.error('Details:', errorDetails);
            console.groupEnd();

            // Store error for debugging
            this.storeValidationError(errorDetails);

            // Show user notification if available
            this.showUserNotification(platform, selectorName);
        }

        /**
         * Store validation error for debugging
         */
        storeValidationError(errorDetails) {
            if (typeof localStorage === 'undefined') return;
            try {
                const errors = JSON.parse(localStorage.getItem('personasync_selector_errors') || '[]');
                errors.push(errorDetails);

                // Keep only last 50 errors
                if (errors.length > 50) {
                    errors.splice(0, errors.length - 50);
                }

                localStorage.setItem('personasync_selector_errors', JSON.stringify(errors));
            } catch (e) {
                console.warn('Failed to store validation error:', e);
            }
        }

        /**
         * Show user notification for critical failures
         */
        showUserNotification(platform, selectorName) {
            if (typeof chrome !== 'undefined' && chrome.notifications) {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: chrome.runtime.getURL('/logo.png'),
                    title: 'PersonaSync AI - Selector Issue',
                    message: `Critical selector not found on ${platform}. ${selectorName} may not work properly.`,
                    priority: 'high'
                });
            }
        }

        /**
         * Report validation results summary
         */
        reportValidationResults(platform) {
            console.group('📊 PersonaSync AI: Selector Validation Report');
            console.log('Platform:', platform);
            console.log('Timestamp:', new Date().toISOString());
            console.log('URL:', typeof location !== 'undefined' ? location.href : 'unknown');

            let criticalFailures = 0;
            let totalValidations = 0;
            let successfulValidations = 0;

            for (const [key, result] of this.validationResults.entries()) {
                if (key.startsWith(platform)) {
                    totalValidations++;
                    if (result.isCritical && !result.found) {
                        criticalFailures++;
                    } else if (result.found) {
                        successfulValidations++;
                    }

                    console.log(`${result.selectorName}: ${result.found ? '✅' : '❌'} (${result.count} elements)`);
                }
            }

            console.log('Total Validations:', totalValidations);
            console.log('Successful:', successfulValidations);
            console.log('Critical Failures:', criticalFailures);
            console.log('Success Rate:', totalValidations > 0 ? `${((successfulValidations / totalValidations) * 100).toFixed(1)}%` : 'N/A');

            if (criticalFailures > 0) {
                console.error(`🚨 ${criticalFailures} critical selector failures detected! Extension may not function properly.`);
            } else {
                console.log('✅ All critical selectors validated successfully');
            }

            console.groupEnd();

            // Store summary for debugging
            this.storeValidationSummary(platform, {
                totalValidations,
                successfulValidations,
                criticalFailures,
                successRate: totalValidations > 0 ? ((successfulValidations / totalValidations) * 100) : 0
            });
        }

        /**
         * Store validation summary
         */
        storeValidationSummary(platform, summary) {
            if (typeof localStorage === 'undefined') return;
            try {
                const summaries = JSON.parse(localStorage.getItem('personasync_validation_summaries') || '{}');
                summaries[platform] = {
                    ...summary,
                    timestamp: new Date().toISOString(),
                    url: typeof location !== 'undefined' ? location.href : 'unknown'
                };

                // Keep only last 10 summaries per platform
                const platformKeys = Object.keys(summaries).filter(k => k.startsWith(platform));
                if (platformKeys.length > 10) {
                    platformKeys.slice(0, -10).forEach(k => delete summaries[k]);
                }

                localStorage.setItem('personasync_validation_summaries', JSON.stringify(summaries));
            } catch (e) {
                console.warn('Failed to store validation summary:', e);
            }
        }

        /**
         * Get validation results for debugging
         */
        getValidationResults() {
            return Object.fromEntries(this.validationResults);
        }

        /**
         * Get stored validation errors
         */
        getStoredErrors() {
            if (typeof localStorage === 'undefined') return [];
            try {
                return JSON.parse(localStorage.getItem('personasync_selector_errors') || '[]');
            } catch (e) {
                return [];
            }
        }

        /**
         * Get stored validation summaries
         */
        getStoredSummaries() {
            if (typeof localStorage === 'undefined') return {};
            try {
                return JSON.parse(localStorage.getItem('personasync_validation_summaries') || '{}');
            } catch (e) {
                return {};
            }
        }

        /**
         * Clear stored validation data
         */
        clearStoredData() {
            if (typeof localStorage === 'undefined') return;
            try {
                localStorage.removeItem('personasync_selector_errors');
                localStorage.removeItem('personasync_validation_summaries');
                console.log('🗑️ PersonaSync AI: Validation data cleared');
            } catch (e) {
                console.warn('Failed to clear validation data:', e);
            }
        }

        /**
         * Re-run validation manually
         */
        async revalidate() {
            console.log('🔄 PersonaSync AI: Re-running selector validation...');
            this.validationResults.clear();
            await this.initialize();
        }

        /**
         * Utility delay function
         */
        delay(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        }
    }

    // Export for global use
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncSelectorValidator = SelectorValidator;

        // Auto-initialize only in DOM environments (not Service Workers)
        if (typeof document !== 'undefined') {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => {
                    const validator = new SelectorValidator();
                    validator.initialize();
                });
            } else {
                const validator = new SelectorValidator();
                validator.initialize();
            }
            console.log('🔍 PersonaSync AI: Selector Validator loaded in DOM context');
        } else {
            console.log('🔍 PersonaSync AI: Selector Validator loaded in non-DOM context');
        }
    }
})();
