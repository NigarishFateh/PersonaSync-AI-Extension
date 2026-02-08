/**
 * PersonaSync AI - Database Service
 * Handles persistent storage of chat history using IndexedDB
 */

const DB_NAME = 'PersonaSyncHistory';
const STORE_NAME = 'messages';
const PROFILE_STORE = 'profiles';
const METADATA_STORE = 'behavioral_metadata';
const MAX_MESSAGES_PER_PLATFORM = 2000;
const DB_VERSION = 3;

class ChatDatabase {
    constructor() {
        this.db = null;
        this.encryptionEnabled = false;
        this.encryptionKey = "PersonaSync-Internal-Vault-2026";
    }

    /**
     * Initialize the database
     */
    async init() {
        if (this.db) return this.db;

        // Load encryption setting
        const settings = await new Promise(resolve => {
            chrome.storage.local.get(['encryptedStorage'], res => resolve(res || {}));
        });
        this.encryptionEnabled = !!settings.encryptedStorage;

        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error('PersonaSync AI: IndexedDB error:', event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                console.log('PersonaSync AI: IndexedDB initialized (Encryption: ' + this.encryptionEnabled + ')');
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('platform', 'platform', { unique: false });
                    store.createIndex('conversation_id', 'conversation_id', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('platform_conversation', ['platform', 'conversation_id'], { unique: false });
                }

                if (!db.objectStoreNames.contains(PROFILE_STORE)) {
                    db.createObjectStore(PROFILE_STORE, { keyPath: 'profileId' });
                }

                if (!db.objectStoreNames.contains(METADATA_STORE)) {
                    db.createObjectStore(METADATA_STORE, { keyPath: 'key' });
                }
            };
        });
    }

    /**
     * Simple XOR-based encryption for local storage
     */
    _crypt(text) {
        if (!this.encryptionEnabled) return text;
        const key = this.encryptionKey;
        let out = "";
        for (let i = 0; i < text.length; i++) {
            out += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        }
        return btoa(out);
    }

    _decrypt(b64) {
        if (!this.encryptionEnabled) return b64;
        try {
            const text = atob(b64);
            const key = this.encryptionKey;
            let out = "";
            for (let i = 0; i < text.length; i++) {
                out += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
            }
            return out;
        } catch (e) {
            return b64; // Fallback for unencrypted data
        }
    }

    /**
     * Save a message to the database
     */
    async saveMessage(messageData) {
        if (!this.db) await this.init();

        const data = {
            ...messageData,
            message: this._crypt(messageData.message),
            createdAt: Date.now()
        };

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.add(data);

            request.onsuccess = () => {
                this.pruneOldMessages(data.platform);
                resolve(request.result);
            };

            request.onerror = (event) => reject(event.target.error);
        });
    }

    /**
     * Retrieve messages for a specific conversation
     */
    async getMessages(platform, conversationId, limit = 50) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const index = store.index('platform_conversation');
            const range = IDBKeyRange.only([platform, conversationId]);

            const request = index.openCursor(range, 'prev');
            const results = [];

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && results.length < limit) {
                    const val = { ...cursor.value };
                    val.message = this._decrypt(val.message);
                    results.push(val);
                    cursor.continue();
                } else {
                    resolve(results.reverse());
                }
            };

            request.onerror = (event) => reject(event.target.error);
        });
    }

    /**
     * Save/Update behavioral metadata
     */
    async saveMetadata(key, value) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([METADATA_STORE], 'readwrite');
            const store = transaction.objectStore(METADATA_STORE);
            const request = store.put({ key, value, updatedAt: Date.now() });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get behavioral metadata
     */
    async getMetadata(key) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([METADATA_STORE], 'readonly');
            const store = transaction.objectStore(METADATA_STORE);
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result ? request.result.value : null);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Prune old messages to stay within limits
     */
    async pruneOldMessages(platform) {
        if (!this.db) await this.init();

        const transaction = this.db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('platform');
        const range = IDBKeyRange.only(platform);

        const countRequest = index.count(range);

        countRequest.onsuccess = () => {
            const count = countRequest.result;
            if (count > MAX_MESSAGES_PER_PLATFORM) {
                const toDelete = count - MAX_MESSAGES_PER_PLATFORM;
                const cursorRequest = index.openCursor(range, 'next');
                let deletedCount = 0;

                cursorRequest.onsuccess = (event) => {
                    const cursor = event.target.result;
                    if (cursor && deletedCount < toDelete) {
                        cursor.delete();
                        deletedCount++;
                        cursor.continue();
                    }
                };
            }
        };
    }

    /**
     * Get all messages optionally filtered by platform
     */
    async getAllMessages(platform = null) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            let request;
            const results = [];

            if (platform) {
                const index = store.index('platform');
                const range = IDBKeyRange.only(platform);
                request = index.openCursor(range, 'next');
            } else {
                request = store.openCursor(null, 'next');
            }

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    const val = { ...cursor.value };
                    val.message = this._decrypt(val.message);
                    results.push(val);
                    cursor.continue();
                } else {
                    resolve(results);
                }
            };

            request.onerror = (event) => reject(event.target.error);
        });
    }

    /**
     * Save/Update a style profile
     */
    async saveProfile(profileId, profile) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([PROFILE_STORE], 'readwrite');
            const store = transaction.objectStore(PROFILE_STORE);
            const request = store.put({
                profileId,
                ...profile,
                updatedAt: Date.now()
            });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get a style profile
     */
    async getProfile(profileId) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([PROFILE_STORE], 'readonly');
            const store = transaction.objectStore(PROFILE_STORE);
            const request = store.get(profileId);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get all style profiles
     */
    async getAllProfiles() {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([PROFILE_STORE], 'readonly');
            const store = transaction.objectStore(PROFILE_STORE);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Import an array of messages (for history import)
     * Each item: { platform, conversation_id, sender, message, timestamp, isOutgoing }
     * @returns {{ added: number }}
     */
    async importMessages(messages) {
        if (!this.db) await this.init();
        if (!Array.isArray(messages) || messages.length === 0) return { added: 0 };

        let added = 0;
        const batchSize = 100;

        for (let i = 0; i < messages.length; i += batchSize) {
            const batch = messages.slice(i, i + batchSize);
            const tx = this.db.transaction([STORE_NAME], 'readwrite');
            const store = tx.objectStore(STORE_NAME);

            for (const m of batch) {
                const data = {
                    platform: m.platform || 'unknown',
                    conversation_id: m.conversation_id || m.conversationId || 'default',
                    sender: m.sender || 'Unknown',
                    message: this._crypt(String(m.message || '')),
                    timestamp: m.timestamp || Date.now(),
                    isOutgoing: !!m.isOutgoing,
                    createdAt: Date.now()
                };
                store.add(data);
                added++;
            }

            await new Promise((resolve, reject) => {
                tx.oncomplete = resolve;
                tx.onerror = () => reject(tx.error);
            });
        }

        if (messages.length > 0) {
            const platform = messages[0].platform || 'unknown';
            await this.pruneOldMessages(platform);
        }

        return { added };
    }

    /**
     * Clear all data from the database
     */
    async clearAllData() {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME, PROFILE_STORE, METADATA_STORE], 'readwrite');
            transaction.objectStore(STORE_NAME).clear();
            transaction.objectStore(PROFILE_STORE).clear();
            transaction.objectStore(METADATA_STORE).clear();

            transaction.oncomplete = () => resolve(true);
            transaction.onerror = (event) => reject(event.target.error);
        });
    }
}

// Export for service worker
(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.ChatDatabase = ChatDatabase;
        globalScope.personaSyncDB = new ChatDatabase();
        console.log('PersonaSync AI: Database Service initialized');
    }
})();
