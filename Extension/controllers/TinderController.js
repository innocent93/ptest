/**
 * TinderController - Tinder-specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 * Handles Tinder-specific automation for profile growth
 */

class TinderController extends ContentScriptController {
    constructor() {
        super('tinder');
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
        this.onMessage('LikeProfile', (msg) => this.handleLikeProfile(msg));
        this.onMessage('PassProfile', (msg) => this.handlePassProfile(msg));
        this.onMessage('SendMessage', (msg) => this.handleSendMessage(msg));
        this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
        this.onMessage('UpdateAccountTargets', (msg) => this.handleUpdateAccountTargets(msg));
        this.onMessage('GatherAccountTargets', (msg) => this.handleGatherAccountTargets(msg));
        this.onMessage('Timer', (msg) => this.handleTimer(msg));
        this.onMessage('GetUserData', (msg) => this.handleGetUserData(msg));
        this.onMessage('SuperLike', (msg) => this.handleSuperLike(msg));
        this.onMessage('GetMatches', (msg) => this.handleGetMatches(msg));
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
        if (window.location.href.includes('login') || !document.querySelector('[data-testid="card"]')) {
            this.view.showStatus('Not logged in to Tinder or card stack not found', 'warning');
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

            // Check for swipe rate limits
            if (this.detectSwipeLimit()) {
                this.view.showStatus('Swipe limit reached - slow down', 'warning');
            }

            // Check if out of profiles
            if (this.detectOutOfProfiles()) {
                this.view.showStatus('Out of profiles in your area', 'info');
            }
        }, 5000);
    }

    /**
     * Detect Tinder swipe limits
     */
    detectSwipeLimit() {
        return !!document.querySelector('[data-testid="swipe-limit-modal"]');
    }

    /**
     * Detect if out of profiles
     */
    detectOutOfProfiles() {
        const message = document.querySelector('[data-testid="out-of-profiles"]');
        return !!message?.innerText?.includes('No more profiles');
    }

    /**
     * Initialize UI
     */
    initializeUI() {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'tinder-automation-ui';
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
     * Fetch user data from Tinder
     */
    fetchUserData(username) {
        try {
            const profileName = document.querySelector('[data-testid="profile-name"]')?.innerText;
            const age = document.querySelector('[data-testid="profile-age"]')?.innerText;
            const location = document.querySelector('[data-testid="profile-location"]')?.innerText;
            const matchCount = document.querySelector('[data-testid="match-count"]')?.innerText;

            this.setCurrentUser({
                username,
                full_name: profileName,
                age: age,
                location: location,
                matches: matchCount
            });

            this.sendMessage('userData', 'User', {
                username,
                full_name: profileName,
                age: age,
                location: location,
                matches: matchCount
            });
        } catch (error) {
            console.error('Error fetching user data:', error);
        }
    }

    /**
     * Handle LikeProfile message
     */
    async handleLikeProfile(msg) {
        try {
            // Find like button
            const likeBtn = document.querySelector('[data-testid="like-button"]') ||
                          document.querySelector('button[aria-label="Like"]');

            if (likeBtn) {
                likeBtn.click();
                await Utils.sleep(Utils.getRandomInt(300, 800));
                this.view.showStatus('Profile liked', 'success');
            }
        } catch (error) {
            console.error('Like profile error:', error);
        }
    }

    /**
     * Handle PassProfile message
     */
    async handlePassProfile(msg) {
        try {
            // Find pass button
            const passBtn = document.querySelector('[data-testid="pass-button"]') ||
                          document.querySelector('button[aria-label="Pass"]');

            if (passBtn) {
                passBtn.click();
                await Utils.sleep(Utils.getRandomInt(300, 800));
                this.view.showStatus('Profile passed', 'success');
            }
        } catch (error) {
            console.error('Pass profile error:', error);
        }
    }

    /**
     * Handle SendMessage message
     */
    async handleSendMessage(msg) {
        try {
            if (!msg || !msg.message) return;

            // Find message input
            const messageInput = document.querySelector('[data-testid="message-input"]');
            if (messageInput) {
                messageInput.click();
                await Utils.sleep(500);
                messageInput.value = msg.message;

                // Send message
                const sendBtn = document.querySelector('[data-testid="send-button"]');
                if (sendBtn) {
                    sendBtn.click();
                    await Utils.sleep(Utils.getRandomInt(1000, 2000));
                    this.view.showStatus('Message sent', 'success');
                }
            }
        } catch (error) {
            console.error('Send message error:', error);
        }
    }

    /**
     * Handle RunFollowLike message - execute swiping automation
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
            this.view.showStatus('Starting swiping automation...', 'info');

            // Check profile filters
            const filterResult = await this.actionHandler.checkProfileFilters(
                { age: 25, distance: 5, photos: 3 },
                config
            );

            if (filterResult.shouldSkip && config.getData('enableFilters')) {
                this.view.showStatus(`Skipped: ${filterResult.reason}`, 'warning');
                return;
            }

            // Execute swipe action based on config
            const actions = msg.story.doactions || {};

            if (actions.dolike) {
                await this.handleLikeProfile({});
            } else if (actions.dopass) {
                await this.handlePassProfile({});
            }

            // Send message if configured
            if (actions.dosendmessage && msg.story.CommentPool) {
                await this.handleMessageAction(msg.story);
            }

            this.view.showStatus('Swiping completed', 'success');
        } catch (error) {
            console.error('Run automation error:', error);
            this.view.showStatus('Error during automation', 'error');
        }
    }

    /**
     * Handle message action for matched users
     */
    async handleMessageAction(storyData) {
        try {
            if (!storyData.CommentPool || storyData.CommentPool.length === 0) {
                return;
            }

            const randomIndex = Utils.getRandomInt(0, storyData.CommentPool.length - 1);
            const message = storyData.CommentPool[randomIndex].tag_name || 'Hey! 😊';

            await this.handleSendMessage({ message });
        } catch (error) {
            console.error('Message action error:', error);
        }
    }

    /**
     * Handle UpdateAccountTargets message
     */
    async handleUpdateAccountTargets(msg) {
        try {
            this.view.update('<div>Updating matches...</div>');
            const matches = await this.gatherMatches();
            this.sendMessage('UpdatedTargets', 'matches', matches);
        } catch (error) {
            console.error('Update targets error:', error);
        }
    }

    /**
     * Handle GatherAccountTargets message - get profiles from feed
     */
    async handleGatherAccountTargets(msg) {
        try {
            this.view.update('<div>Gathering profiles...</div>');

            // Check for errors
            if (document.querySelector('[data-testid="error-page"]')) {
                this.sendMessage('BadTarget', 'Media', '');
                return;
            }

            // Get current profile info
            const profiles = await this.collectProfiles();
            this.sendMessage('GatheredTargets', 'profiles', profiles);

        } catch (error) {
            console.error('Gather targets error:', error);
        }
    }

    /**
     * Gather matches
     */
    async gatherMatches() {
        const matches = [];

        try {
            // Click matches tab
            const matchesTab = document.querySelector('[data-testid="matches-tab"]');
            if (matchesTab) {
                matchesTab.click();
                await Utils.sleep(1500);
            }

            // Find match elements
            const matchElements = Array.from(document.querySelectorAll('[data-testid="match-item"]'));

            matchElements.forEach(element => {
                const nameEl = element.querySelector('[data-testid="match-name"]');
                const avatarEl = element.querySelector('img');

                if (nameEl) {
                    matches.push({
                        name: nameEl.innerText,
                        user_id: nameEl.innerText.toLowerCase(),
                        full_name: nameEl.innerText,
                        user_pic_url: avatarEl?.src || 'icon.png',
                        matched_time: Date.now()
                    });
                }
            });

            return matches;
        } catch (error) {
            console.error('Error gathering matches:', error);
        }

        return matches;
    }

    /**
     * Collect current profiles visible
     */
    async collectProfiles() {
        const profiles = [];

        try {
            // Get current card
            const card = document.querySelector('[data-testid="card"]');
            if (!card) return profiles;

            const nameEl = card.querySelector('[data-testid="card-name"]');
            const ageEl = card.querySelector('[data-testid="card-age"]');
            const locationEl = card.querySelector('[data-testid="card-location"]');
            const bioEl = card.querySelector('[data-testid="card-bio"]');
            const photoEl = card.querySelector('img');

            if (nameEl) {
                profiles.push({
                    name: nameEl.innerText,
                    age: ageEl?.innerText,
                    location: locationEl?.innerText,
                    bio: bioEl?.innerText,
                    photo: photoEl?.src,
                    user_id: nameEl.innerText.toLowerCase()
                });
            }

            return profiles;
        } catch (error) {
            console.error('Error collecting profiles:', error);
        }

        return profiles;
    }

    /**
     * Handle Timer message
     */
    handleTimer(msg) {
        if (msg && msg.Time !== undefined) {
            this.view.showStatus(`Next swipe in ${msg.Time.toFixed(0)}s`, 'info');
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
     * Handle SuperLike message
     */
    async handleSuperLike(msg) {
        try {
            // Find super like button
            const superLikeBtn = document.querySelector('[data-testid="superlike-button"]') ||
                                document.querySelector('button[aria-label="Super Like"]');

            if (superLikeBtn) {
                superLikeBtn.click();
                await Utils.sleep(Utils.getRandomInt(500, 1500));
                this.view.showStatus('Profile super liked', 'success');
            }
        } catch (error) {
            console.error('Super like error:', error);
        }
    }

    /**
     * Handle GetMatches message
     */
    async handleGetMatches(msg) {
        this.view.update('<div>Loading matches...</div>');
        try {
            const matches = await this.gatherMatches();
            this.sendMessage('CollectedMatches', 'matches', matches);
        } catch (error) {
            console.error('Get matches error:', error);
            this.view.showStatus('Error collecting matches', 'error');
        }
    }

    /**
     * Get current username (from profile)
     */
    getCurrentUsername() {
        try {
            const profileName = document.querySelector('[data-testid="profile-name"]')?.innerText;
            return profileName?.toLowerCase() || 'unknown';
        } catch (error) {
            return 'unknown';
        }
    }
}

// Initialize on script load
const tinderController = new TinderController();
tinderController.init();
