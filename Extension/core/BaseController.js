/**
 * Messenger - Handles all communication between content scripts and background
 * Centralizes message passing to follow DRY principle
 */

class Messenger {
    constructor(portName) {
        this.portName = portName;
        this.port = null;
        this.messageHandlers = new Map();
        this.initialize();
    }

    /**
     * Initialize port connection
     */
    initialize() {
        try {
            this.port = chrome.runtime.connect({ name: this.portName });
            this.port.onMessage.addListener((message) => this.handleMessage(message));
        } catch (error) {
            console.error('Failed to create port:', error);
        }
    }

    /**
     * Send message to background
     * @param {string} tag - Message tag/type
     * @param {string} msgTag - Secondary tag
     * @param {*} data - Message data
     */
    send(tag, msgTag, data) {
        if (!this.port) {
            console.error('Port not initialized');
            return;
        }

        const message = {
            Tag: tag,
            [msgTag]: data
        };

        try {
            this.port.postMessage(message);
        } catch (error) {
            console.error('Failed to send message:', error);
        }
    }

    /**
     * Register handler for specific message tag
     * @param {string} tag - Message tag
     * @param {function} handler - Handler function(messageData)
     */
    on(tag, handler) {
        this.messageHandlers.set(tag, handler);
    }

    /**
     * Remove handler for specific tag
     * @param {string} tag - Message tag
     */
    off(tag) {
        this.messageHandlers.delete(tag);
    }

    /**
     * Handle incoming message
     * @param {object} message - Message from background
     */
    handleMessage(message) {
        if (!message || !message.Tag) {
            console.error('Invalid message format:', message);
            return;
        }

        const handler = this.messageHandlers.get(message.Tag);
        if (handler) {
            try {
                handler(message);
            } catch (error) {
                console.error(`Error handling message ${message.Tag}:`, error);
            }
        } else {
            console.warn(`No handler for message tag: ${message.Tag}`);
        }
    }

    /**
     * Disconnect port
     */
    disconnect() {
        if (this.port) {
            this.port.disconnect();
            this.port = null;
        }
    }
}

/**
 * BaseController - Base class for all controllers
 * Handles communication, model management, and common operations
 */

class BaseController {
    constructor(portName = 'contentScript') {
        this.messenger = new Messenger(portName);
        this.models = new Map();
        this.isActive = true;
        this.setupMessageHandlers();
    }

    /**
     * Setup default message handlers
     * Override in subclass to add custom handlers
     */
    setupMessageHandlers() {
        // To be implemented in subclasses
    }

    /**
     * Register a model
     * @param {string} name - Model name
     * @param {BaseModel} model - Model instance
     */
    registerModel(name, model) {
        this.models.set(name, model);
    }

    /**
     * Get registered model
     * @param {string} name - Model name
     * @returns {BaseModel|undefined} Model instance
     */
    getModel(name) {
        return this.models.get(name);
    }

    /**
     * Send message to background
     * @param {string} tag - Message tag
     * @param {string} msgTag - Secondary tag
     * @param {*} data - Message data
     */
    sendMessage(tag, msgTag, data) {
        this.messenger.send(tag, msgTag, data);
    }

    /**
     * Register message handler
     * @param {string} tag - Message tag
     * @param {function} handler - Handler function
     */
    onMessage(tag, handler) {
        this.messenger.on(tag, handler);
    }

    /**
     * Check for security/block conditions on page
     * @returns {object} Result with { blocked: boolean, reason: string }
     */
    checkPageSecurity() {
        const pageHTML = document.documentElement.innerHTML;
        const checks = [
            {
                condition: pageHTML.includes('It looks like you shared your password'),
                reason: 'compromised',
                redirectUrl: 'accounts/logout'
            },
            {
                condition: pageHTML.includes('entering your password on a website designed'),
                reason: 'phishing',
                redirectUrl: 'accounts/logout'
            },
            {
                condition: pageHTML.includes('unusual activity from your account'),
                reason: 'unusual',
                redirectUrl: 'accounts/logout'
            }
        ];

        for (const check of checks) {
            if (check.condition) {
                return {
                    blocked: true,
                    reason: check.reason,
                    redirectUrl: check.redirectUrl
                };
            }
        }

        return { blocked: false };
    }

    /**
     * Handle blocked account scenario
     * @param {string} reason - Block reason
     */
    handleBlocked(reason = 'unknown') {
        this.sendMessage('blocked', 'blocked', reason + window.location.href);
        setTimeout(() => {
            window.location.replace('accounts/logout');
        }, 20000);
    }

    /**
     * Wait for element to be visible
     * @param {string} selector - CSS selector
     * @param {number} timeout - Max wait time in ms
     * @returns {Promise<HTMLElement|null>} Element or null if timeout
     */
    async waitForElement(selector, timeout = 5000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            const element = document.querySelector(selector);
            if (element) {
                return element;
            }
            await Utils.sleep(100);
        }
        return null;
    }

    /**
     * Execute action with human-like delays
     * @param {function} action - Action to execute
     * @param {number} delayMs - Delay before and after action
     */
    async executeWithDelay(action, delayMs = 1000) {
        await Utils.sleep(delayMs);
        action();
        await Utils.sleep(delayMs);
    }

    /**
     * Click element with delay
     * @param {HTMLElement} element - Element to click
     * @param {number} delayMs - Delay before click
     */
    async clickWithDelay(element, delayMs = 1000) {
        await this.executeWithDelay(() => {
            Utils.clickElement(element);
        }, delayMs);
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.isActive = false;
        this.messenger.disconnect();
        this.models.clear();
    }
}

/**
 * ContentScriptController - Base for content script-specific logic
 */

class ContentScriptController extends BaseController {
    constructor(platform = 'default') {
        super(platform);
        this.platform = platform;
        this.currentUser = null;
    }

    /**
     * Initialize content script
     */
    init() {
        $(document).ready(() => {
            this.onDocumentReady();
        });
    }

    /**
     * Called when document is ready
     * Override in subclass
     */
    onDocumentReady() {
        // To be implemented in subclasses
    }

    /**
     * Set current user info
     * @param {object} userInfo - User information
     */
    setCurrentUser(userInfo) {
        this.currentUser = userInfo;
        const userModel = this.getModel('user');
        if (userModel) {
            userModel.setUser(userInfo);
        }
    }

    /**
     * Get current username from URL or page
     * @returns {string} Current username
     */
    getCurrentUsername() {
        const pathParts = window.location.href.split('/');
        return pathParts.length > 3 ? pathParts[3] : 'unknown';
    }

    /**
     * Find user avatar elements on page
     * @returns {HTMLElement[]} Avatar elements
     */
    findUserAvatars() {
        return Array.from(document.querySelectorAll('img[data-testid="user-avatar"]'));
    }

    /**
     * Extract username from avatar alt text
     * @param {HTMLElement} avatarElement - Avatar img element
     * @returns {string} Extracted username
     */
    extractUsernameFromAvatar(avatarElement) {
        const altText = avatarElement.getAttribute('alt');
        return Utils.extractUsername(altText);
    }

    /**
     * Find all buttons with specific text
     * @param {string|string[]} textPatterns - Text to search for
     * @returns {HTMLElement[]} Matching buttons
     */
    findButtonsByText(textPatterns) {
        const patterns = Array.isArray(textPatterns) ? textPatterns : [textPatterns];
        const buttons = document.getElementsByTagName('button');
        
        return Array.from(buttons).filter(btn => {
            const text = btn.innerText || '';
            return patterns.some(pattern => 
                text.toLowerCase().includes(pattern.toLowerCase())
            );
        });
    }

    /**
     * Check if should skip action (random chance)
     * @param {number} percentChance - Percentage chance to NOT skip (0-100)
     * @returns {boolean} True if should skip
     */
    shouldSkipForHumanBehavior(percentChance = 30) {
        return Utils.getRandomInt(0, 100) > percentChance;
    }
}
