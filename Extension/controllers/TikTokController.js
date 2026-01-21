/**
 * TikTokController - TikTok-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles TikTok-specific automation for account growth
 */

class TikTokController extends ContentScriptController {
    constructor() {
        super('tiktok');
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
        this.onMessage('FollowUser', (msg) => this.handleFollowUser(msg));
        this.onMessage('GetFeed', (msg) => this.handleGetFeed(msg));
        this.onMessage('GetMessages', (msg) => this.handleGetMessages(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
        this.onMessage('ShareVideo', (msg) => this.handleShareVideo(msg));
    }

    /**
     * Setup message handlers
     */
    setupModels() {
        this.registerModel('user', new UserModel());
        this.registerModel('action', new ActionModel());
        this.registerModel('config', new ConfigModel());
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

        // Check if on main feed
        if (window.location.href.includes('login')) {
            this.view.showStatus('Not logged in to TikTok', 'warning');
            return;
        }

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

            // Check for action blocks
            if (this.detectActionBlocks()) {
                this.view.showStatus('TikTok has temporarily blocked this action', 'warning');
            }
        }, 5000);
    }

    /**
     * Detect TikTok action blocks
     */
    detectActionBlocks() {
        const error = document.querySelector('[data-testid="error-message"]');
        const blocked = document.querySelector('[data-testid="action-blocked"]');
        return !!(error?.innerText?.includes('too fast') || blocked);
    }

    /**
     * Initialize UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'tiktok-automation-ui';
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
     * Fetch user data from TikTok
     */
    fetchUserData(username) {
        try {
            const profileName = document.querySelector('[data-testid="profile-name"]')?.innerText;
            const followerCount = document.querySelector('[data-testid="follower-count"]')?.innerText;
            const bio = document.querySelector('[data-testid="profile-bio"]')?.innerText;

            this.setCurrentUser({
                username,
                full_name: profileName,
                followers: followerCount,
                bio: bio
            });

            this.sendMessage('userData', 'User', {
                username,
                full_name: profileName,
                followers: followerCount,
                bio: bio
            });
        } catch (error) {
            console.error('Error fetching user data:', error);
        }
    }

    /**
     * Handle FollowUser message
     */
    async handleFollowUser(msg) {
        if (!msg || !msg.User) return;

        try {
            const success = await this.actionHandler.follow(msg.User);
            if (!success) {
                this.view.showStatus('Failed to follow user', 'warning');
            } else {
                this.view.showStatus('User followed successfully', 'success');
            }
        } catch (error) {
            console.error('Follow user error:', error);
            this.view.showStatus('Error following user', 'error');
        }
    }

    /**
     * Handle GetFeed message
     */
    async handleGetFeed(msg) {
        this.view.update('<div>Collecting videos from feed...</div>');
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
     * Handle RunFollowLike message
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
                { followers: 500, videos: 20, engagement: 5 },
                config
            );

            if (filterResult.shouldSkip && config.getData('enableFilters')) {
                this.view.showStatus(`Skipped: ${filterResult.reason}`, 'warning');
                return;
            }

            // Execute actions
            const actions = msg.story.doactions || {};

            if (actions.dofollow) {
                await this.actionHandler.follow({ username: this.getCurrentUsername() });
            }

            if (actions.dolike) {
                await this.actionHandler.like({});
            }

            if (actions.docomment && msg.story.CommentPool) {
                await this.handleCommentAction(msg.story);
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
            const comment = storyData.CommentPool[randomIndex].tag_name || '😂';

            // Find comment input
            const commentBtn = document.querySelector('[data-testid="comment-button"]');
            if (commentBtn) {
                commentBtn.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));

                // Type comment
                const commentInput = document.querySelector('[data-testid="comment-input"]');
                if (commentInput) {
                    commentInput.value = comment;
                    
                    // Submit comment
                    const submitBtn = document.querySelector('[data-testid="comment-submit"]');
                    if (submitBtn) {
                        submitBtn.click();
                        await Utils.sleep(Utils.getRandomInt(1000, 2500));
                    }
                }
            }
        } catch (error) {
            console.error('Comment action error:', error);
        }
    }

    /**
     * Handle UpdateAccountTargets message
     */
    async handleUpdateAccountTargets(msg) {
        try {
            this.view.update('<div>Updating account targets...</div>');
            const followers = await this.gatherFollowers();
            this.sendMessage('UpdatedTargets', 'followers', followers);
        } catch (error) {
            console.error('Update targets error:', error);
        }
    }

    /**
     * Handle GatherAccountTargets message
     */
    async handleGatherAccountTargets(msg) {
        try {
            this.view.update('<div>Gathering account targets...</div>');

            // Check for errors
            if (window.location.href.includes('error') || 
                document.querySelector('[data-testid="error-page"]')) {
                this.sendMessage('BadTarget', 'Media', '');
                return;
            }

            const followers = await this.gatherFollowers();
            this.sendMessage('GatheredTargets', 'followers', followers);

        } catch (error) {
            console.error('Gather targets error:', error);
        }
    }

    /**
     * Gather followers from page
     */
    async gatherFollowers() {
        const followers = [];

        try {
            // Find follower profile links
            const profileLinks = Array.from(document.querySelectorAll('a[href*="/@"]'));

            profileLinks.forEach(link => {
                const username = link.getAttribute('href').replace('/@', '').split('/')[0];
                if (username && username.length > 2) {
                    followers.push({
                        username: `@${username}`,
                        user_id: username,
                        full_name: username,
                        user_pic_url: link.querySelector('img')?.src || 'icon.png',
                        followed_time: Date.now()
                    });
                }
            });

            return Array.from(new Map(followers.map(f => [f.username, f])).values());
        } catch (error) {
            console.error('Error gathering followers:', error);
        }

        return followers;
    }

    /**
     * Collect videos from feed
     */
    async collectFeed() {
        const videos = [];

        try {
            const videoElements = Array.from(document.querySelectorAll('[data-testid="video-item"]'));

            for (const element of videoElements) {
                const authorLink = element.querySelector('a[href*="/@"]');
                const videoTitle = element.getAttribute('data-title');

                if (authorLink) {
                    const username = authorLink.getAttribute('href').replace('/@', '').split('/')[0];
                    if (username) {
                        videos.push({
                            username: `@${username}`,
                            user_id: username,
                            video_title: videoTitle || 'Video',
                            likes: element.querySelector('[data-testid="like-count"]')?.innerText || '0',
                            comments: element.querySelector('[data-testid="comment-count"]')?.innerText || '0',
                            user_pic_url: element.querySelector('img')?.src || 'icon.png'
                        });
                    }
                }
            }

            this.sendMessage('CollectedFeed', 'videos', videos);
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
            // Navigate to messages
            const messagesLink = document.querySelector('[data-testid="messages-link"]');
            if (messagesLink) {
                messagesLink.click();
                await Utils.sleep(2000);
            }

            const threadElements = Array.from(document.querySelectorAll('[data-testid="message-thread"]'));

            for (const element of threadElements) {
                const nameElement = element.querySelector('[data-testid="thread-name"]');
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
     * Handle Timer message
     */
    handleTimer(msg) {
        if (msg && msg.Time !== undefined) {
            this.view.showStatus(`Next action in ${msg.Time.toFixed(0)}s`, 'info');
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
     * Handle ShareVideo message
     */
    async handleShareVideo(msg) {
        try {
            if (!msg || !msg.videoUrl) return;

            // Navigate to video
            window.location.href = msg.videoUrl;
            await Utils.sleep(2000);

            // Click share button
            const shareBtn = document.querySelector('[data-testid="share-button"]');
            if (shareBtn) {
                shareBtn.click();
                await Utils.sleep(500);

                this.view.showStatus('Video shared successfully', 'success');
            }
        } catch (error) {
            console.error('Share video error:', error);
        }
    }

    /**
     * Get current username
     */
    getCurrentUsername() {
        try {
            const profileLink = document.querySelector('[data-testid="user-profile-link"]') ||
                              document.querySelector('a[href*="/@"]');
            if (profileLink) {
                const href = profileLink.getAttribute('href');
                const username = href?.replace('/@', '').split('/')[0];
                return username || 'unknown';
            }
            return 'unknown';
        } catch (error) {
            return 'unknown';
        }
    }
}

// Initialize on script load
const tiktokController = new TikTokController();
tiktokController.init();
