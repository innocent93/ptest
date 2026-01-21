/**
 * LinkedInController - LinkedIn-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles LinkedIn-specific automation for networking and engagement
 */

class LinkedInController extends ContentScriptController {
    constructor() {
        super('linkedin');
        this.actionHandler = null;
        this.view = null;
        this.setupModels();
    }

    /**
     * Setup all models
     */
    setupModels() {
        this.registerModel('user', new UserModel());
        this.registerModel('action', new ActionModel());
        this.registerModel('config', new ConfigModel());
    }

    /**
     * Setup message handlers
     */
    setupMessageHandlers() {
        this.onMessage('ConnectUser', (msg) => this.handleConnectUser(msg));
        this.onMessage('GetFeed', (msg) => this.handleGetFeed(msg));
        this.onMessage('GetMessages', (msg) => this.handleGetMessages(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
        this.onMessage('EndorseSkill', (msg) => this.handleEndorseSkill(msg));
        this.onMessage('RecommendUser', (msg) => this.handleRecommendUser(msg));
    }

    /**
     * Initialize controller
     */
    init() {
        this.actionHandler = new ActionHandler(this);
        this.view = new View('inject');
        this.checkPageSecurity();
        this.retrieveUserHeaders();

        $(document).ready(() => {
            this.onDocumentReady();
        });

        // Listen for page security checks
        this.setupPageSecurityMonitoring();
    }

    /**
     * Called when document is ready
     */
    onDocumentReady() {
        const security = this.checkPageSecurity();
        if (security.blocked) {
            this.handleBlocked(security.reason);
            return;
        }

        // Check if logged out
        if (!document.querySelector('[data-test-id="nav-settings"]')) {
            this.view.showStatus('Not logged in to LinkedIn', 'warning');
            return;
        }

        // Initialize UI
        if (!this.view) {
            this.initializeUI();
        }
    }

    /**
     * Setup continuous security monitoring
     */
    setupPageSecurityMonitoring() {
        setInterval(() => {
            const security = this.checkPageSecurity();
            if (security.blocked) {
                this.handleBlocked(security.reason);
            }

            // Check for unusual activity warnings
            if (this.detectSecurityAlerts()) {
                this.view.showStatus('LinkedIn security check required', 'warning');
            }
        }, 5000);
    }

    /**
     * Detect LinkedIn security alerts
     */
    detectSecurityAlerts() {
        const alerts = Array.from(document.querySelectorAll('[role="alert"]'));
        return alerts.some(el => 
            el.innerText?.includes('unusual activity') || 
            el.innerText?.includes('verify your identity') ||
            el.innerText?.includes('action required')
        );
    }

    /**
     * Initialize automation UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'linkedin-automation-ui';
        uiContainer.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 10000;';
        document.body.appendChild(uiContainer);
        this.view.containerElement = uiContainer;
    }

    /**
     * Retrieve user headers/info
     */
    async retrieveUserHeaders() {
        try {
            const username = this.getCurrentUsername();
            if (username && username !== 'unknown') {
                this.setCurrentUser({ username });
                this.fetchUserData(username);
            }
        } catch (error) {
            console.error('Error retrieving user headers:', error);
        }
    }

    /**
     * Fetch user data from LinkedIn
     */
    fetchUserData(username) {
        try {
            // Get profile info from page
            const profileName = document.querySelector('h1[data-test-id="profile-title"]')?.innerText;
            const headline = document.querySelector('.text-heading-xlarge')?.innerText;
            const connections = document.querySelector('[data-test-id="connections"]')?.innerText;

            this.setCurrentUser({
                username,
                full_name: profileName,
                headline: headline,
                connections: connections
            });

            this.sendMessage('userData', 'User', {
                username,
                full_name: profileName,
                headline: headline,
                connections: connections
            });
        } catch (error) {
            console.error('Error fetching user data:', error);
        }
    }

    /**
     * Handle ConnectUser message
     */
    async handleConnectUser(msg) {
        if (!msg || !msg.User) return;

        try {
            const success = await this.actionHandler.follow(msg.User);
            if (!success) {
                this.view.showStatus('Failed to send connection request', 'warning');
            } else {
                this.view.showStatus('Connection request sent', 'success');
            }
        } catch (error) {
            console.error('Connect user error:', error);
            this.view.showStatus('Error sending connection request', 'error');
        }
    }

    /**
     * Handle GetFeed message
     */
    async handleGetFeed(msg) {
        this.view.update('<div>Processing feed...</div>');
        try {
            await this.collectFeed();
        } catch (error) {
            console.error('Get feed error:', error);
            this.view.showStatus('Error collecting feed', 'error');
        }
    }

    /**
     * Handle GetMessages message
     */
    async handleGetMessages(msg) {
        this.view.update('<div>Preparing messages...</div>');
        try {
            await this.collectMessages();
        } catch (error) {
            console.error('Get messages error:', error);
            this.view.showStatus('Error collecting messages', 'error');
        }
    }

    /**
     * Handle RunFollowLike message - execute automation
     */
    async handleRunFollowLike(msg) {
        if (!msg || !msg.story) {
            console.error('Invalid story data');
            return;
        }

        try {
            const config = this.getModel('config');
            config.setConfig(msg.story);

            this.view.clear();
            this.view.showStatus('Starting automation...', 'info');

            // Check profile filters
            const filterResult = await this.actionHandler.checkProfileFilters(
                { connections: 500, endorsements: 50, headline: 'Professional' },
                config
            );

            if (filterResult.shouldSkip && config.getData('enableFilters')) {
                this.view.showStatus(`Skipped: ${filterResult.reason}`, 'warning');
                return;
            }

            // Execute actions
            const actions = msg.story.doactions || {};

            if (actions.doconnect) {
                await this.actionHandler.follow({ username: this.getCurrentUsername() });
            }

            if (actions.dolike) {
                await this.actionHandler.like({});
            }

            if (actions.docomment && msg.story.CommentPool) {
                await this.handleCommentAction(msg.story);
            }

            if (actions.dosendmessage && msg.story.CommentPool) {
                await this.handleMessageAction(msg.story);
            }

            this.view.showStatus('Automation completed', 'success');
        } catch (error) {
            console.error('Run follow like error:', error);
            this.view.showStatus('Error during automation', 'error');
        }
    }

    /**
     * Handle comment action
     */
    async handleCommentAction(storyData) {
        try {
            if (!storyData.CommentPool || storyData.CommentPool.length === 0) {
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const comment = storyData.CommentPool[randomIndex].tag_name || 'Great post!';

            // Find comment box
            const commentBox = document.querySelector('[data-test-id="comment-box"]');
            if (commentBox) {
                commentBox.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));
                commentBox.value = comment;
                
                // Submit
                const submitBtn = document.querySelector('[data-test-id="comment-submit"]');
                if (submitBtn) {
                    submitBtn.click();
                    await Utils.sleep(Utils.getRandomInt(1000, 3000));
                }
            }
        } catch (error) {
            console.error('Comment action error:', error);
        }
    }

    /**
     * Handle message action
     */
    async handleMessageAction(storyData) {
        try {
            if (!storyData.CommentPool || storyData.CommentPool.length === 0) {
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const message = storyData.CommentPool[randomIndex].tag_name || 'Hello!';

            await this.actionHandler.sendMessage(message, {
                username: this.getCurrentUsername()
            });
        } catch (error) {
            console.error('Message action error:', error);
        }
    }

    /**
     * Handle UpdateAccountTargets message
     */
    async handleUpdateAccountTargets(msg) {
        try {
            this.view.update('<div>Updating connections...</div>');
            const connections = await this.gatherConnections();
            this.sendMessage('UpdatedTargets', 'connections', connections);
        } catch (error) {
            console.error('Update targets error:', error);
        }
    }

    /**
     * Handle GatherAccountTargets message
     */
    async handleGatherAccountTargets(msg) {
        try {
            this.view.update('<div>Gathering targets...</div>');

            // Check for error page
            if (document.querySelector('[data-test-id="error-page"]')) {
                this.sendMessage('BadTarget', 'Media', '');
                return;
            }

            const connections = await this.gatherConnections();
            this.sendMessage('GatheredTargets', 'connections', connections);

        } catch (error) {
            console.error('Gather targets error:', error);
        }
    }

    /**
     * Gather connections from page
     */
    async gatherConnections() {
        const connections = [];

        try {
            // Find connection cards
            const connectionElements = Array.from(document.querySelectorAll('[data-test-id="profile-card"]'));

            connectionElements.forEach(element => {
                const nameLink = element.querySelector('a[href*="/in/"]');
                const headline = element.querySelector('[data-test-id="headline"]');

                if (nameLink) {
                    const username = this.extractUsernameFromUrl(nameLink.href);
                    const name = nameLink.innerText;

                    if (username) {
                        connections.push({
                            username,
                            user_id: username,
                            full_name: name,
                            headline: headline?.innerText || 'Professional',
                            user_pic_url: element.querySelector('img')?.src || 'icon.png'
                        });
                    }
                }
            });

            return Array.from(new Map(connections.map(c => [c.username, c])).values());
        } catch (error) {
            console.error('Error gathering connections:', error);
        }

        return connections;
    }

    /**
     * Collect posts from feed
     */
    async collectFeed() {
        const posts = [];

        try {
            const postElements = Array.from(document.querySelectorAll('[data-test-id="feed-item"]'));

            for (const element of postElements) {
                const authorLink = element.querySelector('a[href*="/in/"]');
                const postText = element.querySelector('[data-test-id="post-text"]');

                if (authorLink) {
                    const username = this.extractUsernameFromUrl(authorLink.href);
                    if (username) {
                        posts.push({
                            username,
                            user_id: username,
                            post_content: postText?.innerText || '',
                            timestamp: Date.now(),
                            user_pic_url: element.querySelector('img')?.src || 'icon.png'
                        });
                    }
                }
            }

            this.sendMessage('CollectedFeed', 'posts', posts);
        } catch (error) {
            console.error('Error collecting feed:', error);
        }
    }

    /**
     * Collect messages
     */
    async collectMessages() {
        const messages = [];

        try {
            // Navigate to messaging
            const messagingLink = document.querySelector('a[href*="/messaging/"]');
            if (messagingLink) {
                messagingLink.click();
                await Utils.sleep(2000);
            }

            const threadElements = Array.from(document.querySelectorAll('[data-test-id="message-thread"]'));

            for (const element of threadElements) {
                const nameElement = element.querySelector('[data-test-id="message-from"]');
                if (nameElement) {
                    messages.push({
                        username: nameElement.innerText,
                        user_id: nameElement.innerText.toLowerCase(),
                        full_name: nameElement.innerText,
                        user_pic_url: element.querySelector('img')?.src || 'icon.png'
                    });
                }
            }

            this.sendMessage('CollectedMessages', 'messages', messages);
        } catch (error) {
            console.error('Error collecting messages:', error);
        }
    }

    /**
     * Extract username from LinkedIn URL
     */
    extractUsernameFromUrl(url) {
        try {
            const match = url.match(/\/in\/([^/?]+)/);
            return match ? match[1] : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Handle Timer message
     */
    handleTimer(msg) {
        if (msg && msg.Time !== undefined) {
            const timerDisplay = document.getElementById('linkedin-timer');
            if (timerDisplay) {
                timerDisplay.innerHTML = `${msg.Time.toFixed(0)}s until next action`;
            } else {
                this.view.showStatus(`Next action in ${msg.Time.toFixed(0)}s`, 'info');
            }
        }
    }

    /**
     * Handle GetUserData message
     */
    async handleGetUserData(msg) {
        if (msg && msg.username) {
            this.fetchUserData(msg.username);
        }
    }

    /**
     * Handle EndorseSkill message
     */
    async handleEndorseSkill(msg) {
        try {
            if (!msg || !msg.skill) return;

            // Find endorsement button for skill
            const skillElements = Array.from(document.querySelectorAll('[data-test-id="skill"]'))
                .filter(el => el.innerText?.includes(msg.skill));

            if (skillElements.length > 0) {
                const endorseBtn = skillElements[0].querySelector('button[aria-label*="Endorse"]');
                if (endorseBtn) {
                    endorseBtn.click();
                    this.view.showStatus(`Endorsed skill: ${msg.skill}`, 'success');
                }
            }
        } catch (error) {
            console.error('Endorse skill error:', error);
        }
    }

    /**
     * Handle RecommendUser message
     */
    async handleRecommendUser(msg) {
        try {
            if (!msg || !msg.username) return;

            // Find recommend button
            const recommendBtn = document.querySelector('[data-test-id="recommend-button"]');
            if (recommendBtn) {
                recommendBtn.click();
                this.view.showStatus(`Recommendation sent to ${msg.username}`, 'success');
            }
        } catch (error) {
            console.error('Recommend user error:', error);
        }
    }

    /**
     * Get current username
     */
    getCurrentUsername() {
        try {
            const profileLink = document.querySelector('a[href*="/in/me"]') || 
                              document.querySelector('[data-test-id="profile-link"]');
            if (profileLink) {
                return this.extractUsernameFromUrl(profileLink.href) || 'unknown';
            }
            return 'unknown';
        } catch (error) {
            return 'unknown';
        }
    }
}

// Initialize on script load
const linkedInController = new LinkedInController();
linkedInController.init();
