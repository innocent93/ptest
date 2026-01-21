/**
 * PinterestController - Pinterest-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles Pinterest-specific automation for growth
 */

class PinterestController extends ContentScriptController {
    constructor() {
        super('pinterest');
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
        this.onMessage('GetPins', (msg) => this.handleGetPins(msg));
        this.onMessage('SavePin', (msg) => this.handleSavePin(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
        this.onMessage('CreatePin', (msg) => this.handleCreatePin(msg));
        this.onMessage('FollowBoard', (msg) => this.handleFollowBoard(msg));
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
            this.view.showStatus('Not logged in to Pinterest', 'warning');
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

            // Check for captcha or blocks
            if (this.detectBlocks()) {
                this.view.showStatus('Pinterest has blocked the action', 'warning');
            }
        }, 5000);
    }

    /**
     * Detect Pinterest action blocks
     */
    detectBlocks() {
        const captcha = document.querySelector('[data-testid="captcha"]');
        const blockMsg = document.querySelector('[data-testid="error-message"]');
        return !!(captcha || (blockMsg?.innerText?.includes('too fast') || 
                            blockMsg?.innerText?.includes('try again')));
    }

    /**
     * Initialize UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'pinterest-automation-ui';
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
     * Fetch user data from Pinterest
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
     * Handle GetPins message
     */
    async handleGetPins(msg) {
        this.view.update('<div>Collecting pins...</div>');
        try {
            await this.collectPins();
        } catch (error) {
            console.error('Get pins error:', error);
            this.view.showStatus('Error collecting pins', 'error');
        }
    }

    /**
     * Handle SavePin message
     */
    async handleSavePin(msg) {
        try {
            if (!msg || !msg.pinId) return;

            // Find save button for pin
            const saveBtn = document.querySelector(`[data-testid="save-button-${msg.pinId}"]`) ||
                          document.querySelector('[data-testid="save-button"]');

            if (saveBtn) {
                saveBtn.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));
                this.view.showStatus('Pin saved successfully', 'success');
            }
        } catch (error) {
            console.error('Save pin error:', error);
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
                { followers: 1000, pins: 100, boards: 10 },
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

            if (actions.dosave) {
                await this.handleSaveAction(msg.story);
            }

            this.view.showStatus('Automation completed', 'success');
        } catch (error) {
            console.error('Run follow like error:', error);
            this.view.showStatus('Error during automation', 'error');
        }
    }

    /**
     * Handle save action
     */
    async handleSaveAction(storyData) {
        try {
            // Find and save random pins on board
            const pins = Array.from(document.querySelectorAll('[data-testid="pin-item"]'));
            if (pins.length === 0) return;

            const randomPin = pins[Utils.getRandomInt(0, pins.length - 1)];
            const saveBtn = randomPin.querySelector('[data-testid="save-button"]');

            if (saveBtn) {
                saveBtn.click();
                await Utils.sleep(Utils.getRandomInt(1000, 2500));
            }
        } catch (error) {
            console.error('Save action error:', error);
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
            if (document.querySelector('[data-testid="error-page"]')) {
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
            const profileLinks = Array.from(document.querySelectorAll('a[href*="/"]'))
                .filter(link => {
                    const href = link.getAttribute('href');
                    return href && href.includes('/') && !href.includes('/pin/');
                });

            profileLinks.forEach(link => {
                const username = link.getAttribute('href').split('/').filter(p => p)[0];
                if (username && username.length > 2) {
                    followers.push({
                        username,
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
     * Collect pins from board
     */
    async collectPins() {
        const pins = [];

        try {
            const pinElements = Array.from(document.querySelectorAll('[data-testid="pin-item"]'));

            for (const element of pinElements) {
                const titleEl = element.querySelector('[data-testid="pin-title"]');
                const authorLink = element.querySelector('a[href*="/"]');

                if (titleEl && authorLink) {
                    pins.push({
                        id: element.getAttribute('data-pin-id'),
                        title: titleEl.innerText,
                        author: this.extractUsernameFromUrl(authorLink.href),
                        image: element.querySelector('img')?.src || '',
                        url: element.getAttribute('href')
                    });
                }
            }

            this.sendMessage('CollectedPins', 'pins', pins);
        } catch (error) {
            console.error('Error collecting pins:', error);
        }
    }

    /**
     * Extract username from Pinterest URL
     */
    extractUsernameFromUrl(url) {
        try {
            const match = url.match(/\/([^/?]+)\//);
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
     * Handle CreatePin message
     */
    async handleCreatePin(msg) {
        try {
            if (!msg || !msg.imageUrl) return;

            // Click create pin button
            const createBtn = document.querySelector('[data-testid="create-pin-button"]');
            if (createBtn) {
                createBtn.click();
                await Utils.sleep(1000);

                // Upload image
                const imageInput = document.querySelector('input[type="file"]');
                if (imageInput) {
                    const event = new Event('change', { bubbles: true });
                    imageInput.dispatchEvent(event);
                    await Utils.sleep(2000);

                    this.view.showStatus('Pin created successfully', 'success');
                }
            }
        } catch (error) {
            console.error('Create pin error:', error);
        }
    }

    /**
     * Handle FollowBoard message
     */
    async handleFollowBoard(msg) {
        try {
            if (!msg || !msg.boardUrl) return;

            // Navigate to board
            window.location.href = msg.boardUrl;
            await Utils.sleep(2000);

            // Click follow button
            const followBtn = document.querySelector('[data-testid="follow-board-button"]') ||
                            document.querySelector('button[aria-label="Follow"]');

            if (followBtn) {
                followBtn.click();
                this.view.showStatus('Board followed successfully', 'success');
            }
        } catch (error) {
            console.error('Follow board error:', error);
        }
    }

    /**
     * Get current username
     */
    getCurrentUsername() {
        try {
            const profileLink = document.querySelector('a[href*="/me/"]') ||
                              document.querySelector('[data-testid="profile-link"]');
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
const pinterestController = new PinterestController();
pinterestController.init();
