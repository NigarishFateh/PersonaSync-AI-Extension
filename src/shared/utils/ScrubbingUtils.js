/**
 * PersonaSync AI - Scrubbing Utilities
 * Handles data minimization and PII redaction
 */

(function () {
    'use strict';

    const ScrubbingUtils = {
        /**
         * Scrub sensitive patterns from text
         */
        scrubText(text) {
            if (!text || typeof text !== 'string') return text;

            let scrubbed = text;

            // 1. Email addresses
            scrubbed = scrubbed.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email]');

            // 2. Phone numbers (Generic international format)
            // Matches: +1-234-567-8901, (123) 456-7890, 123.456.7890, etc.
            scrubbed = scrubbed.replace(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, '[phone]');

            // 3. Credit Card Numbers (Basic Luhn-like pattern, 13-16 digits)
            scrubbed = scrubbed.replace(/\b(?:\d[ -]*?){13,16}\b/g, '[card]');

            // 4. IP Addresses (IPv4)
            scrubbed = scrubbed.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]');

            // 5. Common passwords/secrets indicators
            scrubbed = scrubbed.replace(/(password|passwd|secret|apikey|token)[:=]\s*[^\s]+/gi, '$1: [redacted]');

            return scrubbed;
        },

        /**
         * Minimize message object for storage
         */
        minimizeMessage(messageData) {
            return {
                ...messageData,
                message: this.scrubText(messageData.message),
                // Ensure we don't store unnecessary DOM reference or large blobs
                element: undefined,
                node: undefined
            };
        }
    };

    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncScrubbingUtils = ScrubbingUtils;
    }
})();
