/**
 * Storage Lock Manager
 * Provides atomic operations for chrome.storage to prevent race conditions
 */

(function () {
    'use strict';

    class StorageLockManager {
        constructor() {
            this.locks = new Map();
            this.lockTimeout = 5000; // 5 seconds max lock duration
        }

        /**
         * Acquire a lock for a storage key
         */
        async acquire(key) {
            const lockId = `lock_${key}`;

            // Wait for existing lock to release
            while (this.locks.has(lockId)) {
                const lockInfo = this.locks.get(lockId);

                // Check for stale locks
                if (Date.now() - lockInfo.timestamp > this.lockTimeout) {
                    console.warn(`PersonaSync AI: Stale lock detected for ${key}, forcing release`);
                    this.locks.delete(lockId);
                    break;
                }

                // Wait a bit before retrying
                await new Promise(resolve => setTimeout(resolve, 50));
            }

            // Acquire lock
            this.locks.set(lockId, {
                timestamp: Date.now(),
                key: key
            });

            // Return release function
            return () => {
                this.locks.delete(lockId);
            };
        }

        /**
         * Execute a function with atomic storage access
         */
        async withLock(key, fn) {
            const release = await this.acquire(key);
            try {
                return await fn();
            } finally {
                release();
            }
        }

        /**
         * Atomic read-modify-write operation
         */
        async atomicUpdate(storageKey, updateFn) {
            return this.withLock(storageKey, async () => {
                // Read current value
                const data = await new Promise(resolve => {
                    chrome.storage.local.get([storageKey], resolve);
                });

                const currentValue = data[storageKey];

                // Apply update function
                const newValue = await updateFn(currentValue);

                // Write back
                await new Promise(resolve => {
                    chrome.storage.local.set({ [storageKey]: newValue }, resolve);
                });

                return newValue;
            });
        }

        /**
         * Clear all locks (for cleanup)
         */
        clearAll() {
            this.locks.clear();
        }
    }

    // Export to global scope
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncStorageLockManager = StorageLockManager;
        globalScope.personaSyncStorageLockManager = new StorageLockManager();
    }
})();
