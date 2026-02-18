/**
 * PersonaSync AI - Global Error Boundary
 * Prevents popup UI from collapsing on runtime errors
 */

class PopupErrorBoundary {
    constructor() {
        this.errorCount = 0;
        this.maxErrors = 5;
        this.setupGlobalHandlers();
    }

    setupGlobalHandlers() {
        // Catch all unhandled errors
        window.addEventListener('error', (event) => {
            this.handleError(event.error || new Error(event.message), event.filename, event.lineno);
            event.preventDefault(); // Prevent default browser error handling
        });

        // Catch all unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError(event.reason, 'Promise', 0);
            event.preventDefault();
        });

        // Wrap console.error to catch logged errors
        const originalError = console.error;
        console.error = (...args) => {
            originalError.apply(console, args);
            if (args[0] instanceof Error) {
                this.handleError(args[0], 'Console', 0);
            }
        };
    }

    handleError(error, source, line) {
        this.errorCount++;

        console.error('[PersonaSync Error Boundary]', {
            error,
            source,
            line,
            count: this.errorCount,
            timestamp: new Date().toISOString()
        });

        // Store error for debugging
        this.storeError(error, source, line);

        // Show crash panel if too many errors
        if (this.errorCount >= this.maxErrors) {
            this.showCrashPanel();
        } else {
            this.showErrorNotification(error);
        }
    }

    storeError(error, source, line) {
        try {
            const errorLog = {
                message: error?.message || String(error),
                stack: error?.stack || '',
                source,
                line,
                timestamp: Date.now(),
                userAgent: navigator.userAgent
            };

            chrome.storage.local.get(['PersonaSyncErrorLog'], (result) => {
                const log = result.PersonaSyncErrorLog || [];
                log.push(errorLog);

                // Keep only last 20 errors
                if (log.length > 20) log.shift();

                chrome.storage.local.set({ PersonaSyncErrorLog: log });
            });
        } catch (e) {
            console.error('Failed to store error:', e);
        }
    }

    showErrorNotification(error) {
        const container = document.querySelector('.notification-container') || this.createNotificationContainer();

        const notification = document.createElement('div');
        notification.className = 'notification notification-error';
        notification.innerHTML = `
            <span class="notification-message">
                ⚠️ Non-critical error caught: ${this.sanitizeMessage(error?.message || 'Unknown error')}
            </span>
        `;

        container.appendChild(notification);

        setTimeout(() => notification.classList.add('show'), 10);
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }

    createNotificationContainer() {
        const container = document.createElement('div');
        container.className = 'notification-container';
        container.style.cssText = `
            position: fixed;
            top: 16px;
            right: 16px;
            z-index: 10000;
            display: flex;
            flex-direction: column;
            gap: 8px;
        `;
        document.body.appendChild(container);
        return container;
    }

    showCrashPanel() {
        // Remove existing content to prevent further errors
        document.body.innerHTML = '';

        const crashPanel = document.createElement('div');
        crashPanel.style.cssText = `
            width: 100%;
            height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            padding: 20px;
            box-sizing: border-box;
        `;

        crashPanel.innerHTML = `
            <div style="
                background: white;
                border-radius: 16px;
                padding: 32px;
                max-width: 400px;
                width: 100%;
                box-shadow: 0 20px 60px rgba(0,0,0,0.3);
                text-align: center;
            ">
                <div style="font-size: 64px; margin-bottom: 16px;">⚠️</div>
                <h1 style="
                    margin: 0 0 12px 0;
                    font-size: 24px;
                    font-weight: 800;
                    color: #1f2937;
                ">Extension Error Detected</h1>
                <p style="
                    margin: 0 0 24px 0;
                    font-size: 14px;
                    color: #6b7280;
                    line-height: 1.6;
                ">PersonaSync encountered multiple errors and has entered safe mode to prevent data corruption.</p>
                
                <div style="
                    background: #fef2f2;
                    border: 1px solid #fecaca;
                    border-radius: 8px;
                    padding: 16px;
                    margin-bottom: 24px;
                    text-align: left;
                ">
                    <div style="font-size: 12px; font-weight: 600; color: #991b1b; margin-bottom: 8px;">
                        Error Count: ${this.errorCount}
                    </div>
                    <div style="font-size: 11px; color: #7f1d1d; line-height: 1.4;">
                        The extension has been isolated to prevent further issues. Your data is safe.
                    </div>
                </div>

                <button id="reloadExtension" style="
                    width: 100%;
                    padding: 12px 24px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    margin-bottom: 12px;
                    transition: transform 0.2s;
                " onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
                    🔄 Reload Extension
                </button>

                <button id="viewErrorLog" style="
                    width: 100%;
                    padding: 10px 24px;
                    background: transparent;
                    color: #6b7280;
                    border: 1px solid #d1d5db;
                    border-radius: 8px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s;
                " onmouseover="this.style.borderColor='#9ca3af'" onmouseout="this.style.borderColor='#d1d5db'">
                    📋 View Error Log
                </button>
            </div>
        `;

        document.body.appendChild(crashPanel);

        // Add event listeners
        document.getElementById('reloadExtension').addEventListener('click', () => {
            chrome.runtime.reload();
        });

        document.getElementById('viewErrorLog').addEventListener('click', () => {
            this.showErrorLog();
        });
    }

    showErrorLog() {
        chrome.storage.local.get(['PersonaSyncErrorLog'], (result) => {
            const log = result.PersonaSyncErrorLog || [];

            const logPanel = document.createElement('div');
            logPanel.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.8);
                z-index: 10001;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
            `;

            logPanel.innerHTML = `
                <div style="
                    background: white;
                    border-radius: 12px;
                    padding: 24px;
                    max-width: 600px;
                    width: 100%;
                    max-height: 80vh;
                    overflow-y: auto;
                ">
                    <h2 style="margin: 0 0 16px 0; font-size: 18px; font-weight: 700;">Error Log</h2>
                    <pre style="
                        background: #f3f4f6;
                        padding: 16px;
                        border-radius: 8px;
                        font-size: 11px;
                        overflow-x: auto;
                        white-space: pre-wrap;
                        word-wrap: break-word;
                    ">${this.sanitizeMessage(JSON.stringify(log, null, 2))}</pre>
                    <button id="closeLog" style="
                        width: 100%;
                        padding: 10px;
                        background: #6b7280;
                        color: white;
                        border: none;
                        border-radius: 8px;
                        margin-top: 16px;
                        cursor: pointer;
                    ">Close</button>
                </div>
            `;

            document.body.appendChild(logPanel);

            document.getElementById('closeLog').addEventListener('click', () => {
                logPanel.remove();
            });
        });
    }

    sanitizeMessage(message) {
        // Prevent XSS in error messages
        const div = document.createElement('div');
        div.textContent = message;
        return div.innerHTML;
    }
}

// Initialize error boundary immediately
window.PersonaSyncErrorBoundary = new PopupErrorBoundary();
