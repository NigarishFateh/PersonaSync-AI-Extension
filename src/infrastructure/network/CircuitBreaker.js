/**
 * Circuit Breaker Pattern Implementation
 * Prevents cascading failures and implements intelligent fallback
 */

(function () {
    'use strict';

    class CircuitBreaker {
        constructor(options = {}) {
            this.failureThreshold = options.failureThreshold || 5;
            this.successThreshold = options.successThreshold || 2;
            this.timeout = options.timeout || 60000; // 1 minute
            this.halfOpenTimeout = options.halfOpenTimeout || 30000; // 30 seconds

            this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
            this.failureCount = 0;
            this.successCount = 0;
            this.lastFailureTime = 0;
            this.nextAttemptTime = 0;

            this.metrics = {
                totalCalls: 0,
                totalFailures: 0,
                totalSuccesses: 0,
                lastStateChange: Date.now()
            };
        }

        async execute(fn, fallback = null) {
            this.metrics.totalCalls++;

            // Check if circuit is OPEN
            if (this.state === 'OPEN') {
                if (Date.now() < this.nextAttemptTime) {
                    console.warn('PersonaSync AI: Circuit breaker is OPEN. Request blocked.');
                    if (fallback) return await fallback();
                    throw new Error('Circuit breaker is OPEN');
                }
                // Transition to HALF_OPEN
                this.state = 'HALF_OPEN';
                this.metrics.lastStateChange = Date.now();
                console.log('PersonaSync AI: Circuit breaker transitioning to HALF_OPEN');
            }

            try {
                const result = await fn();
                this.onSuccess();
                return result;
            } catch (error) {
                this.onFailure();
                if (fallback) {
                    console.log('PersonaSync AI: Circuit breaker executing fallback');
                    return await fallback();
                }
                throw error;
            }
        }

        onSuccess() {
            this.failureCount = 0;
            this.metrics.totalSuccesses++;

            if (this.state === 'HALF_OPEN') {
                this.successCount++;
                if (this.successCount >= this.successThreshold) {
                    this.state = 'CLOSED';
                    this.successCount = 0;
                    this.metrics.lastStateChange = Date.now();
                    console.log('PersonaSync AI: Circuit breaker CLOSED (recovered)');
                }
            }
        }

        onFailure() {
            this.failureCount++;
            this.lastFailureTime = Date.now();
            this.metrics.totalFailures++;

            if (this.state === 'HALF_OPEN') {
                this.tripCircuit();
            } else if (this.failureCount >= this.failureThreshold) {
                this.tripCircuit();
            }
        }

        tripCircuit() {
            this.state = 'OPEN';
            this.nextAttemptTime = Date.now() + this.timeout;
            this.successCount = 0;
            this.metrics.lastStateChange = Date.now();
            console.error(`PersonaSync AI: Circuit breaker OPENED after ${this.failureCount} failures`);
        }

        reset() {
            this.state = 'CLOSED';
            this.failureCount = 0;
            this.successCount = 0;
            this.lastFailureTime = 0;
            this.nextAttemptTime = 0;
            console.log('PersonaSync AI: Circuit breaker manually reset');
        }

        getState() {
            return {
                state: this.state,
                failureCount: this.failureCount,
                successCount: this.successCount,
                nextAttemptTime: this.nextAttemptTime,
                metrics: this.metrics
            };
        }
    }

    // Export to global scope
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.PersonaSyncCircuitBreaker = CircuitBreaker;
    }
})();
