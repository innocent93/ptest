/**
 * InstagramController - Instagram-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Eliminates massive code duplication from original content.js
 */

class InstagramController extends ContentScriptController {
    constructor() {
        super('instagram');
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
        this.onMessage('GetStory', (msg) => this.handleGetStory(msg));
        this.onMessage('GetDM', (msg) => this.handleGetDM(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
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

        // Check if on stories page
        if (window.location.href.includes('stories') && !this.view) {
            this.sendMessage('GetStory', 'Error', 'No Buttons');
        }

        // Check if on direct messages page
        if (window.location.href.includes('direct') && !this.view) {
            this.sendMessage('GetDM', 'Error', 'No Buttons');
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
        }, 5000);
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
     * Fetch user data from Instagram API
     * @param {string} username - Username to fetch
     */
    fetchUserData(username) {
        $.get(`https://www.instagram.com/${username}/?__a=1`, (data) => {
            if (data && data.graphql && data.graphql.user) {
                this.setCurrentUser(data.graphql.user);
                this.sendMessage('userData', 'User', data.graphql.user);
            }
        }).catch((error) => {
            console.error('Error fetching user data:', error);
        });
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
            }
        } catch (error) {
            console.error('Follow user error:', error);
            this.view.showStatus('Error following user', 'error');
        }
    }

    /**
     * Handle GetStory message
     */
    async handleGetStory(msg) {
        this.view.update('<div>Processing story...</div>');
        // Collect stories from current page/followers
        try {
            await this.collectStories();
        } catch (error) {
            console.error('Get story error:', error);
            this.view.showStatus('Error collecting stories', 'error');
        }
    }

    /**
     * Handle GetDM message
     */
    async handleGetDM(msg) {
        this.view.update('<div>Preparing direct messages...</div>');
        try {
            await this.collectDMs();
        } catch (error) {
            console.error('Get DM error:', error);
            this.view.showStatus('Error collecting DMs', 'error');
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

            if (actions.dodm) {
                await this.handleDMAction(msg.story);
            }

            this.view.showStatus('Automation completed', 'success');
        } catch (error) {
            console.error('Run follow like error:', error);
            this.view.showStatus('Error during automation', 'error');
        }
    }

    /**
     * Handle direct message action
     */
    async handleDMAction(storyData) {
        try {
            if (!storyData.CommentPool || storyData.CommentPool.length === 0) {
                console.warn('No messages in comment pool');
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const message = storyData.CommentPool[randomIndex].tag_name || ':)';

            await this.actionHandler.sendMessage(message, {
                username: this.getCurrentUsername()
            });
        } catch (error) {
            console.error('DM action error:', error);
        }
    }

    /**
     * Handle UpdateAccountTargets message
     */
    async handleUpdateAccountTargets(msg) {
        try {
            this.view.update('<div>Updating account targets...</div>');
            // Find followers of current user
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

            // Check for error conditions
            const errorElements = Array.from(document.querySelectorAll('body'))
                .filter(el => el.innerText?.includes("Sorry, this page isn't available."));

            if (errorElements.length > 0) {
                this.sendMessage('BadTarget', 'Media', '');
                return;
            }

            // Check for email signup redirect
            if (window.location.href.includes('accounts/emailsignup/')) {
                window.location.replace('https://instoo.com/pause');
                return;
            }

            // Gather followers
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
            // Find follower links
            const profileLinks = Array.from(document.querySelectorAll('a[href*="/"]'))
                .filter(link => {
                    const href = link.getAttribute('href');
                    return href && !href.includes('/p/') && !href.includes('hashtag');
                });

            profileLinks.forEach(link => {
                const username = link.getAttribute('href').split('/').filter(p => p)[0];
                if (username) {
                    followers.push({
                        username,
                        user_id: username,
                        full_name: username,
                        user_pic_url: 'icon.png',
                        followed_time: Date.now()
                    });
                }
            });
        } catch (error) {
            console.error('Error gathering followers:', error);
        }

        return followers;
    }

    /**
     * Collect stories from followers
     */
    async collectStories() {
        const stories = [];

        try {
            // Find story elements
            const storyElements = Array.from(document.querySelectorAll('[role="button"][aria-label*="story"]'));

            for (const element of storyElements) {
                const avatar = element.querySelector('img');
                if (avatar) {
                    const username = this.extractUsernameFromAvatar(avatar);
                    if (username) {
                        stories.push({
                            username,
                            user_id: username,
                            full_name: username,
                            user_pic_url: avatar.src,
                            target: this.getCurrentUsername()
                        });
                    }
                }
            }

            this.sendMessage('CollectedStories', 'stories', stories);
        } catch (error) {
            console.error('Error collecting stories:', error);
        }
    }

    /**
     * Collect direct messages
     */
    async collectDMs() {
        const dms = [];

        try {
            // Find DM threads
            const dmElements = Array.from(document.querySelectorAll('[role="button"]'))
                .filter(el => el.getAttribute('aria-label')?.includes('Direct message'));

            for (const element of dmElements) {
                const username = element.getAttribute('aria-label')?.split(' ')[0];
                if (username) {
                    dms.push({
                        username,
                        user_id: username,
                        full_name: username,
                        user_pic_url: 'icon.png'
                    });
                }
            }

            this.sendMessage('CollectedDMs', 'dms', dms);
        } catch (error) {
            console.error('Error collecting DMs:', error);
        }
    }

    /**
     * Handle Timer message - update UI with countdown
     */
    handleTimer(msg) {
        if (msg && msg.Time !== undefined) {
            const timeDisplay = document.getElementById('timer');
            if (timeDisplay) {
                timeDisplay.innerHTML = `${msg.Time.toFixed(0)} seconds till next action`;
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
}

// Initialize on script load
const instagramController = new InstagramController();
instagramController.init();
