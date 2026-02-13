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

            if (!file) return;

            // 1. Initial Parsing & Preview
            if (!this.parsedData) {
                utils.showNotification("Analyzing file...", "info");
                const text = await file.text();

                const Parser = window.WhatsAppTxtParser;
                if (!Parser) throw new Error("WhatsApp Parser not loaded");

                const parser = new Parser();
                // Pass a placeholder userName first to get all participants
                this.parsedData = parser.parse(text, "___TEMP_USER___");

                if (this.parsedData.messages.length === 0) {
                    utils.showNotification("No messages found in file.", "error");
                    this.parsedData = null;
                    return;
                }

                // Show Participant Mapping UI
                this.showMappingUI(this.parsedData.metadata);
                els.importChatBtn.textContent = "Confirm & Import";
                return;
            }

            // 2. Finalize & Send
            const userName = els.importSenderSelect.value;
            const contactName = els.importContactSelect.value;

            if (!userName || !contactName) {
                utils.showNotification("Please select both participants", "warning");
                return;
            }

            // Re-parse or re-map based on selected userName
            const messages = this.parsedData.messages.map(m => {
                const isUser = m.sender === userName;
                return {
                    ...m,
                    isOutgoing: isUser,
                    direction: isUser ? 'outgoing' : 'incoming'
                };
            });

            els.importChatBtn.disabled = true;
            els.importProgress?.classList.remove('hidden');

            chrome.runtime.sendMessage({
                type: 'IMPORT_MESSAGES',
                data: {
                    messages,
                    platform: 'whatsapp',
                    conversationId: contactName // Use the selected contact name
                }
            }, (res) => {
                if (res?.success) {
                    utils.showNotification(`Imported ${res.added} messages!`, "success");
                    this.resetImporter();
                } else {
                    utils.showNotification("Import failed: " + res?.error, "error");
                    els.importChatBtn.disabled = false;
                }
            });
        },

        showMappingUI(metadata) {
            const { els } = this;
            const { participants, suggestedContact } = metadata;

            els.participantMapping?.classList.remove('hidden');

            // Populate Dropdowns
            els.importSenderSelect.innerHTML = participants.map(p =>
                `<option value="${p}">${p}</option>`
            ).join('');

            els.importContactSelect.innerHTML = participants.map(p =>
                `<option value="${p}" ${p === suggestedContact ? 'selected' : ''}>${p}</option>`
            ).join('');

            // Try to guess "Me"
            const meIndex = participants.findIndex(p => p.toLowerCase().includes('me') || p.toLowerCase().includes('you'));
            if (meIndex !== -1) els.importSenderSelect.selectedIndex = meIndex;
        },

        resetImporter() {
            const { els } = this;
            this.parsedData = null;
            if (els.chatImportFile) els.chatImportFile.value = '';
            if (els.fileName) els.fileName.textContent = '';
            els.participantMapping?.classList.add('hidden');
            els.importProgress?.classList.add('hidden');
            els.importChatBtn.disabled = true;
            els.importChatBtn.textContent = "Import";
        }
    };

    window.PersonaSyncImporter = Importer;
})();
