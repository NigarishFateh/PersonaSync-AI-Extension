/**
 * DOM Interaction Simulator
 */

(function () {
    'use strict';

    class DOMSimulator {
        insertText(element, text) {
            if (!element) return false;
            element.focus();

            if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                return this._insertIntoInput(element, text);
            }
            if (element.isContentEditable) {
                return this._insertIntoContentEditable(element, text);
            }
            return false;
        }

        _insertIntoInput(element, text) {
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            const textAreaSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
            const setter = element.tagName === 'TEXTAREA' ? textAreaSetter : nativeSetter;

            if (setter) setter.call(element, text);
            else element.value = text;

            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }

        _insertIntoContentEditable(element, text) {
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(element);
            selection.removeAllRanges();
            selection.addRange(range);

            if (document.execCommand('insertText', false, text)) return true;

            element.textContent = text;
            element.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: text, bubbles: true, cancelable: true }));
            return true;
        }

        simulateEnter(element) {
            const eventOptions = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, view: window, composed: true };
            element.dispatchEvent(new KeyboardEvent('keydown', eventOptions));
            element.dispatchEvent(new KeyboardEvent('keypress', eventOptions));
            element.dispatchEvent(new KeyboardEvent('keyup', eventOptions));
            return true;
        }

        async typeHumanLike(element, text, options = {}) {
            if (!element) return false;
            if (window.PersonaSyncTypingSimulator) {
                await window.PersonaSyncTypingSimulator.type(element, text, options);
                return true;
            } else {
                return this.insertText(element, text);
            }
        }

        typeCharacter(element, char) {
            if (!element) return false;
            element.focus();

            // 1. Dispatch Key Events (Down/Press)
            this.dispatchKeyEvents(element, char, ['keydown', 'keypress']);

            // 2. Insert Character
            const success = document.execCommand('insertText', false, char);

            // Fallback for non-execCommand environments (though rare for contentEditable)
            if (!success) {
                if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                    const start = element.selectionStart;
                    const end = element.selectionEnd;
                    const val = element.value;
                    element.value = val.substring(0, start) + char + val.substring(end);
                    element.selectionStart = element.selectionEnd = start + 1;
                } else {
                    // Simple append as fallback
                    element.textContent += char;
                }
                // Dispatch input event for fallback
                element.dispatchEvent(new InputEvent('input', {
                    inputType: 'insertText',
                    data: char,
                    bubbles: true,
                    cancelable: true
                }));
            }

            // 3. Dispatch Key Events (Up)
            this.dispatchKeyEvents(element, char, ['keyup']);
            return true;
        }

        deleteCharacter(element) {
            if (!element) return false;
            element.focus();

            const eventOptions = { key: 'Backspace', code: 'Backspace', keyCode: 8, which: 8, bubbles: true, cancelable: true };
            element.dispatchEvent(new KeyboardEvent('keydown', eventOptions));

            const success = document.execCommand('delete');

            if (!success) {
                // Fallback
                if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                    const val = element.value;
                    element.value = val.slice(0, -1);
                } else {
                    element.textContent = element.textContent.slice(0, -1);
                }
                element.dispatchEvent(new InputEvent('input', {
                    inputType: 'deleteContentBackward',
                    bubbles: true,
                    cancelable: true
                }));
            }

            element.dispatchEvent(new KeyboardEvent('keyup', eventOptions));
            return true;
        }

        // Updated Helper to support partial events
        dispatchKeyEvents(element, char, types = ['keydown', 'keypress', 'keyup']) {
            const keyCode = char.charCodeAt(0);
            const eventOptions = {
                key: char,
                code: `Key${char.toUpperCase()}`,
                keyCode: keyCode,
                which: keyCode,
                bubbles: true,
                cancelable: true,
                view: window,
                composed: true
            };

            types.forEach(type => {
                element.dispatchEvent(new KeyboardEvent(type, eventOptions));
            });
            return true;
        }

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
