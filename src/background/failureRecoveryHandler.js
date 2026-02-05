/**
 * Failure Recovery Handler
 * Prevents extension crashes, auto-disables on errors, logs diagnostics
 * 
 * Features:
 * - Error boundary wrapping for all critical operations
 * - Auto-disable feature on repeated failures
 * - Local diagnostic logging
 * - Graceful fallback mechanisms
 * - Browser isolation (never crashes host)
 */

class FailureRecoveryHandler {
  constructor() {
    this.errorLog = [];
    this.disabledFeatures = new Set();
    this.featureErrorCount = {};
    this.maxErrorsBeforeDisable = 5;
    this.logStorageKey = 'PersonaSyncErrorLog';
    this.configStorageKey = 'PersonaSyncRecoveryConfig';

    this.initializeErrorHandlers();
    this.loadRecoveryConfig();
  }

  /**
   * Initialize global error handlers
   */
  initializeErrorHandlers() {
    // Catch unhandled promise rejections
    if (typeof window !== 'undefined') {
      window.addEventListener('unhandledrejection', (event) => {
        this.logError('unhandledRejection', event.reason, true);
        event.preventDefault(); // Prevent crash
      });

      // Catch global errors
      window.addEventListener('error', (event) => {
        this.logError('globalError', event.error, true);
        return true; // Prevent default error handling
      });
    }

    // Service worker error handling
    if (typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope') {
      self.addEventListener('unhandledrejection', (event) => {
        this.logError('swUnhandledRejection', event.reason, true);
        event.preventDefault();
      });
    }
  }

  /**
   * Wrap function with error handling
   * @param {Function} fn - Function to wrap
   * @param {string} featureName - Name of feature for tracking
   * @param {boolean} rethrow - Whether to rethrow error
   */
  wrap(fn, featureName = 'unknown', rethrow = false) {
    return async (...args) => {
      try {
        // Check if feature is disabled
        if (this.isFeatureDisabled(featureName)) {
          return null;
        }

        // Execute function
        return await fn(...args);
      } catch (error) {
        this.handleFeatureError(featureName, error, rethrow);
        return null;
      }
    };
  }

  /**
   * Wrap synchronous function
   */
  wrapSync(fn, featureName = 'unknown', rethrow = false) {
    return (...args) => {
      try {
        if (this.isFeatureDisabled(featureName)) {
          return null;
        }
        return fn(...args);
      } catch (error) {
        this.handleFeatureError(featureName, error, rethrow);
        return null;
      }
    };
  }

  /**
   * Handle feature errors with auto-disable
   */
  handleFeatureError(featureName, error, rethrow = false) {
    // Increment error count
    if (!this.featureErrorCount[featureName]) {
      this.featureErrorCount[featureName] = 0;
    }
    this.featureErrorCount[featureName]++;

    // Log error
    this.logError(featureName, error, false);

    // Auto-disable feature if too many errors
    if (this.featureErrorCount[featureName] >= this.maxErrorsBeforeDisable) {
      this.disableFeature(featureName);
      this.logError(
        `autoDisable-${featureName}`,
        `Feature auto-disabled after ${this.maxErrorsBeforeDisable} errors`,
        true
      );
    }

    // Optionally rethrow
    if (rethrow) {
      throw error;
    }
  }

  /**
   * Disable feature
   */
  disableFeature(featureName) {
    this.disabledFeatures.add(featureName);
    this.saveRecoveryConfig();
  }

  /**
   * Enable feature
   */
  enableFeature(featureName) {
    this.disabledFeatures.delete(featureName);
    this.featureErrorCount[featureName] = 0;
    this.saveRecoveryConfig();
  }

  /**
   * Check if feature is disabled
   */
  isFeatureDisabled(featureName) {
    return this.disabledFeatures.has(featureName);
  }

  /**
   * Log error with timestamp and context
   */
  logError(component, error, isCritical = false) {
    const timestamp = new Date().toISOString();
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : 'No stack trace';

    // FILTER: If it's a global error, check if it's likely from our extension
    if (component === 'globalError' || component === 'unhandledRejection') {
      // Ignore extension context invalidated - it's a normal lifecycle event on reload
      if (errorMessage.includes('Extension context invalidated')) {
        return;
      }

      const isOurError = errorStack.includes('chrome-extension://') ||
        errorMessage.includes('PersonaSync') ||
        (error && error.filename && error.filename.includes('chrome-extension://'));

      if (!isOurError) {
        // Log as debug but don't count as critical error for our health check
        console.debug(`[PersonaSync Bypass] External error ignored: ${errorMessage}`);
        return;
      }
    }

    const logEntry = {
      timestamp,
      component,
      message: errorMessage,
      stack: errorStack,
      critical: isCritical,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'service-worker',
      url: typeof window !== 'undefined' ? window.location.href : 'service-worker'
    };

    this.errorLog.push(logEntry);

    // Keep only last 100 errors in memory
    if (this.errorLog.length > 100) {
      this.errorLog.shift();
    }

    // Save to storage
    this.saveErrorLog();

    // Console log for debugging
    if (isCritical) {
      console.error(`[PersonaSync Critical] ${component}:`, errorMessage);
    } else {
      console.warn(`[PersonaSync] ${component}:`, errorMessage);
    }
  }

  /**
   * Get error statistics
   */
  getErrorStats() {
    const stats = {
      totalErrors: this.errorLog.length,
      criticalErrors: this.errorLog.filter(e => e.critical).length,
      byComponent: {},
      disabledFeatures: Array.from(this.disabledFeatures),
      recentErrors: this.errorLog.slice(-10)
    };

    // Group by component
    this.errorLog.forEach(log => {
      if (!stats.byComponent[log.component]) {
        stats.byComponent[log.component] = 0;
      }
      stats.byComponent[log.component]++;
    });

    return stats;
  }

  /**
   * Clear error log
   */
  clearErrorLog() {
    this.errorLog = [];
    this.featureErrorCount = {};
    this.disabledFeatures.clear();
    this.saveErrorLog();
    this.saveRecoveryConfig();
  }

  /**
   * Reset all recovery settings
   */
  resetRecovery() {
    this.clearErrorLog();
    this.disabledFeatures.clear();
    this.featureErrorCount = {};

    const globalScope = typeof window !== 'undefined' ? window :
      typeof self !== 'undefined' ? self : globalThis;
    if (globalScope && globalScope.localStorage) {
      globalScope.localStorage.removeItem(this.logStorageKey);
      globalScope.localStorage.removeItem(this.configStorageKey);
    }
  }

  /**
   * Save error log to local storage
   */
  async saveErrorLog() {
    try {
      const globalScope = typeof window !== 'undefined' ? window :
        typeof self !== 'undefined' ? self : globalThis;

      if (globalScope && globalScope.localStorage) {
        globalScope.localStorage.setItem(this.logStorageKey, JSON.stringify(this.errorLog));
      } else {
        await chrome.storage.local.set({ [this.logStorageKey]: this.errorLog });
      }
    } catch (e) {
      console.error('Failed to save error log:', e);
    }
  }

  /**
   * Load error log from storage
   */
  async loadErrorLog() {
    try {
      const globalScope = typeof window !== 'undefined' ? window :
        typeof self !== 'undefined' ? self : globalThis;

      if (globalScope && globalScope.localStorage) {
        const stored = globalScope.localStorage.getItem(this.logStorageKey);
        if (stored) {
          this.errorLog = JSON.parse(stored);
        }
      } else {
        const data = await chrome.storage.local.get([this.logStorageKey]);
        if (data[this.logStorageKey]) {
          this.errorLog = data[this.logStorageKey];
        }
      }
    } catch (e) {
      console.error('Failed to load error log:', e);
    }
  }

  /**
   * Save recovery configuration
   */
  saveRecoveryConfig() {
    try {
      const config = {
        disabledFeatures: Array.from(this.disabledFeatures),
        errorCounts: this.featureErrorCount,
        timestamp: new Date().toISOString()
      };
      const globalScope = typeof window !== 'undefined' ? window :
        typeof self !== 'undefined' ? self : globalThis;
      if (globalScope && globalScope.localStorage) {
        globalScope.localStorage.setItem(this.configStorageKey, JSON.stringify(config));
      }
    } catch (e) {
      console.error('Failed to save recovery config:', e);
    }
  }

  /**
   * Load recovery configuration
   */
  loadRecoveryConfig() {
    try {
      const globalScope = typeof window !== 'undefined' ? window :
        typeof self !== 'undefined' ? self : globalThis;
      if (globalScope && globalScope.localStorage) {
        const stored = globalScope.localStorage.getItem(this.configStorageKey);
        if (stored) {
          const config = JSON.parse(stored);
          this.disabledFeatures = new Set(config.disabledFeatures || []);
          this.featureErrorCount = config.errorCounts || {};
        }
      }
    } catch (e) {
      console.error('Failed to load recovery config:', e);
    }
  }

  /**
   * Export diagnostics for debugging
   */
  exportDiagnostics() {
    return {
      timestamp: new Date().toISOString(),
      stats: this.getErrorStats(),
      recentLogs: this.errorLog.slice(-50),
      disabledFeatures: Array.from(this.disabledFeatures),
      featureErrors: this.featureErrorCount
    };
  }

  /**
   * Export as JSON file
   */
  exportJSON() {
    try {
      const diagnostics = this.exportDiagnostics();
      const json = JSON.stringify(diagnostics, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `diagnostics-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      return a.download;
    } catch (e) {
      console.error('Failed to export diagnostics:', e);
      return null;
    }
  }

  /**
   * Print diagnostics to console
   */
  printDiagnostics() {
    const stats = this.getErrorStats();
    console.log('\n=== PersonaSync Diagnostics ===');
    console.log(`Total Errors: ${stats.totalErrors}`);
    console.log(`Critical Errors: ${stats.criticalErrors}`);
    console.log(`Disabled Features: ${stats.disabledFeatures.join(', ') || 'None'}`);
    console.log('\nErrors by Component:');
    Object.entries(stats.byComponent).forEach(([comp, count]) => {
      console.log(`  ${comp}: ${count}`);
    });
    console.log('\nRecent Errors:');
    stats.recentErrors.forEach(err => {
      console.log(`  [${err.timestamp}] ${err.component}: ${err.message}`);
    });
    console.log('================================\n');
  }
}

// ============================================================================
// DOM ERROR BOUNDARY
// ============================================================================

class DOMErrorBoundary {
  constructor() {
    this.handler = new FailureRecoveryHandler();
  }

  /**
   * Safe DOM query wrapper
   */
  querySelector(selector, context = document) {
    return this.handler.wrapSync(
      () => {
        if (!context) return null;
        return context.querySelector(selector);
      },
      `querySelector-${selector}`,
      false
    )();
  }

  /**
   * Safe DOM query all wrapper
   */
  querySelectorAll(selector, context = document) {
    return this.handler.wrapSync(
      () => {
        if (!context) return [];
        return Array.from(context.querySelectorAll(selector));
      },
      `querySelectorAll-${selector}`,
      false
    )() || [];
  }

  /**
   * Safe DOM event listener
   */
  addEventListener(element, event, handler, options = {}) {
    if (!element) return false;

    const wrappedHandler = this.handler.wrapSync(
      handler,
      `event-${event}`,
      false
    );

    try {
      element.addEventListener(event, wrappedHandler, options);
      return true;
    } catch (e) {
      this.handler.logError(`addEventListener-${event}`, e, false);
      return false;
    }
  }

  /**
   * Safe DOM mutation observer
   */
  observeDOM(element, callback, options = {}) {
    if (!element || !('MutationObserver' in window)) return null;

    const wrappedCallback = this.handler.wrapSync(callback, 'mutationObserver', false);

    try {
      const observer = new MutationObserver(wrappedCallback);
      observer.observe(element, options);
      return observer;
    } catch (e) {
      this.handler.logError('mutationObserver', e, false);
      return null;
    }
  }

  /**
   * Safe DOM modification
   */
  setContent(element, content, isHTML = false) {
    if (!element) return false;

    try {
      if (isHTML) {
        element.innerHTML = content;
      } else {
        element.textContent = content;
      }
      return true;
    } catch (e) {
      this.handler.logError('setContent', e, false);
      return false;
    }
  }

  /**
   * Safe attribute modification
   */
  setAttribute(element, attr, value) {
    if (!element) return false;

    try {
      element.setAttribute(attr, value);
      return true;
    } catch (e) {
      this.handler.logError(`setAttribute-${attr}`, e, false);
      return false;
    }
  }
}

// ============================================================================
// GLOBAL INSTANCE
// ============================================================================

// Create global instance
const globalScope = typeof self !== 'undefined' && self.constructor.name === 'ServiceWorkerGlobalScope'
  ? self
  : (typeof window !== 'undefined' ? window : globalThis);

if (globalScope && !globalScope.PersonaSyncRecoveryHandler) {
  globalScope.PersonaSyncRecoveryHandler = new FailureRecoveryHandler();
  globalScope.PersonaSyncDOMBoundary = new DOMErrorBoundary();
}

// ============================================================================
// GLOBAL CONSOLE FUNCTIONS
// ============================================================================

function showDiagnostics() {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    globalScope.PersonaSyncRecoveryHandler.printDiagnostics();
  }
}

function exportErrorDiagnostics() {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    return globalScope.PersonaSyncRecoveryHandler.exportJSON();
  }
}

function resetErrorRecovery() {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    globalScope.PersonaSyncRecoveryHandler.resetRecovery();
    console.log('✓ Recovery system reset');
  }
}

function getErrorStats() {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    return globalScope.PersonaSyncRecoveryHandler.getErrorStats();
  }
}

function disableFeature(featureName) {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    globalScope.PersonaSyncRecoveryHandler.disableFeature(featureName);
    console.log(`✓ Feature disabled: ${featureName}`);
  }
}

function enableFeature(featureName) {
  if (globalScope && globalScope.PersonaSyncRecoveryHandler) {
    globalScope.PersonaSyncRecoveryHandler.enableFeature(featureName);
    console.log(`✓ Feature enabled: ${featureName}`);
  }
}
