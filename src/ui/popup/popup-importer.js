/**
 * PersonaSync AI - Chat History Importer
 */

(function () {
    'use strict';

    const Importer = {
        els: {},

        init(elements) {
            this.els = elements;
            this.setupListeners();
        },

        setupListeners() {
            const { els } = this;
            const utils = window.PersonaSyncUtils;

            if (els.fileUploadTrigger) {
                els.fileUploadTrigger.onclick = () => els.chatImportFile?.click();
            }

            if (els.chatImportFile) {
                els.chatImportFile.addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (file && els.fileName) els.fileName.textContent = file.name;
                    if (file && els.importChatBtn) els.importChatBtn.disabled = false;
                });
            }

            if (els.importChatBtn) {
                els.importChatBtn.onclick = () => this.handleImport();
            }
        },

        async handleImport() {
            const { els } = this;
            const utils = window.PersonaSyncUtils;
            const file = els.chatImportFile?.files[0];
            const userName = els.importUserName?.value?.trim() || 'Me';

            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const text = e.target.result;
                    const Parser = window.WhatsAppTxtParser;
                    if (!Parser) throw new Error("WhatsApp Parser not loaded");

                    const parser = new Parser();
                    const messages = parser.parse(text, userName);

                    if (messages.length === 0) {
                        utils.showNotification("No messages found for " + userName, "error");
                        return;
                    }

                    utils.showNotification(`Parsing ${messages.length} messages...`, "info");

                    chrome.runtime.sendMessage({
                        type: 'IMPORT_MESSAGES',
                        data: { messages, platform: 'whatsapp' }
                    }, (res) => {
                        if (res?.success) utils.showNotification("Import Successful!", "success");
                        else utils.showNotification("Import failed: " + res?.error, "error");
                    });
                } catch (err) {
                    utils.showNotification("Import failed: " + err.message, "error");
                }
            };
            reader.readAsText(file);
        }
    };

    window.PersonaSyncImporter = Importer;
})();
