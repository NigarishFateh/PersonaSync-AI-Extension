/**
 * Enhanced Message Detector
 * Reliable message detection across platforms with robust error handling
 */

class EnhancedMessageDetector {
    constructor() {
        this.isInitialized = false;
        this.isRunning = false;
        this.currentPlatform = null;
        this.observers = new Map();
        this.eventListeners = new Map();
        
        // Platform-specific configurations
        this.platformConfigs = {
            whatsapp: {
                selectors: {
                    messageContainer: '[data-testid="conversation-panel-messages"]',
                    incomingMessage: '[data-testid="msg-container"] .message-in',
                    outgoingMessage: '[data-testid="msg-container"] .message-out',
                    messageText: '.copyable-text',
                    senderInfo: '[data-testid="conversation-panel-messages"] > div > div',
                    timestamp: '[data-testid="msg-container"] .message-time'
                },
                mutationConfig: {
                    childList: true,
                    subtree: true,
                    attributes: false,
                    characterData: false
                },
                debounceTime: 500,
                maxRetries: 3
            },
            discord: {
                selectors: {
                    messageContainer: '[class*="messagesWrapper-"]',
                    incomingMessage: '[class*="message-"][class*="cozy-"]',
                    outgoingMessage: '[class*="message-"][class*="cozy-"].own',
                    messageText: '[class*="messageContent-"]',
                    senderInfo: '[class*="header-"]',
                    timestamp: '[class*="timestamp-"]'
                },
                mutationConfig: {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'data-list-id'],
                    characterData: true
                },
                debounceTime: 300,
                maxRetries: 5
            },
            google_chat: {
                selectors: {
                    messageContainer: '[data-scroll-container="true"]',
                    incomingMessage: '.message-container:not(.own-message)',
                    outgoingMessage: '.message-container.own-message',
                    messageText: '.message-text',
                    senderInfo: '.sender-name',
                    timestamp: '.message-time'
                },
                mutationConfig: {
                    childList: true,
                    subtree: true,
                    attributes: false,
                    characterData: false
                },
                debounceTime: 400,
                maxRetries: 3
            },
            instagram: {
                selectors: {
                    messageContainer: '[role="main"] .x9f619',
                    incomingMessage: '.x1lliihq.x6s0dn4:not(.x1pi30zi)',
                    outgoingMessage: '.x1lliihq.x6s0dn4.x1pi30zi',
                    messageText: '.x1lliihq.x6s0dn4 span',
                    senderInfo: '.x1lliihq.x6s0dn4 .x1i10hfl',
                    timestamp: '.x1lliihq.x6s0dn4 time'
                },
                mutationConfig: {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class'],
                    characterData: true
                },
                debounceTime: 600,
                maxRetries: 5
            }
        };
        
        // Detection state
        this.detectionState = {
            lastProcessedMessage: null,
            messageQueue: new Map(),
            isProcessingQueue: false,
            retryCount: new Map()
        };
        
        // Performance monitoring
        this.performanceMetrics = {
            messagesDetected: 0,
            falsePositives: 0,
            averageDetectionTime: 0,
            errors: 0,
            lastDetectionTime: 0
        };
        
        // Debounce timers
        this.debounceTimers = new Map();
    }

    /**
     * Initialize the message detector
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            // Detect current platform
            this.currentPlatform = this._detectPlatform();
            
            if (!this.currentPlatform) {
                throw new Error('No supported platform detected');
            }
            
            // Validate platform configuration
            this._validatePlatformConfig();
            
            // Set up mutation observers
            await this._setupObservers();
            
            // Set up event listeners
            this._setupEventListeners();
            
            this.isInitialized = true;
            console.log(`🔍 Enhanced Message Detector initialized for ${this.currentPlatform}`);
            
            this.emit('detector:initialized', { platform: this.currentPlatform });
            
        } catch (error) {
            console.error('❌ Message Detector initialization failed:', error);
            throw error;
        }
    }

    /**
     * Detect current platform
     */
    _detectPlatform() {
        const url = window.location.href;
        const hostname = window.location.hostname;
        
        if (hostname.includes('web.whatsapp.com')) {
            return 'whatsapp';
        } else if (hostname.includes('discord.com')) {
            return 'discord';
        } else if (hostname.includes('chat.google.com')) {
            return 'google_chat';
        } else if (hostname.includes('instagram.com')) {
            return 'instagram';
        }
        
        return null;
    }

    /**
     * Validate platform configuration
     */
    _validatePlatformConfig() {
        const config = this.platformConfigs[this.currentPlatform];
        
        if (!config) {
            throw new Error(`No configuration found for platform: ${this.currentPlatform}`);
        }
        
        // Validate selectors exist in DOM
        const requiredSelectors = ['messageContainer'];
        for (const selector of requiredSelectors) {
            if (!config.selectors[selector]) {
                throw new Error(`Missing required selector: ${selector} for ${this.currentPlatform}`);
            }
        }
        
        console.log(`✅ Platform configuration validated for ${this.currentPlatform}`);
    }

    /**
     * Set up mutation observers
     */
    async _setupObservers() {
        const config = this.platformConfigs[this.currentPlatform];
        const messageContainer = document.querySelector(config.selectors.messageContainer);
        
        if (!messageContainer) {
            throw new Error(`Message container not found: ${config.selectors.messageContainer}`);
        }
        
        // Create main observer
        const observer = new MutationObserver((mutations) => {
            this._handleMutations(mutations);
        });
        
        // Start observing
        observer.observe(messageContainer, config.mutationConfig);
        this.observers.set('main', observer);
        
        console.log(`👁️ Mutation observer set up for ${this.currentPlatform}`);
    }

    /**
     * Set up event listeners
     */
    _setupEventListeners() {
        // Listen for page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this._pauseDetection();
            } else {
                this._resumeDetection();
            }
        });
        
        // Listen for URL changes (SPA navigation)
        let lastUrl = window.location.href;
        new MutationObserver(() => {
            if (window.location.href !== lastUrl) {
                lastUrl = window.location.href;
                this._handleUrlChange();
            }
        }).observe(document, { subtree: true, childList: true });
        
        console.log('🔗 Event listeners set up');
    }

    /**
     * Start message detection
     */
    async start() {
        if (!this.isInitialized) {
            await this.initialize();
        }
        
        if (this.isRunning) {
            console.log('⚠️ Message detector is already running');
            return;
        }
        
        this.isRunning = true;
        
        // Process any existing messages
        await this._processExistingMessages();
        
        console.log('▶️ Message detection started');
        this.emit('detector:started', { platform: this.currentPlatform });
    }

    /**
     * Stop message detection
     */
    async stop() {
        if (!this.isRunning) {
            console.log('⚠️ Message detector is not running');
            return;
        }
        
        this.isRunning = false;
        
        // Clear debounce timers
        this.debounceTimers.forEach(timer => clearTimeout(timer));
        this.debounceTimers.clear();
        
        // Stop observers
        this.observers.forEach(observer => observer.disconnect());
        this.observers.clear();
        
        console.log('⏸️ Message detection stopped');
        this.emit('detector:stopped', { platform: this.currentPlatform });
    }

    /**
     * Handle mutations
     */
    _handleMutations(mutations) {
        if (!this.isRunning) return;
        
        const startTime = performance.now();
        
        // Debounce mutations
        this._debounce('mutations', () => {
            mutations.forEach(mutation => {
                if (mutation.type === 'childList') {
                    this._processAddedNodes(mutation.addedNodes);
                } else if (mutation.type === 'characterData') {
                    this._processTextChange(mutation);
                } else if (mutation.type === 'attributes') {
                    this._processAttributeChange(mutation);
                }
            });
        }, this.platformConfigs[this.currentPlatform].debounceTime);
        
        // Update performance metrics
        const endTime = performance.now();
        this._updatePerformanceMetrics(endTime - startTime);
    }

    /**
     * Process added nodes
     */
    _processAddedNodes(nodes) {
        nodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
                // Check if this is a message element
                const messageData = this._extractMessageData(node);
                if (messageData) {
                    this._queueMessage(messageData);
                }
                
                // Check child nodes recursively
                if (node.children) {
                    this._processAddedNodes(Array.from(node.children));
                }
            }
        });
    }

    /**
     * Process text changes
     */
    _processTextChange(mutation) {
        const parent = mutation.target.parentElement;
        if (parent) {
            const messageData = this._extractMessageData(parent);
            if (messageData) {
                this._queueMessage(messageData);
            }
        }
    }

    /**
     * Process attribute changes
     */
    _processAttributeChange(mutation) {
        const element = mutation.target;
        const messageData = this._extractMessageData(element);
        if (messageData) {
            this._queueMessage(messageData);
        }
    }

    /**
     * Extract message data from element
     */
    _extractMessageData(element) {
        const config = this.platformConfigs[this.currentPlatform];
        
        try {
            // Check if this is a message element
            const isIncoming = element.matches(config.selectors.incomingMessage);
            const isOutgoing = element.matches(config.selectors.outgoingMessage);
            
            if (!isIncoming && !isOutgoing) {
                return null;
            }
            
            // Generate unique message ID
            const messageId = this._generateMessageId(element);
            
            // Check if already processed
            if (this.detectionState.lastProcessedMessage === messageId) {
                return null;
            }
            
            // Extract message text
            const textElement = element.querySelector(config.selectors.messageText);
            const messageText = textElement ? textElement.textContent.trim() : '';
            
            if (!messageText) {
                return null;
            }
            
            // Extract sender information
            const senderInfo = this._extractSenderInfo(element, isIncoming);
            
            // Extract timestamp
            const timestamp = this._extractTimestamp(element);
            
            // Extract conversation ID
            const conversationId = this._extractConversationId(element);
            
            const messageData = {
                id: messageId,
                message: messageText,
                senderId: senderInfo.senderId,
                senderName: senderInfo.senderName,
                isIncoming: isIncoming,
                isOutgoing: isOutgoing,
                timestamp: timestamp,
                conversationId: conversationId,
                platform: this.currentPlatform,
                element: element,
                detectedAt: Date.now()
            };
            
            // Validate message data
            if (this._validateMessageData(messageData)) {
                return messageData;
            }
            
        } catch (error) {
            console.warn('⚠️ Error extracting message data:', error);
            this.performanceMetrics.errors++;
        }
        
        return null;
    }

    /**
     * Generate unique message ID
     */
    _generateMessageId(element) {
        // Use element's position and content to generate stable ID
        const text = element.textContent || '';
        const parent = element.parentElement;
        const index = parent ? Array.from(parent.children).indexOf(element) : 0;
        
        // Create hash from content and position
        const content = `${text}_${index}_${this.currentPlatform}`;
        return this._hashString(content);
    }

    /**
     * Hash string to create ID
     */
    _hashString(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }

    /**
     * Extract sender information
     */
    _extractSenderInfo(element, isIncoming) {
        const config = this.platformConfigs[this.currentPlatform];
        
        if (isOutgoing) {
            return {
                senderId: 'me',
                senderName: 'Me'
            };
        }
        
        // Try to extract sender name from element
        const senderElement = element.querySelector(config.selectors.senderInfo);
        const senderName = senderElement ? senderElement.textContent.trim() : 'Unknown';
        
        return {
            senderId: this._hashString(senderName),
            senderName: senderName
        };
    }

    /**
     * Extract timestamp
     */
    _extractTimestamp(element) {
        const config = this.platformConfigs[this.currentPlatform];
        
        // Try to find timestamp element
        const timestampElement = element.querySelector(config.selectors.timestamp);
        
        if (timestampElement) {
            const timeText = timestampElement.textContent.trim();
            const parsedTime = this._parseTimestamp(timeText);
            
            if (parsedTime) {
                return parsedTime;
            }
        }
        
        // Fallback to current time
        return Date.now();
    }

    /**
     * Parse timestamp text
     */
    _parseTimestamp(timeText) {
        // Platform-specific timestamp parsing
        switch (this.currentPlatform) {
            case 'whatsapp':
                return this._parseWhatsAppTimestamp(timeText);
            case 'discord':
                return this._parseDiscordTimestamp(timeText);
            case 'google_chat':
                return this._parseGoogleChatTimestamp(timeText);
            case 'instagram':
                return this._parseInstagramTimestamp(timeText);
            default:
                return Date.now();
        }
    }

    /**
     * Parse WhatsApp timestamp
     */
    _parseWhatsAppTimestamp(timeText) {
        // WhatsApp shows relative times like "2:30 PM", "Yesterday", "12/25/23"
        const now = new Date();
        
        if (timeText.includes(':')) {
            // Time format like "2:30 PM"
            const [time, period] = timeText.split(' ');
            const [hours, minutes] = time.split(':').map(Number);
            
            let hour24 = hours;
            if (period === 'PM' && hours !== 12) {
                hour24 += 12;
            } else if (period === 'AM' && hours === 12) {
                hour24 = 0;
            }
            
            const date = new Date(now);
            date.setHours(hour24, minutes, 0, 0);
            
            // If time is in the future, it's probably from yesterday
            if (date > now) {
                date.setDate(date.getDate() - 1);
            }
            
            return date.getTime();
        }
        
        return Date.now();
    }

    /**
     * Parse Discord timestamp
     */
    _parseDiscordTimestamp(timeText) {
        // Discord uses absolute timestamps
        const date = new Date(timeText);
        return isNaN(date.getTime()) ? Date.now() : date.getTime();
    }

    /**
     * Parse Google Chat timestamp
     */
    _parseGoogleChatTimestamp(timeText) {
        // Similar to WhatsApp
        return this._parseWhatsAppTimestamp(timeText);
    }

    /**
     * Parse Instagram timestamp
     */
    _parseInstagramTimestamp(timeText) {
        // Instagram uses relative timestamps
        const date = new Date(timeText);
        return isNaN(date.getTime()) ? Date.now() : date.getTime();
    }

    /**
     * Extract conversation ID
     */
    _extractConversationId(element) {
        // Try to extract from URL or DOM structure
        const url = window.location.href;
        const urlMatch = url.match(/\/([a-zA-Z0-9_-]+)(?:\/|$)/);
        
        if (urlMatch) {
            return urlMatch[1];
        }
        
        // Fallback to platform-specific extraction
        return this._extractPlatformConversationId(element);
    }

    /**
     * Extract platform-specific conversation ID
     */
    _extractPlatformConversationId(element) {
        switch (this.currentPlatform) {
            case 'whatsapp':
                return this._extractWhatsAppConversationId(element);
            case 'discord':
                return this._extractDiscordConversationId(element);
            case 'google_chat':
                return this._extractGoogleChatConversationId(element);
            case 'instagram':
                return this._extractInstagramConversationId(element);
            default:
                return 'default';
        }
    }

    /**
     * Extract WhatsApp conversation ID
     */
    _extractWhatsAppConversationId(element) {
        // WhatsApp uses phone numbers or group IDs in the URL
        const urlMatch = window.location.href.match(/\/([0-9-]+)@/);
        return urlMatch ? urlMatch[1] : 'unknown';
    }

    /**
     * Extract Discord conversation ID
     */
    _extractDiscordConversationId(element) {
        // Discord uses channel IDs in the URL
        const urlMatch = window.location.href.match(/\/channels\/\d+\/(\d+)/);
        return urlMatch ? urlMatch[1] : 'unknown';
    }

    /**
     * Extract Google Chat conversation ID
     */
    _extractGoogleChatConversationId(element) {
        // Google Chat uses conversation IDs in the URL
        const urlMatch = window.location.href.match(/\/conversation\/([^\/]+)/);
        return urlMatch ? urlMatch[1] : 'unknown';
    }

    /**
     * Extract Instagram conversation ID
     */
    _extractInstagramConversationId(element) {
        // Instagram uses thread IDs
        const urlMatch = window.location.href.match(/\/direct\/t\/(\d+)/);
        return urlMatch ? urlMatch[1] : 'unknown';
    }

    /**
     * Validate message data
     */
    _validateMessageData(messageData) {
        // Required fields
        const requiredFields = ['id', 'message', 'platform', 'detectedAt'];
        
        for (const field of requiredFields) {
            if (!messageData[field]) {
                return false;
            }
        }
        
        // Message should not be empty
        if (messageData.message.trim().length === 0) {
            return false;
        }
        
        // Should be either incoming or outgoing
        if (!messageData.isIncoming && !messageData.isOutgoing) {
            return false;
        }
        
        return true;
    }

    /**
     * Queue message for processing
     */
    _queueMessage(messageData) {
        this.detectionState.messageQueue.set(messageData.id, messageData);
        
        // Process queue if not already processing
        if (!this.detectionState.isProcessingQueue) {
            this._processMessageQueue();
        }
    }

    /**
     * Process message queue
     */
    async _processMessageQueue() {
        if (this.detectionState.isProcessingQueue) return;
        
        this.detectionState.isProcessingQueue = true;
        
        try {
            for (const [messageId, messageData] of this.detectionState.messageQueue) {
                await this._processMessage(messageData);
                this.detectionState.messageQueue.delete(messageId);
            }
        } catch (error) {
            console.error('❌ Error processing message queue:', error);
        } finally {
            this.detectionState.isProcessingQueue = false;
        }
    }

    /**
     * Process individual message
     */
    async _processMessage(messageData) {
        try {
            // Update last processed message
            this.detectionState.lastProcessedMessage = messageData.id;
            
            // Update metrics
            this.performanceMetrics.messagesDetected++;
            this.performanceMetrics.lastDetectionTime = Date.now();
            
            // Emit message event
            if (messageData.isIncoming) {
                this.emit('message:received', messageData);
            } else {
                this.emit('message:sent', messageData);
            }
            
            console.log(`📨 ${messageData.isIncoming ? 'Received' : 'Sent'} message: ${messageData.message.substring(0, 50)}...`);
            
        } catch (error) {
            console.error('❌ Error processing message:', error);
            this.performanceMetrics.errors++;
            
            // Retry logic
            const retryCount = this.detectionState.retryCount.get(messageData.id) || 0;
            const maxRetries = this.platformConfigs[this.currentPlatform].maxRetries;
            
            if (retryCount < maxRetries) {
                this.detectionState.retryCount.set(messageData.id, retryCount + 1);
                setTimeout(() => this._processMessage(messageData), 1000 * (retryCount + 1));
            } else {
                console.warn(`⚠️ Max retries exceeded for message: ${messageData.id}`);
            }
        }
    }

    /**
     * Process existing messages on startup
     */
    async _processExistingMessages() {
        const config = this.platformConfigs[this.currentPlatform];
        const messageContainer = document.querySelector(config.selectors.messageContainer);
        
        if (!messageContainer) return;
        
        const messageElements = messageContainer.querySelectorAll(
            `${config.selectors.incomingMessage}, ${config.selectors.outgoingMessage}`
        );
        
        // Process last few messages (most recent)
        const recentMessages = Array.from(messageElements).slice(-10);
        
        for (const element of recentMessages) {
            const messageData = this._extractMessageData(element);
            if (messageData) {
                await this._processMessage(messageData);
            }
        }
        
        console.log(`📚 Processed ${recentMessages.length} existing messages`);
    }

    /**
     * Debounce function
     */
    _debounce(key, func, delay) {
        if (this.debounceTimers.has(key)) {
            clearTimeout(this.debounceTimers.get(key));
        }
        
        const timer = setTimeout(() => {
            func();
            this.debounceTimers.delete(key);
        }, delay);
        
        this.debounceTimers.set(key, timer);
    }

    /**
     * Update performance metrics
     */
    _updatePerformanceMetrics(detectionTime) {
        const currentAvg = this.performanceMetrics.averageDetectionTime;
        const count = this.performanceMetrics.messagesDetected;
        
        // Calculate rolling average
        this.performanceMetrics.averageDetectionTime = 
            (currentAvg * (count - 1) + detectionTime) / count;
    }

    /**
     * Handle URL changes
     */
    _handleUrlChange() {
        const newPlatform = this._detectPlatform();
        
        if (newPlatform !== this.currentPlatform) {
            console.log(`🔄 Platform changed from ${this.currentPlatform} to ${newPlatform}`);
            
            // Restart detection with new platform
            this.stop().then(() => {
                this.currentPlatform = newPlatform;
                this.start();
            });
        }
        
        this.emit('url:changed', { platform: this.currentPlatform, url: window.location.href });
    }

    /**
     * Pause detection (when page is hidden)
     */
    _pauseDetection() {
        this.isRunning = false;
        console.log('⏸️ Detection paused (page hidden)');
    }

    /**
     * Resume detection (when page is visible)
     */
    _resumeDetection() {
        this.isRunning = true;
        console.log('▶️ Detection resumed (page visible)');
    }

    /**
     * Event emission
     */
    emit(event, data) {
        const listeners = this.eventListeners.get(event);
        if (listeners) {
            listeners.forEach(listener => {
                try {
                    listener(data);
                } catch (error) {
                    console.error(`❌ Error in event listener for ${event}:`, error);
                }
            });
        }
    }

    /**
     * Add event listener
     */
    on(event, listener) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, []);
        }
        this.eventListeners.get(event).push(listener);
    }

    /**
     * Remove event listener
     */
    off(event, listener) {
        const listeners = this.eventListeners.get(event);
        if (listeners) {
            const index = listeners.indexOf(listener);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        }
    }

    /**
     * Get performance metrics
     */
    getMetrics() {
        return {
            ...this.performanceMetrics,
            isRunning: this.isRunning,
            currentPlatform: this.currentPlatform,
            queueSize: this.detectionState.messageQueue.size,
            isProcessingQueue: this.detectionState.isProcessingQueue
        };
    }

    /**
     * Get detection status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            running: this.isRunning,
            platform: this.currentPlatform,
            observersActive: this.observers.size,
            lastDetection: this.performanceMetrics.lastDetectionTime,
            errorCount: this.performanceMetrics.errors
        };
    }

    /**
     * Destroy the detector
     */
    async destroy() {
        await this.stop();
        
        // Clear all data
        this.detectionState.messageQueue.clear();
        this.detectionState.retryCount.clear();
        this.eventListeners.clear();
        
        this.isInitialized = false;
        console.log('🗑️ Enhanced Message Detector destroyed');
    }
}

// Export for use in other components
(function () {
    const globalScope = (typeof self !== 'undefined' &&
        (self.constructor.name === 'ServiceWorkerGlobalScope' || self.constructor.name === 'Window'))
        ? self : (typeof window !== 'undefined' ? window : globalThis);

    if (globalScope) {
        globalScope.EnhancedMessageDetector = EnhancedMessageDetector;
        console.log('PersonaSync AI: Enhanced Message Detector loaded');
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = EnhancedMessageDetector;
    }
})();
