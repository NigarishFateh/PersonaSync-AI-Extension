/**
 * PersonaSync AI - Database Service
 * Handles persistent storage of chat history using IndexedDB
 */

const DB_NAME = 'PersonaSyncHistory';
const DB_VERSION = 1;
const STORE_NAME = 'messages';
const PROFILE_STORE = 'profiles';
const MAX_MESSAGES_PER_PLATFORM = 2000;

class ChatDatabase {
    constructor() {
        this.db = null;
    }

    /**
     * Initialize the database
     */
    async init() {
        if (this.db) return this.db;
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION + 1); // Bump version for new store

            request.onerror = (event) => {
                console.error('PersonaSync AI: IndexedDB error:', event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                console.log('PersonaSync AI: IndexedDB initialized');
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
                    db.createObjectStore(PROFILE_STORE, { keyPath: 'profileId' }); // platform_conversationId
                }
            };
        });
    }

    /**
     * Save a message to the database
     * @param {Object} messageData 
     */
    async saveMessage(messageData) {
        if (!this.db) await this.init();

        const data = {
            ...messageData,
            createdAt: Date.now()
        };

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.add(data);

            request.onsuccess = () => {
                // Trigger pruning check asynchronously
                this.pruneOldMessages(data.platform);
                resolve(request.result);
            };

            request.onerror = (event) => {
                reject(event.target.error);
            };
        });
    }

    /**
     * Retrieve messages for a specific conversation
     * @param {string} platform 
     * @param {string} conversationId 
     * @param {number} limit 
     */
    async getMessages(platform, conversationId, limit = 50) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const index = store.index('platform_conversation');
            const range = IDBKeyRange.only([platform, conversationId]);

            const request = index.openCursor(range, 'prev'); // Get latest messages first
            const results = [];

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && results.length < limit) {
                    results.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(results.reverse()); // Return in chronological order
                }
            };

            request.onerror = (event) => {
                reject(event.target.error);
            };
        });
    }

    /**
     * Prune old messages to stay within limits
     * @param {string} platform 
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
                console.log(`PersonaSync AI: Pruning ${toDelete} old messages for ${platform}`);

                // Open cursor to delete oldest records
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
     * @param {string|null} platform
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
                    results.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(results);
                }
            };

            request.onerror = (event) => reject(event.target.error);
        });
    }

    /**
     * Import an array of message objects into the DB
     * @param {Array<Object>} messages
     */
    async importMessages(messages = []) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            let added = 0;
            transaction.oncomplete = () => resolve({ added });
            transaction.onerror = (event) => reject(event.target.error);

            for (const msg of messages) {
                const data = {
                    platform: msg.platform || msg.platform,
                    conversation_id: msg.conversation_id || msg.conversationId || msg.conversation || 'default',
                    sender: msg.sender || 'Unknown',
                    message: msg.message || msg.text || '',
                    timestamp: msg.timestamp || msg.createdAt || Date.now(),
                    isOutgoing: !!msg.isOutgoing
                };

                const req = store.add(data);
                req.onsuccess = () => { added++; };
            }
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
     * Clear all data from the database
     */
    async clearAllData() {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME, PROFILE_STORE], 'readwrite');
            const messagesStore = transaction.objectStore(STORE_NAME);
            const profilesStore = transaction.objectStore(PROFILE_STORE);

            messagesStore.clear();
            profilesStore.clear();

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
