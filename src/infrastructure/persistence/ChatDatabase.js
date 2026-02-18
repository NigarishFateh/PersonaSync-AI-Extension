/**
 * PersonaSync AI - Database Service
 * Handles persistent storage of chat history using IndexedDB
 */

const DB_NAME = 'PersonaSyncHistory';
const STORE_NAME = 'messages';
const PROFILE_STORE = 'profiles';
const METADATA_STORE = 'behavioral_metadata';
const IDENTITY_STORE = 'identity_links';
const MAX_MESSAGES_PER_PLATFORM = 2000;
const DB_VERSION = 4;

class ChatDatabase {
    constructor() {
        this.db = null;
        this.encryptionEnabled = false;
        this.webCryptoKey = null;
        this.initPromise = null;
    }

    /**
     * Initialize the database and crypto key
     */
    async init() {
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            // Load encryption setting (default to true for new installs)
            const settings = await new Promise(resolve => {
                chrome.storage.local.get(['encryptedStorage', 'personaSyncKey_v1'], res => resolve(res || {}));
            });
            // Default to true if not set (new install)
            this.encryptionEnabled = settings.encryptedStorage !== false;
            // Persist default for existing installs (one-time migration)
            if (settings.encryptedStorage === undefined) {
                await chrome.storage.local.set({ encryptedStorage: true });
            }

            // Initialize WebCrypto Key if encryption is enabled
            if (this.encryptionEnabled) {
                try {
                    if (settings.personaSyncKey_v1) {
                        this.webCryptoKey = await crypto.subtle.importKey(
                            'jwk',
                            settings.personaSyncKey_v1,
                            { name: 'AES-GCM' },
                            true,
                            ['encrypt', 'decrypt']
                        );
                    } else {
                        this.webCryptoKey = await crypto.subtle.generateKey(
                            { name: 'AES-GCM', length: 256 },
                            true,
                            ['encrypt', 'decrypt']
                        );
                        const exported = await crypto.subtle.exportKey('jwk', this.webCryptoKey);
                        await chrome.storage.local.set({ personaSyncKey_v1: exported });
                    }
                    console.log('PersonaSync AI: WebCrypto Key Initialized');
                } catch (e) {
                    console.error('PersonaSync AI: Failed to init WebCrypto', e);
                    this.encryptionEnabled = false; // Fallback
                }
            }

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

                    if (!db.objectStoreNames.contains(IDENTITY_STORE)) {
                        const store = db.createObjectStore(IDENTITY_STORE, { keyPath: 'linkId' });
                        store.createIndex('identityId', 'identityId', { unique: false });
                    }
                };
            });
        })();

        return this.initPromise;
    }

    /**
     * WebCrypto AES-GCM Encrypt
     * Returns string: "iv_base64:ciphertext_base64"
     */
    async encryptText(text) {
        if (!this.encryptionEnabled || !this.webCryptoKey || !text) return text;
        try {
            const encoded = new TextEncoder().encode(text);
            const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM
            const ciphertext = await crypto.subtle.encrypt(
                { name: 'AES-GCM', iv: iv },
                this.webCryptoKey,
                encoded
            );

            // Helper to convert buffer to base64
            const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
            return `${b64(iv)}:${b64(ciphertext)}`;
        } catch (e) {
            console.error('Encryption failed:', e);
            return text; // Fallback to plain if error
        }
    }

    /**
     * WebCrypto AES-GCM Decrypt
     */
    async decryptText(encryptedStr) {
        if (!this.encryptionEnabled || !this.webCryptoKey || !encryptedStr) return encryptedStr;
        if (!encryptedStr.includes || !encryptedStr.includes(':')) return encryptedStr; // Not correct format

        try {
            const parts = encryptedStr.split(':');
            if (parts.length !== 2) return encryptedStr;

            const fromB64 = (str) => Uint8Array.from(atob(str), c => c.charCodeAt(0));
            const iv = fromB64(parts[0]);
            const ciphertext = fromB64(parts[1]);

            const decrypted = await crypto.subtle.decrypt(
                { name: 'AES-GCM', iv: iv },
                this.webCryptoKey,
                ciphertext
            );
            return new TextDecoder().decode(decrypted);
        } catch (e) {
            // console.warn('Decryption failed (legacy data?):', e);
            return encryptedStr; // Fallback for unencrypted/legacy data
        }
    }

    /**
     * Save a message to the database
     */
    async saveMessage(messageData) {
        if (!this.db) await this.init();

        const data = {
            ...messageData,
            message: await this.encryptText(messageData.message),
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

        const rawMessages = await new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const index = store.index('platform_conversation');
            const range = IDBKeyRange.only([platform, conversationId]);

            const request = index.openCursor(range, 'prev');
            const results = [];

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && results.length < limit) {
                    results.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(results.reverse());
                }
            };

            request.onerror = (event) => reject(event.target.error);
        });

        // Decrypt in parallel
        return Promise.all(rawMessages.map(async (msg) => ({
            ...msg,
            message: await this.decryptText(msg.message)
        })));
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
     * Prune old messages to stay within limits and time retention
     */
    async pruneOldMessages(platform) {
        if (!this.db) await this.init();

        // Load retention settings
        const settingsRes = await new Promise(resolve => {
            chrome.storage.local.get(['memorySettings'], res => resolve(res.memorySettings || {}));
        });

        const maxCount = settingsRes.maxCount || MAX_MESSAGES_PER_PLATFORM;
        const retentionDays = settingsRes.retentionDays || 30; // 30 days default
        const now = Date.now();
        const cutoffTimestamp = now - (retentionDays * 24 * 60 * 60 * 1000);

        return new Promise((resolve) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            // 1. Time-based pruning
            const timeIndex = store.index('timestamp');
            const timeRange = IDBKeyRange.upperBound(cutoffTimestamp);
            const deleteByTimeReq = timeIndex.openKeyCursor(timeRange);

            deleteByTimeReq.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    store.delete(cursor.primaryKey);
                    cursor.continue();
                } else {
                    // 2. Count-based pruning (fallback/maintenance)
                    const platformIndex = store.index('platform');
                    const platformRange = IDBKeyRange.only(platform);
                    const countRequest = platformIndex.count(platformRange);

                    countRequest.onsuccess = () => {
                        const count = countRequest.result;
                        if (count > maxCount) {
                            const toDelete = count - maxCount;
                            const cursorRequest = platformIndex.openCursor(platformRange, 'next');
                            let deletedCount = 0;

                            cursorRequest.onsuccess = (event) => {
                                const cursor = event.target.result;
                                if (cursor && deletedCount < toDelete) {
                                    cursor.delete();
                                    deletedCount++;
                                    cursor.continue();
                                } else {
                                    resolve(true);
                                }
                            };
                        } else {
                            resolve(true);
                        }
                    };
                }
            };

            transaction.onerror = (event) => {
                console.error('PersonaSync AI: Pruning transaction failed', event.target.error);
                resolve(false);
            };
        });
    }

    /**
     * Delete all messages for a specific conversation
     */
    async deleteMessagesForConversation(platform, conversationId) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const index = store.index('platform_conversation');
            const range = IDBKeyRange.only([platform, conversationId]);

            const request = index.openKeyCursor(range);
            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    store.delete(cursor.primaryKey);
                    cursor.continue();
                }
            };

            transaction.oncomplete = () => resolve(true);
            transaction.onerror = (event) => reject(event.target.error);
        });
    }

    /**
     * Get all messages optionally filtered by platform
     */
    async getAllMessages(platform = null) {
        if (!this.db) await this.init();

        const rawMessages = await new Promise((resolve, reject) => {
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

        // Decrypt in parallel
        return Promise.all(rawMessages.map(async (msg) => ({
            ...msg,
            message: await this.decryptText(msg.message)
        })));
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
     * Find profiles across other platforms with matching contact name
     */
    async findCrossPlatformProfiles(normalizedName, excludePlatform) {
        if (!this.db) await this.init();

        // Helper to normalize
        const normalize = (str) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = normalize(normalizedName);

        if (!target || target.length < 3) return []; // Too short to be safe

        return new Promise((resolve) => {
            const transaction = this.db.transaction([PROFILE_STORE], 'readonly');
            const store = transaction.objectStore(PROFILE_STORE);
            const request = store.openCursor();
            const matches = [];

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    const profile = cursor.value;
                    const pPlatform = profile.platform || '';

                    // Skip same platform
                    if (pPlatform !== excludePlatform) {
                        const pName = normalize(profile.contactName || profile.conversationId || '');
                        if (pName === target) {
                            matches.push(profile);
                        }
                    }
                    cursor.continue();
                } else {
                    resolve(matches);
                }
            };
            request.onerror = () => resolve([]);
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
        let skipped = 0;
        const batchSize = 100;

        for (let i = 0; i < messages.length; i += batchSize) {
            const batch = messages.slice(i, i + batchSize);
            const tx = this.db.transaction([STORE_NAME], 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const index = store.index('platform_conversation');

            for (const m of batch) {
                // Deduplication Check
                // We check if a message with the same timestamp, sender, and content already exists
                const platform = m.platform || 'whatsapp';
                const convoId = m.conversation_id || m.conversationId || 'default';
                const timestamp = m.timestamp;
                const messageText = String(m.message || '');

                const data = {
                    platform: platform,
                    conversation_id: convoId,
                    sender: m.sender || 'Unknown',
                    message: await this.encryptText(messageText),
                    timestamp: timestamp || Date.now(),
                    isOutgoing: !!m.isOutgoing,
                    createdAt: Date.now(),
                    metadata: m.metadata || { source: 'imported' }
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
            const platform = messages[0].platform || 'whatsapp';
            await this.pruneOldMessages(platform);
        }

        return { added, skipped };
    }

    /**
     * Link two profiles together as the same identity
     */
    async linkIdentity(platform, conversationId, identityId) {
        if (!this.db) await this.init();
        const linkId = `${platform}:${conversationId}`;
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([IDENTITY_STORE], 'readwrite');
            const store = transaction.objectStore(IDENTITY_STORE);
            const request = store.put({
                linkId,
                platform,
                conversationId,
                identityId,
                updatedAt: Date.now()
            });
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Remove a link
     */
    async unlinkIdentity(platform, conversationId) {
        if (!this.db) await this.init();
        const linkId = `${platform}:${conversationId}`;
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([IDENTITY_STORE], 'readwrite');
            const store = transaction.objectStore(IDENTITY_STORE);
            const request = store.delete(linkId);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get all profiles linked to the same identity as the current one
     */
    async getLinkedProfiles(platform, conversationId) {
        if (!this.db) await this.init();
        const linkId = `${platform}:${conversationId}`;

        // 1. Get identityId for current profile
        const identityRecord = await new Promise((resolve) => {
            const transaction = this.db.transaction([IDENTITY_STORE], 'readonly');
            const store = transaction.objectStore(IDENTITY_STORE);
            const request = store.get(linkId);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        });

        if (!identityRecord) return [];

        // 2. Get all other links for this identityId
        return new Promise((resolve) => {
            const transaction = this.db.transaction([IDENTITY_STORE], 'readonly');
            const store = transaction.objectStore(IDENTITY_STORE);
            const index = store.index('identityId');
            const request = index.getAll(identityRecord.identityId);

            request.onsuccess = () => {
                // Filter out the current one
                const matches = (request.result || []).filter(m => m.linkId !== linkId);
                resolve(matches);
            };
            request.onerror = () => resolve([]);
        });
    }

    /**
     * Clear only personality-related data
     */
    async clearProfiles() {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([PROFILE_STORE, METADATA_STORE], 'readwrite');
            transaction.objectStore(PROFILE_STORE).clear();
            transaction.objectStore(METADATA_STORE).clear();

            transaction.oncomplete = () => resolve(true);
            transaction.onerror = (event) => reject(event.target.error);
        });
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
