// DOM Interaction Simulator
// Safely injects text and triggers events to mimic user behavior
(function () {
    'use strict';

    console.log('PersonaSync AI: DOM Simulator loaded');

    class DOMSimulator {

        /**
         * Safely inserts text into an input or contenteditable element
         * mimicking native browser behavior to ensure frameworks (React, etc) detect it.
         */
        insertText(element, text) {
            if (!element) return false;

            element.focus();

            // 1. INPUT / TEXTAREA (Value Property)
            if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                return this._insertIntoInput(element, text);
            }

            // 2. CONTENTEDITABLE (Rich Text)
            if (element.isContentEditable) {
                return this._insertIntoContentEditable(element, text);
            }

            return false;
        }

        _insertIntoInput(element, text) {
            // React Overrides: We need to call the native value setter
            const nativeSetter = Object.getOwnPropertyDescriptor(
                window.HTMLInputElement.prototype,
                'value'
            ).set;
            const textAreaSetter = Object.getOwnPropertyDescriptor(
                window.HTMLTextAreaElement.prototype,
                'value'
            ).set;

            const setter = element.tagName === 'TEXTAREA' ? textAreaSetter : nativeSetter;

            if (setter) {
                setter.call(element, text);
            } else {
                element.value = text;
            }

            // Dispatch events
            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));

            return true;
        }

        _insertIntoContentEditable(element, text) {
            // Strategy 1: execCommand (Best for emulating user typing)
            // It automatically handles Undo stack and Framework listeners
            // We first select everything to replace content (if that's the goal)
            // Or typically we just insert.
            // Assumption: we are replacing content for the "Response"

            // Select all current content
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(element);
            selection.removeAllRanges();
            selection.addRange(range);

            if (document.execCommand('insertText', false, text)) {
                return true;
            }

            // Strategy 2: Fallback (Modern InputEvent)
            // If execCommand fails or is blocked
            element.textContent = text;
            const event = new InputEvent('input', {
                inputType: 'insertText',
                data: text,
                bubbles: true,
                cancelable: true
            });
            element.dispatchEvent(event);

            return true;
        }

        /**
         * Simulates pressing the Enter key
         */
        simulateEnter(element) {
            const eventOptions = {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true,
                view: window,
                composed: true
            };

            element.dispatchEvent(new KeyboardEvent('keydown', eventOptions));
            element.dispatchEvent(new KeyboardEvent('keypress', eventOptions));
            element.dispatchEvent(new KeyboardEvent('keyup', eventOptions));

            return true;
        }

        /**
         * Simulates human-like typing into an element
         */
        async typeHumanLike(element, text, options = {}) {
            if (!element) return false;

            if (window.PersonaSyncTypingSimulator) {
                console.log('PersonaSync AI: Starting human-like typing simulation');
                await window.PersonaSyncTypingSimulator.type(element, text, options);
                return true;
            } else {
                console.warn('PersonaSync AI: Typing simulator not found, falling back to instant injection');
                return this.insertText(element, text);
            }
        }

        /**
         * Simulates clicking a Send button
         */
        clickSendButton(selector) {
            const btn = document.querySelector(selector);
            if (btn) {
                btn.click();
                return true;
            }
            return false;
        }
    }

    window.PersonaSyncDOMSimulator = new DOMSimulator();
})();
