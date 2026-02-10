/**
 * Risk Mitigation Service
 * Prevents bot detection and account bans
 */

class RiskMitigation {
    constructor() {
        this.config = {
            maxRepliesPerHour: 100,
            randomDelayMin: 500,
            randomDelayMax: 2000,
            nonReplyChance: 0.02,
            metricsRetentionHours: 24,
            perConversationLimit: 50,
            burstLimit: 8,
            burstWindowMs: 5 * 60 * 1000,
            maxConsecutiveReplies: 20
        };

        this.storageKey = 'PersonaSyncRiskMetrics';
        this.configKey = 'PersonaSyncRiskConfig';
        this.initPromise = this.loadConfig();
    }

    async loadConfig() {
        return new Promise((resolve) => {
            chrome.storage.local.get([this.configKey], (data) => {
                if (data[this.configKey]) {
                    this.config = { ...this.config, ...data[this.configKey] };
                    const u = {};
                    if (this.config.maxRepliesPerHour <= 20) u.maxRepliesPerHour = 100;
                    if (this.config.nonReplyChance >= 0.1) u.nonReplyChance = 0.02;
                    if (this.config.perConversationLimit <= 15) u.perConversationLimit = 50;
                    if (this.config.maxConsecutiveReplies <= 5) u.maxConsecutiveReplies = 20;
                    if (Object.keys(u).length) {
                        this.config = { ...this.config, ...u };
                        this.saveConfig();
                    }
                }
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

        const delayMs = Math.floor(Math.random() * (this.config.randomDelayMax - this.config.randomDelayMin) + this.config.randomDelayMin);
        console.log(`PersonaSync AI: [RiskMitigation] Check passed. Will proceed with ${delayMs}ms delay.`);
        return { allowed: true, reason: 'Within rate limits', delayMs, type: 'allowed' };
    }

    async checkBulkMessaging(metrics) {
        const now = Date.now();
        const oneMinuteAgo = now - 60000;
        const recentConvos = new Set(metrics.filter(m => m.timestamp > oneMinuteAgo && m.type === 'reply').map(m => `${m.platform}:${m.conversationId}`));
        return recentConvos.size >= 3;
    }

    async checkRepetition(platform, conversationId, metrics) {
        const recentReplies = metrics.filter(m => m.platform === platform && m.conversationId === conversationId && m.type === 'reply').slice(-3);
        if (recentReplies.length < 3) return false;

        const intervals = [];
        for (let i = 1; i < recentReplies.length; i++) {
            intervals.push(recentReplies[i].timestamp - recentReplies[i - 1].timestamp);
        }

        const variance = this.calculateVariance(intervals);
        return variance < 500;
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
