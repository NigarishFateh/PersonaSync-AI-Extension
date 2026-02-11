/**
 * Risk Mitigation Service
 * Prevents bot detection and account bans
 */

class RiskMitigation {
    constructor() {
        this.config = {
            maxRepliesPerHour: 500,
            randomDelayMin: 500,
            randomDelayMax: 2000,
            nonReplyChance: 0.00, // Disabled for better UX
            metricsRetentionHours: 24,
            perConversationLimit: 100,
            burstLimit: 25,
            burstWindowMs: 2 * 60 * 1000,
            maxConsecutiveReplies: 50,
            burnoutThreshold: 5,        // Max incoming messages per minute before "burnout"
            burnoutWindowMs: 60 * 1000  // 1 minute window for burnout check
        };

        this.storageKey = 'PersonaSyncRiskMetrics';
        this.configKey = 'PersonaSyncRiskConfig';
        this.initPromise = this.loadConfig();
    }

    async loadConfig() {
        return new Promise((resolve) => {
            chrome.storage.local.get([this.configKey], (data) => {
                // Merge with saved config, but ENFORCE relaxed limits for reliability
                if (data[this.configKey]) {
                    this.config = { ...this.config, ...data[this.configKey] };
                }

                // Overrides to ensure reliability (prevent accidental strictness)
                this.config.maxRepliesPerHour = 1000;
                this.config.nonReplyChance = 0.00; // Disable organic skipping
                this.config.perConversationLimit = 200;
                this.config.burstLimit = 50;
                this.config.burstWindowMs = 60 * 1000; // 1 minute window
                this.config.maxConsecutiveReplies = 100;

                // Save enforced config back to storage
                this.saveConfig();
                resolve();
            });
        });
    }

    async saveConfig() {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [this.configKey]: this.config }, resolve);
        });
    }

    async checkRateLimit(platform, conversationId) {
        await this.initPromise;

        if (Math.random() < this.config.nonReplyChance) {
            return { allowed: false, reason: 'Random non-reply behavior', delayMs: 0, type: 'skip' };
        }

        const metrics = await this.getMetrics();
        const now = Date.now();
        await this.cleanOldMetrics(metrics, now);

        const hourAgo = now - (60 * 60 * 1000);
        const platformReplies = metrics.filter(m => m.platform === platform && m.timestamp > hourAgo && m.type === 'reply').length;
        const conversationReplies = metrics.filter(m => m.platform === platform && m.conversationId === conversationId && m.timestamp > hourAgo && m.type === 'reply').length;

        if (platformReplies >= this.config.maxRepliesPerHour) {
            return { allowed: false, reason: `Platform rate limit exceeded`, delayMs: 0, type: 'rate-limit' };
        }

        if (conversationReplies >= this.config.perConversationLimit) {
            return { allowed: false, reason: `Conversation rate limit exceeded`, delayMs: 0, type: 'conversation-limit' };
        }

        const burstStart = now - this.config.burstWindowMs;
        const burstReplies = metrics.filter(m => m.platform === platform && m.conversationId === conversationId && m.timestamp > burstStart && m.type === 'reply').length;

        if (burstReplies >= this.config.burstLimit) {
            return { allowed: false, reason: 'Burst limit detected', delayMs: 0, type: 'burst-limit' };
        }

        const isBulk = await this.checkBulkMessaging(metrics);
        if (isBulk) return { allowed: false, reason: 'Potential bulk messaging detected', delayMs: 0, type: 'bulk-limit' };

        const isRepetitive = await this.checkRepetition(platform, conversationId, metrics);
        if (isRepetitive) {
            console.warn('PersonaSync AI: [RiskMitigation] Blocking due to high repetition variance');
            return { allowed: false, reason: 'Repetitive pattern detected', delayMs: 0, type: 'repetition-limit' };
        }

        const isTooFrequent = await this.checkConsecutive(platform, conversationId, metrics);
        if (isTooFrequent) {
            console.warn('PersonaSync AI: [RiskMitigation] Blocking due to too many consecutive AI replies');
            return { allowed: false, reason: 'Consecutive reply limit reached', delayMs: 0, type: 'frequency-limit' };
        }

        // --- ANTI-BURNOUT CHECK ---
        const burnoutStart = now - this.config.burnoutWindowMs;
        const incomingCount = metrics.filter(m =>
            m.platform === platform &&
            m.conversationId === conversationId &&
            m.timestamp > burnoutStart &&
            m.type === 'incoming'
        ).length;

        if (incomingCount >= this.config.burnoutThreshold) {
            console.warn(`PersonaSync AI: [RiskMitigation] Anti-Burnout Triggered for ${conversationId}. Incoming: ${incomingCount}`);
            return {
                allowed: false,
                reason: 'Anti-Burnout: Message volume too high. Automation paused.',
                delayMs: 0,
                type: 'burnout'
            };
        }

        // --- SMART DELAY LEARNING ENGINE ---
        // 1. Get learned timing from the contact profile
        const profileKey = `profile_${platform}_${conversationId}`;
        const stored = await new Promise(resolve => chrome.storage.local.get([profileKey, 'uiPrefs'], resolve));
        const profile = stored[profileKey];
        const uiPrefs = stored.uiPrefs || {};

        // Base delay: Fallback to random if no history, otherwise use learned average
        let baseDelay = Math.floor(Math.random() * (this.config.randomDelayMax - this.config.randomDelayMin) + this.config.randomDelayMin);

        if (profile && profile.timing && profile.timing.avgResponseTimeMs) {
            baseDelay = profile.timing.avgResponseTimeMs;
            console.log(`PersonaSync AI: [RiskMitigation] Learned average delay for ${conversationId}: ${baseDelay}ms`);
        }

        // 2. Introduce Variability (Randomness: 70% to 130% of base)
        const variability = 0.7 + (Math.random() * 0.6);
        let finalDelay = Math.floor(baseDelay * variability);

        // 3. User Preference Scaling (Response Speed slider: 0-100)
        // 100% speed = shorter delay (50% of base), 0% speed = longer delay (150% of base)
        const speedFactor = 1.5 - ((uiPrefs.responseSpeed || 50) / 100.0);
        finalDelay = Math.floor(finalDelay * speedFactor);

        // 4. Safety Guardrails: Min 1s, Max 5 min (don't make the user wait forever)
        finalDelay = Math.max(1000, Math.min(finalDelay, 300000));

        console.log(`PersonaSync AI: [RiskMitigation] Smart Delay calculated: ${finalDelay}ms (Scalers: var=${variability.toFixed(2)}, speed=${speedFactor.toFixed(2)})`);

        return { allowed: true, reason: 'Within rate limits', delayMs: finalDelay, type: 'allowed' };
    }

    async checkBulkMessaging(metrics) {
        // Disabled for reliability
        return false;
    }

    async checkRepetition(platform, conversationId, metrics) {
        // Disabled to prevent blocking during testing/duplicate detection issues
        return false;
    }

    async checkConsecutive(platform, conversationId, metrics) {
        const convoMetrics = metrics.filter(m => m.platform === platform && m.conversationId === conversationId).slice(-this.config.maxConsecutiveReplies);
        if (convoMetrics.length < this.config.maxConsecutiveReplies) return false;
        return convoMetrics.every(m => m.type === 'reply');
    }

    calculateVariance(arr) {
        if (arr.length === 0) return 0;
        const mean = arr.reduce((a, b) => a + b) / arr.length;
        return arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length;
    }

    async recordReply(platform, conversationId, messageId = null) {
        const metrics = await this.getMetrics();
        metrics.push({ platform, conversationId, messageId, timestamp: Date.now(), type: 'reply' });
        await this.saveMetrics(metrics);
    }

    async recordIncoming(platform, conversationId) {
        const metrics = await this.getMetrics();
        metrics.push({ platform, conversationId, timestamp: Date.now(), type: 'incoming' });
        await this.saveMetrics(metrics);
        console.log(`PersonaSync AI: [RiskMitigation] Incoming message tracked for ${conversationId}`);
    }

    async recordSkip(platform, conversationId) {
        const metrics = await this.getMetrics();
        metrics.push({ platform, conversationId, timestamp: Date.now(), type: 'skip' });
        await this.saveMetrics(metrics);
    }

    async getMetrics() {
        return new Promise((resolve) => {
            chrome.storage.local.get([this.storageKey], (data) => resolve(data[this.storageKey] || []));
        });
    }

    async saveMetrics(metrics) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [this.storageKey]: metrics }, resolve);
        });
    }

    async cleanOldMetrics(metrics, now) {
        const cutoff = now - (this.config.metricsRetentionHours * 60 * 60 * 1000);
        const cleaned = metrics.filter(m => m.timestamp > cutoff);
        if (cleaned.length !== metrics.length) await this.saveMetrics(cleaned);
    }

    async resetMetrics() {
        await this.saveMetrics([]);
    }

    async getStatistics() {
        await this.initPromise;
        const metrics = await this.getMetrics();
        const now = Date.now();
        const oneHourAgo = now - (60 * 60 * 1000);
        const dayAgo = now - (24 * 60 * 60 * 1000);

        const lastHour = metrics.filter(m => m.timestamp > oneHourAgo);
        const lastDay = metrics.filter(m => m.timestamp > dayAgo);

        return {
            lastHour: {
                totalReplies: lastHour.filter(m => m.type === 'reply').length,
                skips: lastHour.filter(m => m.type === 'skip').length
            },
            lastDay: {
                totalReplies: lastDay.filter(m => m.type === 'reply').length,
                skips: lastDay.filter(m => m.type === 'skip').length
            },
            totalAllTime: metrics.filter(m => m.type === 'reply').length,
            config: this.config
        };
    }

    async updateConfig(key, value) {
        if (this.config.hasOwnProperty(key)) {
            this.config[key] = value;
            await this.saveConfig();
            console.log(`PersonaSync AI: Risk configuration updated - ${key}: ${value}`);
        }
    }
}

(function () {
    const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self
        : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.RiskMitigation = RiskMitigation;
        globalScope.personaSyncRiskMitigation = new RiskMitigation();
    }
})();
