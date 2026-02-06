/**
 * Risk Mitigation Service
 * 
 * Prevents bot detection and account bans by:
 * - Rate limiting replies per hour per platform
 * - Adding random delays between replies
 * - Randomly skipping some replies (non-reply behavior)
 * - Tracking metrics per conversation and platform
 */

class RiskMitigationService {
  constructor() {
    this.config = {
      maxRepliesPerHour: 20,  // Max replies per hour per platform
      randomDelayMin: 2000,   // Min delay in ms (2 seconds)
      randomDelayMax: 8000,   // Max delay in ms (8 seconds)
      nonReplyChance: 0.1,    // 10% chance to skip a reply
      metricsRetentionHours: 24, // Keep metrics for 24 hours
      perConversationLimit: 5,    // Max 5 replies per conversation per hour
      burstLimit: 3,             // Max replies in a short time frame (burst)
      burstWindowMs: 5 * 60 * 1000 // 5 minutes burst window
    };

    this.storageKey = 'PersonaSyncRiskMetrics';
    this.configKey = 'PersonaSyncRiskConfig';
    this.initPromise = this.loadConfig();
  }

  /**
   * Load configuration from chrome.storage.local
   */
  async loadConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get([this.configKey], (data) => {
        if (data[this.configKey]) {
          this.config = { ...this.config, ...data[this.configKey] };
        }
        resolve();
      });
    });
  }

  /**
   * Save configuration to storage
   */
  async saveConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [this.configKey]: this.config }, resolve);
    });
  }

  /**
   * Check if a reply can be sent based on rate limits
   * @param {string} platform - Platform name (whatsapp, discord, etc)
   * @param {string} conversationId - Conversation/room ID
   * @returns {Promise<{allowed: boolean, reason: string, delayMs: number}>}
   */
  async checkRateLimit(platform, conversationId) {
    await this.initPromise;

    // Check if this is a skip reply
    if (Math.random() < this.config.nonReplyChance) {
      return {
        allowed: false,
        reason: 'Random non-reply behavior (simulating human)',
        delayMs: 0,
        type: 'skip'
      };
    }

    const metrics = await this.getMetrics();
    const now = Date.now();

    // Clean old metrics
    await this.cleanOldMetrics(metrics, now);

    // Get hour window start
    const hourAgo = now - (60 * 60 * 1000);

    // Count platform-wide replies in last hour
    const platformReplies = metrics.filter(m =>
      m.platform === platform &&
      m.timestamp > hourAgo &&
      m.type === 'reply'
    ).length;

    // Count conversation-specific replies in last hour
    const conversationReplies = metrics.filter(m =>
      m.platform === platform &&
      m.conversationId === conversationId &&
      m.timestamp > hourAgo &&
      m.type === 'reply'
    ).length;

    // Check platform-wide limit
    if (platformReplies >= this.config.maxRepliesPerHour) {
      return {
        allowed: false,
        reason: `Platform rate limit exceeded (${platformReplies}/${this.config.maxRepliesPerHour} per hour)`,
        delayMs: 0,
        type: 'rate-limit'
      };
    }

    // Check per-conversation limit
    if (conversationReplies >= this.config.perConversationLimit) {
      return {
        allowed: false,
        reason: `Conversation rate limit exceeded (${conversationReplies}/${this.config.perConversationLimit} per hour)`,
        delayMs: 0,
        type: 'conversation-limit'
      };
    }

    // Check for Bursts (Too many replies in a very short window)
    const burstStart = now - this.config.burstWindowMs;
    const burstReplies = metrics.filter(m =>
      m.platform === platform &&
      m.conversationId === conversationId &&
      m.timestamp > burstStart &&
      m.type === 'reply'
    ).length;

    if (burstReplies >= this.config.burstLimit) {
      return {
        allowed: false,
        reason: 'Burst limit detected (too many rapid replies)',
        delayMs: 0,
        type: 'burst-limit'
      };
    }

    // Check for Bulk Messaging (Safety protection)
    const isBulk = await this.checkBulkMessaging(metrics);
    if (isBulk) {
      return {
        allowed: false,
        reason: 'Potential bulk messaging detected. Operation suspended for safety.',
        delayMs: 0,
        type: 'bulk-limit'
      };
    }

    // Check for Repetition (Anti-pattern detection)
    const isRepetitive = await this.checkRepetition(platform, conversationId, metrics);
    if (isRepetitive) {
      return {
        allowed: false,
        reason: 'Repetitive pattern detected (anti-bot protection)',
        delayMs: 0,
        type: 'repetition-limit'
      };
    }

    // Calculate random delay
    const delayMs = Math.floor(
      Math.random() * (this.config.randomDelayMax - this.config.randomDelayMin) +
      this.config.randomDelayMin
    );

    return {
      allowed: true,
      reason: 'Within rate limits',
      delayMs,
      type: 'allowed'
    };
  }

  /**
   * Detect if AI is sending messages to multiple people at once (Bulk behavior)
   */
  async checkBulkMessaging(metrics) {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    // Get unique conversation IDs from the last minute
    const recentConvos = new Set(
      metrics.filter(m => m.timestamp > oneMinuteAgo && m.type === 'reply')
        .map(m => `${m.platform}:${m.conversationId}`)
    );

    return recentConvos.size >= 3; // Block if talking to 3+ different people simultaneously
  }

  /**
   * Check if recent replies are too similar (bot-like repetition)
   */
  async checkRepetition(platform, conversationId, metrics) {
    const recentReplies = metrics.filter(m =>
      m.platform === platform &&
      m.conversationId === conversationId &&
      m.type === 'reply'
    ).slice(-3); // Check last 3 replies

    if (recentReplies.length < 3) return false;

    // We don't store plain text in metrics for privacy, 
    // but we can store message hashes or rely on background engine
    // For now, check if they happened too precisely at the same intervals
    const intervals = [];
    for (let i = 1; i < recentReplies.length; i++) {
      intervals.push(recentReplies[i].timestamp - recentReplies[i - 1].timestamp);
    }

    const variance = this.calculateVariance(intervals);
    if (variance < 500) return true; // Too consistent timing!

    return false;
  }

  calculateVariance(arr) {
    if (arr.length === 0) return 0;
    const mean = arr.reduce((a, b) => a + b) / arr.length;
    return arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length;
  }

  /**
   * Record a reply was sent
   * @param {string} platform - Platform name
   * @param {string} conversationId - Conversation ID
   * @param {string} messageId - Optional message ID
   */
  async recordReply(platform, conversationId, messageId = null) {
    const metrics = await this.getMetrics();

    metrics.push({
      platform,
      conversationId,
      messageId,
      timestamp: Date.now(),
      type: 'reply'
    });

    await this.saveMetrics(metrics);
  }

  /**
   * Record a skipped reply
   * @param {string} platform - Platform name
   * @param {string} conversationId - Conversation ID
   */
  async recordSkip(platform, conversationId) {
    const metrics = await this.getMetrics();

    metrics.push({
      platform,
      conversationId,
      timestamp: Date.now(),
      type: 'skip'
    });

    await this.saveMetrics(metrics);
  }

  /**
   * Get current metrics
   */
  async getMetrics() {
    return new Promise((resolve) => {
      chrome.storage.local.get([this.storageKey], (data) => {
        resolve(data[this.storageKey] || []);
      });
    });
  }

  /**
   * Save metrics to storage
   */
  async saveMetrics(metrics) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [this.storageKey]: metrics }, resolve);
    });
  }

  /**
   * Clean metrics older than retention period
   */
  async cleanOldMetrics(metrics, now) {
    const cutoff = now - (this.config.metricsRetentionHours * 60 * 60 * 1000);
    const cleaned = metrics.filter(m => m.timestamp > cutoff);

    if (cleaned.length !== metrics.length) {
      await this.saveMetrics(cleaned);
    }
  }

  /**
   * Get risk mitigation statistics
   */
  async getStatistics() {
    const metrics = await this.getMetrics();
    const now = Date.now();
    const hourAgo = now - (60 * 60 * 1000);
    const recentMetrics = metrics.filter(m => m.timestamp > hourAgo);

    // Group by platform
    const byPlatform = {};
    const platforms = [...new Set(recentMetrics.map(m => m.platform))];

    platforms.forEach(platform => {
      const platformMetrics = recentMetrics.filter(m => m.platform === platform);
      byPlatform[platform] = {
        repliesSent: platformMetrics.filter(m => m.type === 'reply').length,
        skipped: platformMetrics.filter(m => m.type === 'skip').length,
        total: platformMetrics.length,
        riskLevel: this.calculateRiskLevel(platformMetrics)
      };
    });

    return {
      lastHour: {
        totalReplies: recentMetrics.filter(m => m.type === 'reply').length,
        totalSkipped: recentMetrics.filter(m => m.type === 'skip').length,
        byPlatform
      },
      config: this.config,
      timestamp: now
    };
  }

  /**
   * Calculate risk level based on activity
   */
  calculateRiskLevel(metrics) {
    const replies = metrics.filter(m => m.type === 'reply').length;
    const ratio = replies / this.config.maxRepliesPerHour;

    if (ratio >= 0.9) return 'HIGH';
    if (ratio >= 0.7) return 'MEDIUM';
    if (ratio >= 0.4) return 'LOW';
    return 'VERY LOW';
  }

  /**
   * Update configuration setting
   */
  async updateConfig(key, value) {
    if (!(key in this.config)) {
      throw new Error(`Unknown config key: ${key}`);
    }

    this.config[key] = value;
    await this.saveConfig();

    console.log(`PersonaSync AI Risk Config: ${key} = ${value}`);
  }

  /**
   * Reset metrics (clear all tracking data)
   */
  async resetMetrics() {
    return new Promise((resolve) => {
      chrome.storage.local.remove(this.storageKey, resolve);
    });
  }

  /**
   * Get metrics for specific platform
   */
  async getPlatformMetrics(platform) {
    const metrics = await this.getMetrics();
    const now = Date.now();
    const hourAgo = now - (60 * 60 * 1000);

    const platformMetrics = metrics.filter(m =>
      m.platform === platform &&
      m.timestamp > hourAgo
    );

    // Group by conversation
    const byConversation = {};
    platformMetrics.forEach(m => {
      if (!byConversation[m.conversationId]) {
        byConversation[m.conversationId] = {
          replies: 0,
          skips: 0,
          lastActivity: 0
        };
      }
      if (m.type === 'reply') {
        byConversation[m.conversationId].replies++;
      } else {
        byConversation[m.conversationId].skips++;
      }
      byConversation[m.conversationId].lastActivity = m.timestamp;
    });

    return {
      platform,
      totalReplies: platformMetrics.filter(m => m.type === 'reply').length,
      totalSkipped: platformMetrics.filter(m => m.type === 'skip').length,
      conversationCount: Object.keys(byConversation).length,
      byConversation,
      riskLevel: this.calculateRiskLevel(platformMetrics)
    };
  }

  /**
   * Get human-like activity pattern
   * Returns true if this moment looks like natural human behavior
   */
  async isHumanLikeTime() {
    // Could integrate with PersonalityEngine to match conversation patterns
    // For now, return true (relies on random delays)
    return true;
  }
}

// Create global instance for service worker or content script context
(function () {
  const globalScope = (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope')
    ? self
    : (typeof window !== 'undefined' ? window : globalThis);

  if (globalScope && !globalScope.PersonaSyncRiskMitigationService) {
    globalScope.PersonaSyncRiskMitigationService = RiskMitigationService;
    globalScope.personaSyncRiskMitigation = new RiskMitigationService();
    console.log('PersonaSync AI: Risk Mitigation Service initialized');
  }
})();

// Export for Node/module contexts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RiskMitigationService;
}
