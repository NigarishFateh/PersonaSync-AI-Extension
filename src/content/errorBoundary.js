/**
 * Content Script Error Boundary
 * Wraps all content script operations with error handling
 */

// Initialize error boundary
const errorBoundary = window.PersonaSyncDOMBoundary || null;
const recoveryHandler = window.PersonaSyncRecoveryHandler || null;

/**
 * Safe platform detector wrapper
 */
class SafePlatformDetector {
  constructor() {
    this.detector = null;
  }

  async initialize() {
    try {
      if (window.PersonaSyncPlatformDetector) {
        this.detector = new window.PersonaSyncPlatformDetector();
      }
    } catch (e) {
      console.error('Failed to initialize platform detector:', e);
    }
  }

  async detectPlatform() {
    try {
      if (!this.detector) return null;
      return await this.detector.detectPlatform();
    } catch (e) {
      recoveryHandler?.logError('detectPlatform', e, false);
      return null;
    }
  }
}

/**
 * Safe message observer wrapper
 */
class SafeMessageObserver {
  constructor() {
    this.observer = null;
  }

  async initialize() {
    try {
      if (window.PersonaSyncMessageObserver) {
        this.observer = new window.PersonaSyncMessageObserver();
      }
    } catch (e) {
      console.error('Failed to initialize message observer:', e);
    }
  }

  async startObserving() {
    try {
      if (!this.observer) return false;
      return await this.observer.startObserving();
    } catch (e) {
      recoveryHandler?.logError('startObserving', e, false);
      return false;
    }
  }

  async stopObserving() {
    try {
      if (!this.observer) return false;
      return await this.observer.stopObserving();
    } catch (e) {
      recoveryHandler?.logError('stopObserving', e, false);
      return false;
    }
  }
}

/**
 * Safe approval service wrapper
 */
class SafeApprovalService {
  constructor() {
    this.service = null;
  }

  async initialize() {
    try {
      if (window.PersonaSyncApprovalService) {
        this.service = new window.PersonaSyncApprovalService();
      }
    } catch (e) {
      console.error('Failed to initialize approval service:', e);
    }
  }

  async requestApproval(messageData) {
    try {
      if (!this.service) return null;
      return await this.service.requestApproval(messageData);
    } catch (e) {
      recoveryHandler?.logError('requestApproval', e, false);
      return null;
    }
  }
}

/**
 * Main content script handler with error boundaries
 */
class ContentScriptErrorBoundary {
  constructor() {
    this.initialized = false;
    this.platformDetector = new SafePlatformDetector();
    this.messageObserver = new SafeMessageObserver();
    this.approvalService = new SafeApprovalService();
  }

  async initialize() {
    try {
      console.log('[PersonaSync] Initializing content script with error boundaries');

      // Initialize platform detector
      await this.platformDetector.initialize();

      // Initialize message observer
      await this.messageObserver.initialize();

      // Initialize approval service
      await this.approvalService.initialize();

      // Detect platform
      const platform = await this.platformDetector.detectPlatform();
      if (!platform) {
        console.warn('[PersonaSync] Platform not detected');
      }

      // Start observing
      const observing = await this.messageObserver.startObserving();
      if (!observing) {
        console.warn('[PersonaSync] Failed to start observing');
      }

      this.initialized = true;
      console.log('[PersonaSync] Content script initialized successfully');
    } catch (e) {
      recoveryHandler?.logError('contentScriptInit', e, true);
      this.gracefulShutdown();
    }
  }

  /**
   * Graceful shutdown on critical error
   */
  async gracefulShutdown() {
    try {
      console.warn('[PersonaSync] Initiating graceful shutdown');
      await this.messageObserver.stopObserving();
      this.initialized = false;
    } catch (e) {
      console.error('[PersonaSync] Error during shutdown:', e);
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const stats = recoveryHandler?.getErrorStats();
      
      if (stats && stats.disabledFeatures.length > 0) {
        console.warn('[PersonaSync] Disabled features:', stats.disabledFeatures);
      }

      if (stats && stats.criticalErrors > 0) {
        console.warn('[PersonaSync] Critical errors detected:', stats.criticalErrors);
      }

      return stats;
    } catch (e) {
      console.error('[PersonaSync] Health check failed:', e);
      return null;
    }
  }
}

// ============================================================================
// INITIALIZE CONTENT SCRIPT WITH ERROR BOUNDARIES
// ============================================================================

// Wait for recovery handler to be available
let retries = 0;
const maxRetries = 10;

async function initializeWithErrorBoundary() {
  if (!window.PersonaSyncRecoveryHandler && retries < maxRetries) {
    retries++;
    setTimeout(initializeWithErrorBoundary, 100);
    return;
  }

  if (!window.PersonaSyncRecoveryHandler) {
    console.error('[PersonaSync] Recovery handler not available');
    return;
  }

  try {
    const boundary = new ContentScriptErrorBoundary();
    window.PersonaSyncContentBoundary = boundary;
    await boundary.initialize();

    // Run health check periodically
    setInterval(() => {
      boundary.healthCheck().catch(e => console.error('Health check error:', e));
    }, 30000); // Every 30 seconds
  } catch (e) {
    console.error('[PersonaSync] Failed to initialize error boundary:', e);
  }
}

// Start initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeWithErrorBoundary);
} else {
  initializeWithErrorBoundary();
}

// Emergency recovery: If content script crashes, notify background
window.addEventListener('beforeunload', () => {
  try {
    chrome.runtime.sendMessage({
      action: 'CONTENT_SCRIPT_UNLOAD'
    }).catch(e => {
      // Extension context invalidated, expected
    });
  } catch (e) {
    // Ignore errors during unload
  }
});
