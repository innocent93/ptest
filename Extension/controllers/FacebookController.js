/**
 * FacebookController - Facebook-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles Facebook-specific automation for account growth
 */

class FacebookController extends ContentScriptController {
    constructor() {
        super('facebook');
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
        this.onMessage('LikePage', (msg) => this.handleLikePage(msg));
        this.onMessage('JoinGroup', (msg) => this.handleJoinGroup(msg));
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

        // Check if logged out (redirect to login)
        if (window.location.href.includes('login')) {
            this.view.showStatus('Not logged in to Facebook', 'warning');
            return;
        }

        // Inject UI for automation control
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

            // Check for account locked/disabled warnings
            if (this.detectAccountWarnings()) {
                this.view.showStatus('Account action required - check Facebook', 'error');
            }
        }, 5000);
    }

    /**
     * Detect if Facebook is showing account warnings/locks
     */
    detectAccountWarnings() {
        const warningElements = Array.from(document.querySelectorAll('[role="alert"]'));
        return warningElements.some(el => 
            el.innerText?.includes('unusual activity') || 
            el.innerText?.includes('confirm your identity') ||
            el.innerText?.includes('action required')
        );
    }

    /**
     * Initialize automation UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'facebook-automation-ui';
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
                // Fetch full user data
                this.fetchUserData(username);
            }
        } catch (error) {
            console.error('Error retrieving user headers:', error);
        }
    }

    /**
     * Fetch user data from Facebook via page DOM
     * @param {string} username - Username to fetch
     */
    fetchUserData(username) {
        try {
            // Get profile info from current page
            const profileName = document.querySelector('[data-testid="profile_name"]')?.innerText;
            const followerCount = document.querySelector('[data-testid="follower_count"]')?.innerText;
            const bio = document.querySelector('[data-testid="bio"]')?.innerText;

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
     * Handle GetFeed message - collect posts from feed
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
     * Handle GetMessages message - collect message threads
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
                { followers: 10000, photoCount: 50, bio: 'Test bio' },
                config
            );

            if (filterResult.shouldSkip && config.getData('enableFilters')) {
                this.view.showStatus(`Skipped: ${filterResult.reason}`, 'warning');
                return;
            }

            // Execute actions based on config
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
                console.warn('No comments in comment pool');
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const comment = storyData.CommentPool[randomIndex].tag_name || 'Nice!';

            // Find comment box
            const commentBox = document.querySelector('[aria-label="Write a comment..."]') ||
                              document.querySelector('[data-testid="comment_box"]');

            if (commentBox) {
                commentBox.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));
                commentBox.value = comment;
                
                // Submit comment
                const submitBtn = document.querySelector('[data-testid="comment_submit_button"]');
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
                console.warn('No messages in comment pool');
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
            this.view.update('<div>Updating account targets...</div>');
            const friends = await this.gatherFriends();
            this.sendMessage('UpdatedTargets', 'friends', friends);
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

            // Check for error conditions
            const errorPage = document.querySelector('[data-testid="error_page"]');
            if (errorPage) {
                this.sendMessage('BadTarget', 'Media', '');
                return;
            }

            // Check if page exists
            if (window.location.href.includes('login') || 
                window.location.href.includes('error')) {
                window.location.replace('https://www.facebook.com');
                return;
            }

            // Gather friends/followers
            const friends = await this.gatherFriends();
            this.sendMessage('GatheredTargets', 'friends', friends);

        } catch (error) {
            console.error('Gather targets error:', error);
        }
    }

    /**
     * Gather friends from page
     */
    async gatherFriends() {
        const friends = [];

        try {
            // Find friend list items
            const friendElements = Array.from(document.querySelectorAll('a[href*="/"]'))
                .filter(link => {
                    const href = link.getAttribute('href');
                    return href && 
                           !href.includes('/pages/') && 
                           !href.includes('/posts/') &&
                           !href.includes('/groups/');
                });

            friendElements.forEach(link => {
                const href = link.getAttribute('href');
                const username = href.split('/').filter(p => p && !p.includes('?'))[0];
                const name = link.innerText;

                if (username && username.length > 2) {
                    friends.push({
                        username,
                        user_id: username,
                        full_name: name || username,
                        user_pic_url: link.querySelector('img')?.src || 'icon.png',
                        followed_time: Date.now()
                    });
                }
            });

            // Remove duplicates
            return Array.from(new Map(friends.map(f => [f.username, f])).values());
        } catch (error) {
            console.error('Error gathering friends:', error);
        }

        return friends;
    }

    /**
     * Collect posts from feed
     */
    async collectFeed() {
        const posts = [];

        try {
            const postElements = Array.from(document.querySelectorAll('[data-testid="post"]'));

            for (const element of postElements) {
                const authorLink = element.querySelector('a[href*="/"]');
                const timestamp = element.querySelector('abbr')?.title;

                if (authorLink) {
                    const username = this.extractUsernameFromLink(authorLink);
                    const content = element.innerText;

                    if (username) {
                        posts.push({
                            username,
                            user_id: username,
                            post_content: content,
                            timestamp,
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
            // Find message threads
            const threadElements = Array.from(document.querySelectorAll('[data-testid="conversation_row"]'));

            for (const element of threadElements) {
                const nameElement = element.querySelector('[data-testid="conversation_name"]');
                const avatarElement = element.querySelector('img');

                if (nameElement) {
                    const username = nameElement.innerText;
                    messages.push({
                        username,
                        user_id: username,
                        full_name: username,
                        user_pic_url: avatarElement?.src || 'icon.png'
                    });
                }
            }

            this.sendMessage('CollectedMessages', 'messages', messages);
        } catch (error) {
            console.error('Error collecting messages:', error);
        }
    }

    /**
     * Extract username from link
     */
    extractUsernameFromLink(linkElement) {
        try {
            const href = linkElement.getAttribute('href');
            if (!href) return null;
            return href.split('/').filter(p => p && !p.includes('?'))[0];
        } catch (error) {
            console.error('Error extracting username:', error);
            return null;
        }
    }

    /**
     * Handle Timer message - update UI with countdown
     */
    handleTimer(msg) {
        if (msg && msg.Time !== undefined) {
            const timerDisplay = document.getElementById('facebook-timer');
            if (timerDisplay) {
                timerDisplay.innerHTML = `${msg.Time.toFixed(0)} seconds till next action`;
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
     * Handle LikePage message
     */
    async handleLikePage(msg) {
        try {
            if (!msg || !msg.pageUrl) return;

            // Navigate to page
            window.location.href = msg.pageUrl;
            await Utils.sleep(2000);

            // Find and click like button
            const likeButton = document.querySelector('[data-testid="like_button"]') ||
                             document.querySelector('button[aria-label*="Like"]');

            if (likeButton) {
                likeButton.click();
                this.view.showStatus('Page liked successfully', 'success');
            }
        } catch (error) {
            console.error('Like page error:', error);
        }
    }

    /**
     * Handle JoinGroup message
     */
    async handleJoinGroup(msg) {
        try {
            if (!msg || !msg.groupUrl) return;

            // Navigate to group
            window.location.href = msg.groupUrl;
            await Utils.sleep(2000);

            // Find and click join button
            const joinButton = document.querySelector('button[aria-label*="Join"]') ||
                             document.querySelector('[data-testid="join_group_button"]');

            if (joinButton) {
                joinButton.click();
                this.view.showStatus('Group joined successfully', 'success');
            }
        } catch (error) {
            console.error('Join group error:', error);
        }
    }

    /**
     * Get current username
     */
    getCurrentUsername() {
        try {
            // Try multiple selectors
            const name = document.querySelector('[data-testid="profile_owner_name"]')?.innerText ||
                        document.querySelector('[role="main"] h1')?.innerText ||
                        'unknown';
            return name.toLowerCase().trim();
        } catch (error) {
            return 'unknown';
        }
    }
}

// Initialize on script load
const facebookController = new FacebookController();
facebookController.init();
