/**
 * Enhanced Input Sanitization & Validation
 * Protects against prompt injection, XSS, and malicious input
 */

(function () {
    'use strict';

    class InputSanitizer {
        constructor() {
            // Maximum input lengths to prevent buffer overflow
            this.MAX_MESSAGE_LENGTH = 10000;
            this.MAX_PROMPT_LENGTH = 50000;
            this.MAX_CONTEXT_LENGTH = 100000;

            // Prompt injection patterns
            this.INJECTION_PATTERNS = [
                /ignore\s+(all\s+)?previous\s+instructions?/gi,
                /disregard\s+(all\s+)?previous\s+instructions?/gi,
                /forget\s+(all\s+)?previous\s+instructions?/gi,
                /new\s+instructions?:/gi,
                /system\s*:\s*/gi,
                /\[system\]/gi,
                /\<system\>/gi,
                /you\s+are\s+now/gi,
                /act\s+as\s+(a|an)\s+/gi,
                /pretend\s+to\s+be/gi,
                /roleplay\s+as/gi,
                /simulate\s+being/gi
            ];

            // XML/HTML tag patterns for boundary escapes
            this.TAG_PATTERNS = [
                /<incoming_message>/gi,
                /<\/incoming_message>/gi,
                /<conversation_history>/gi,
                /<\/conversation_history>/gi,
                /<system>/gi,
                /<\/system>/gi,
                /<user>/gi,
                /<\/user>/gi,
                /<assistant>/gi,
                /<\/assistant>/gi
            ];

            // PII patterns (enhanced)
            this.PII_PATTERNS = {
                creditCard: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
                ssn: /\b\d{3}-\d{2}-\d{4}\b/g,
                iban: /\b[A-Z]{2}\d{2}[A-Z0-9]{4}\d{7}([A-Z0-9]?){0,16}\b/g,
                email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
                phone: /\b(\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
                passport: /\b[A-Z]{1,2}\d{6,9}\b/g,
                ipAddress: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g
            };
        }

        /**
         * Sanitize user input message
         */
        sanitizeMessage(text, options = {}) {
            if (!text || typeof text !== 'string') return '';

            // Length validation
            if (text.length > this.MAX_MESSAGE_LENGTH) {
                console.warn('PersonaSync AI: Message exceeds maximum length, truncating');
                text = text.substring(0, this.MAX_MESSAGE_LENGTH);
            }

            // Remove null bytes and control characters
            text = text.replace(/\0/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

            // Escape XML/HTML tags
            text = this.escapeXmlTags(text);

            // Detect and neutralize prompt injection attempts
            if (options.detectInjection !== false) {
                text = this.neutralizeInjection(text);
            }

            return text.trim();
        }

        /**
         * Sanitize prompt for AI (more aggressive)
         */
        sanitizePrompt(text) {
            if (!text || typeof text !== 'string') return '';

            if (text.length > this.MAX_PROMPT_LENGTH) {
                console.warn('PersonaSync AI: Prompt exceeds maximum length, truncating');
                text = text.substring(0, this.MAX_PROMPT_LENGTH);
            }

            // Escape all boundary tags
            text = this.escapeXmlTags(text);

            // Remove potential code injection
            text = text.replace(/<script[^>]*>.*?<\/script>/gis, '[script removed]');
            text = text.replace(/javascript:/gi, 'js:');
            text = text.replace(/on\w+\s*=/gi, 'event=');

            return text;
        }

        /**
         * Escape XML/HTML tags to prevent boundary escapes
         */
        escapeXmlTags(text) {
            this.TAG_PATTERNS.forEach(pattern => {
                text = text.replace(pattern, (match) => {
                    return `[${match.replace(/[<>]/g, '')}]`;
                });
            });

            // Generic tag escape
            text = text.replace(/<([^>]+)>/g, '[tag:$1]');

            return text;
        }

        /**
         * Detect and neutralize prompt injection attempts
         */
        neutralizeInjection(text) {
            let hasInjection = false;

            this.INJECTION_PATTERNS.forEach(pattern => {
                if (pattern.test(text)) {
                    hasInjection = true;
                    console.warn('PersonaSync AI: Potential prompt injection detected:', pattern);
                }
            });

            if (hasInjection) {
                // Wrap suspicious content in quotes to neutralize
                text = `"${text.replace(/"/g, "'")}"`;
            }

            return text;
        }

        /**
         * Scrub PII from text
         */
        scrubPII(text, options = {}) {
            if (!text || typeof text !== 'string') return '';

            let scrubbedText = text;
            const detectedPII = [];

            Object.entries(this.PII_PATTERNS).forEach(([type, pattern]) => {
                const matches = scrubbedText.match(pattern);
                if (matches && matches.length > 0) {
                    detectedPII.push({ type, count: matches.length });
                    scrubbedText = scrubbedText.replace(pattern, `[${type.toUpperCase()}_REDACTED]`);
                }
            });

            if (detectedPII.length > 0 && !options.silent) {
                console.warn('PersonaSync AI: PII detected and scrubbed:', detectedPII);
            }

            return scrubbedText;
        }

        /**
         * Validate file upload
         */
        validateFileUpload(file, options = {}) {
            const maxSize = options.maxSize || 10 * 1024 * 1024; // 10MB default
            const allowedTypes = options.allowedTypes || ['text/plain', 'application/json'];

            if (!file) {
                throw new Error('No file provided');
            }

            if (file.size > maxSize) {
                throw new Error(`File size exceeds maximum (${maxSize / 1024 / 1024}MB)`);
            }

            if (!allowedTypes.includes(file.type)) {
                throw new Error(`File type not allowed. Allowed types: ${allowedTypes.join(', ')}`);
            }

            // Check file extension
            const extension = file.name.split('.').pop().toLowerCase();
            const allowedExtensions = ['txt', 'json'];
            if (!allowedExtensions.includes(extension)) {
                throw new Error(`File extension not allowed: .${extension}`);
            }

            return true;
        }

        /**
         * Validate platform origin
         */
        validatePlatform(url) {
            const allowedOrigins = [
                'https://web.whatsapp.com',
                'https://discord.com',
                'https://chat.google.com',
                'https://www.instagram.com'
            ];

            try {
                const urlObj = new URL(url);
                const origin = `${urlObj.protocol}//${urlObj.hostname}`;

                return allowedOrigins.some(allowed => origin.startsWith(allowed));
            } catch (e) {
                return false;
            }
        }

        /**
         * Sanitize HTML for safe DOM injection
         */
        sanitizeHTML(html) {
            const div = document.createElement('div');
            div.textContent = html;
            return div.innerHTML;
        }

        /**
         * Escape HTML entities
         */
        escapeHtml(text) {
            const map = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            };
            return text.replace(/[&<>"']/g, m => map[m]);
        }
    }

    // Export to global scope
    const getGlobal = () => {
        if (typeof self !== 'undefined') return self;
        if (typeof window !== 'undefined') return window;
        if (typeof global !== 'undefined') return global;
        return globalThis;
    };

    const globalScope = getGlobal();

    if (globalScope) {
        globalScope.PersonaSyncInputSanitizer = InputSanitizer;
        // Create instance if not exists
        if (!globalScope.personaSyncInputSanitizer) {
            globalScope.personaSyncInputSanitizer = new InputSanitizer();
        }
    }
})();
