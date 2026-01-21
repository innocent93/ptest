/**
 * TwitterController - Twitter-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles Twitter/X-specific automation for account growth
 */

class TwitterController extends ContentScriptController {
    constructor() {
        super('twitter');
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
        this.onMessage('GetTweets', (msg) => this.handleGetTweets(msg));
        this.onMessage('RetweetTweet', (msg) => this.handleRetweetTweet(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
        this.onMessage('BookmarkTweet', (msg) => this.handleBookmarkTweet(msg));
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
        if (window.location.href.includes('login')) {
            this.view.showStatus('Not logged in to Twitter', 'warning');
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

            // Check for action rate limits
            if (this.detectRateLimit()) {
                this.view.showStatus('Rate limit detected - slowing down actions', 'warning');
            }
        }, 5000);
    }

    /**
     * Detect Twitter rate limits
     */
    detectRateLimit() {
        const error = document.querySelector('[role="alert"]');
        return error?.innerText?.includes('try again') || 
               error?.innerText?.includes('too many requests');
    }

    /**
     * Initialize UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'twitter-automation-ui';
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
     * Fetch user data from Twitter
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
     * Handle GetTweets message
     */
    async handleGetTweets(msg) {
        this.view.update('<div>Collecting tweets from feed...</div>');
        try {
            await this.collectTweets();
        } catch (error) {
            console.error('Get tweets error:', error);
            this.view.showStatus('Error collecting tweets', 'error');
        }
    }

    /**
     * Handle RetweetTweet message
     */
    async handleRetweetTweet(msg) {
        try {
            if (!msg || !msg.tweetId) return;

            // Find tweet by ID
            const tweet = document.querySelector(`[data-testid="tweet-${msg.tweetId}"]`);
            if (tweet) {
                const retweetBtn = tweet.querySelector('[data-testid="retweet"]');
                if (retweetBtn) {
                    retweetBtn.click();
                    await Utils.sleep(Utils.getRandomInt(500, 1500));

                    // Confirm retweet
                    const confirmBtn = document.querySelector('[data-testid="retweetConfirm"]');
                    if (confirmBtn) {
                        confirmBtn.click();
                    }

                    this.view.showStatus('Tweet retweeted successfully', 'success');
                }
            }
        } catch (error) {
            console.error('Retweet error:', error);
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
                { followers: 1000, tweets: 100, engagement: 10 },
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

            if (actions.doretweet && msg.story.CommentPool) {
                await this.handleRetweetAction(msg.story);
            }

            if (actions.doreply && msg.story.CommentPool) {
                await this.handleReplyAction(msg.story);
            }

            this.view.showStatus('Automation completed', 'success');
        } catch (error) {
            console.error('Run follow like error:', error);
            this.view.showStatus('Error during automation', 'error');
        }
    }

    /**
     * Handle retweet action
     */
    async handleRetweetAction(storyData) {
        try {
            // Find tweet on page and retweet
            const tweets = Array.from(document.querySelectorAll('[data-testid="tweet"]'));
            if (tweets.length === 0) return;

            const randomTweet = tweets[Utils.getRandomInt(0, tweets.length - 1)];
            const retweetBtn = randomTweet.querySelector('[data-testid="retweet"]');

            if (retweetBtn) {
                retweetBtn.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));

                const confirmBtn = document.querySelector('[data-testid="retweetConfirm"]');
                if (confirmBtn) {
                    confirmBtn.click();
                    await Utils.sleep(Utils.getRandomInt(1000, 2500));
                }
            }
        } catch (error) {
            console.error('Retweet action error:', error);
        }
    }

    /**
     * Handle reply action
     */
    async handleReplyAction(storyData) {
        try {
            if (!storyData.CommentPool || storyData.CommentPool.length === 0) {
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const reply = storyData.CommentPool[randomIndex].tag_name || 'Great tweet!';

            // Find tweet and reply
            const tweets = Array.from(document.querySelectorAll('[data-testid="tweet"]'));
            if (tweets.length === 0) return;

            const randomTweet = tweets[Utils.getRandomInt(0, tweets.length - 1)];
            const replyBtn = randomTweet.querySelector('[data-testid="reply"]');

            if (replyBtn) {
                replyBtn.click();
                await Utils.sleep(Utils.getRandomInt(1000, 2000));

                // Type reply
                const replyBox = document.querySelector('[data-testid="tweetTextarea"]');
                if (replyBox) {
                    replyBox.value = reply;
                    
                    // Submit reply
                    const submitBtn = document.querySelector('[data-testid="tweetButtonSubmit"]');
                    if (submitBtn) {
                        submitBtn.click();
                        await Utils.sleep(Utils.getRandomInt(1500, 3000));
                    }
                }
            }
        } catch (error) {
            console.error('Reply action error:', error);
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
     * Collect tweets from feed
     */
    async collectTweets() {
        const tweets = [];

        try {
            const tweetElements = Array.from(document.querySelectorAll('[data-testid="tweet"]'));

            for (const element of tweetElements) {
                const authorLink = element.querySelector('a[href*="/"]');
                const tweetText = element.querySelector('[data-testid="tweet-text"]');
                const timestamp = element.querySelector('time');

                if (authorLink && tweetText) {
                    const username = this.extractUsernameFromUrl(authorLink.href);
                    if (username) {
                        tweets.push({
                            id: element.getAttribute('data-tweet-id'),
                            username,
                            user_id: username.replace('@', ''),
                            text: tweetText.innerText,
                            timestamp: timestamp?.dateTime,
                            likes: element.querySelector('[data-testid="like-count"]')?.innerText || '0',
                            retweets: element.querySelector('[data-testid="retweet-count"]')?.innerText || '0',
                            user_pic_url: element.querySelector('img')?.src || 'icon.png'
                        });
                    }
                }
            }

            this.sendMessage('CollectedTweets', 'tweets', tweets);
        } catch (error) {
            console.error('Error collecting tweets:', error);
        }
    }

    /**
     * Extract username from Twitter URL
     */
    extractUsernameFromUrl(url) {
        try {
            if (url.includes('/@')) {
                return url.split('/@')[1].split('/')[0];
            }
            return null;
        } catch (error) {
            return null;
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
     * Handle BookmarkTweet message
     */
    async handleBookmarkTweet(msg) {
        try {
            if (!msg || !msg.tweetId) return;

            // Find tweet by ID
            const tweet = document.querySelector(`[data-testid="tweet-${msg.tweetId}"]`);
            if (tweet) {
                const bookmarkBtn = tweet.querySelector('[data-testid="bookmark"]');
                if (bookmarkBtn) {
                    bookmarkBtn.click();
                    await Utils.sleep(Utils.getRandomInt(500, 1500));
                    this.view.showStatus('Tweet bookmarked successfully', 'success');
                }
            }
        } catch (error) {
            console.error('Bookmark tweet error:', error);
        }
    }

    /**
     * Get current username
     */
    getCurrentUsername() {
        try {
            const profileLink = document.querySelector('[data-testid="profile-link"]') ||
                              document.querySelector('a[href*="/home"]');
            if (profileLink) {
                return profileLink.innerText || 'unknown';
            }
            return 'unknown';
        } catch (error) {
            return 'unknown';
        }
    }
}

// Initialize on script load
const twitterController = new TwitterController();
twitterController.init();
