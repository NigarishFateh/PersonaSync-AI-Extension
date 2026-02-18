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
            const utils = window.PersonaSyncUtils || { showNotification: console.log };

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
            const utils = window.PersonaSyncUtils || { showNotification: console.log };
            const file = els.chatImportFile?.files[0];

            if (!file) return;

            // 1. Initial Parsing & Preview
            if (!this.parsedData) {
                utils.showNotification("Analyzing neural patterns...", "info");
                utils.triggerPulse('info');

                if (els.importStatus) els.importStatus.textContent = "Scanning file structure...";
                const text = await file.text();

                const Parser = window.WhatsAppTxtParser;
                if (!Parser) throw new Error("WhatsApp Parser not loaded");

                const parser = new Parser();

                // Simulate deep scanning for better "AI" feel
                if (els.importProgress) els.importProgress.classList.remove('hidden');
                if (els.importProgressBar) els.importProgressBar.style.width = "20%";
                if (els.importPercentage) els.importPercentage.textContent = "20%";

                setTimeout(() => {
                    if (els.importStatus) els.importStatus.textContent = "Extracting linguistic markers...";
                    if (els.importProgressBar) els.importProgressBar.style.width = "60%";
                    if (els.importPercentage) els.importPercentage.textContent = "60%";
                }, 800);

                this.parsedData = parser.parse(text, "___TEMP_USER___");

                if (this.parsedData.messages.length === 0) {
                    utils.showNotification("No valid messages found.", "error");
                    this.parsedData = null;
                    if (els.importProgress) els.importProgress.classList.add('hidden');
                    return;
                }

                // Update counts even during simulation
                if (els.importCount) els.importCount.textContent = `${this.parsedData.messages.length} messages found`;

                setTimeout(() => {
                    if (els.importStatus) els.importStatus.textContent = "Analysis complete!";
                    if (els.importProgressBar) els.importProgressBar.style.width = "100%";
                    if (els.importPercentage) els.importPercentage.textContent = "100%";

                    setTimeout(() => {
                        if (els.importProgress) els.importProgress.classList.add('hidden');
                        this.showMappingUI(this.parsedData.metadata);
                        els.importChatBtn.innerHTML = "<span>✅</span> Confirm & Import";
                        utils.triggerPulse('success');
                    }, 500);
                }, 1500);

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
