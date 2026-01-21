/**
 * ActionHandler - Handles common social media actions
 * Centralizes action logic following DRY principle
 */

class ActionHandler {
    constructor(controller) {
        this.controller = controller;
        this.delays = Utils.generateRandomDelays();
    }

    /**
     * Follow user action
     * @param {object} userInfo - User information
     * @returns {Promise<boolean>} True if successful
     */
    async follow(userInfo) {
        try {
            const buttons = this.controller.findButtonsByText(['Follow', 'Seguir', "S'abonner", 'Segui', 'Abonnieren']);
            if (buttons.length === 0) {
                console.warn('No follow button found');
                return false;
            }

            await this.controller.clickWithDelay(buttons[0], this.delays.short1);
            
            const actionModel = this.controller.getModel('action');
            if (actionModel) {
                actionModel.incrementFollowPool();
                actionModel.recordAction('follow');
            }

            this.controller.sendMessage('FollowedUserStory', 'User', {
                followed_time: Date.now(),
                full_name: userInfo.full_name || '',
                user_id: userInfo.user_id || '0',
                user_pic_url: userInfo.user_pic_url || 'icon.png',
                username: userInfo.username || ''
            });

            return true;
        } catch (error) {
            console.error('Follow action error:', error);
            return false;
        }
    }

    /**
     * Unfollow user action
     * @param {object} userInfo - User information
     * @returns {Promise<boolean>} True if successful
     */
    async unfollow(userInfo) {
        try {
            const buttons = this.controller.findButtonsByText(['Unfollow', 'Non seguire', 'folgen']);
            if (buttons.length === 0) {
                console.warn('No unfollow button found');
                return false;
            }

            await this.controller.clickWithDelay(buttons[0], this.delays.short2);
            
            const actionModel = this.controller.getModel('action');
            if (actionModel) {
                actionModel.incrementUnfollowPool();
                actionModel.recordAction('unfollow');
            }

            this.controller.sendMessage('UnfollowedUser', 'User', {
                username: userInfo.username || '',
                user_id: userInfo.user_id || userInfo.username || '',
                full_name: userInfo.full_name || userInfo.username || '',
                user_pic_url: userInfo.user_pic_url || 'icon.png'
            });

            return true;
        } catch (error) {
            console.error('Unfollow action error:', error);
            return false;
        }
    }

    /**
     * Like media action
     * @param {object} mediaInfo - Media information
     * @returns {Promise<boolean>} True if successful
     */
    async like(mediaInfo = {}) {
        try {
            // Find like button by aria-label
            const likeButtons = Array.from(document.querySelectorAll('svg[aria-label]'))
                .filter(svg => {
                    const label = svg.getAttribute('aria-label');
                    return ['Like', 'Gefällt mir', 'Mi piace', 'J\'aime', 'Gilla', 'Me gusta'].includes(label);
                });

            if (likeButtons.length === 0) {
                console.warn('No like button found');
                return false;
            }

            await this.controller.clickWithDelay(likeButtons[0].parentNode, this.delays.short3);
            
            const actionModel = this.controller.getModel('action');
            if (actionModel) {
                actionModel.incrementLikePool();
                actionModel.recordAction('like');
            }

            this.controller.sendMessage('LikedMedia', 'Media', {
                caption: mediaInfo.caption || '',
                is_video: mediaInfo.is_video || false,
                media_id: mediaInfo.media_id || 0,
                media_src: mediaInfo.media_src || 'icon.png',
                shortcode: mediaInfo.shortcode || ''
            });

            return true;
        } catch (error) {
            console.error('Like action error:', error);
            return false;
        }
    }

    /**
     * Send direct message
     * @param {string} message - Message text
     * @param {object} recipientInfo - Recipient user info
     * @returns {Promise<boolean>} True if successful
     */
    async sendMessage(message, recipientInfo = {}) {
        try {
            const messageButtons = this.controller.findButtonsByText('Message');
            if (messageButtons.length === 0) {
                console.warn('No message button found');
                return false;
            }

            await this.controller.clickWithDelay(messageButtons[0], this.delays.medium1);
            await Utils.sleep(this.delays.short1);

            // Find and fill textarea
            const textareas = document.getElementsByTagName('textarea');
            let messageInput = null;

            for (let i = 0; i < textareas.length; i++) {
                if (textareas[i].getAttribute('placeholder')?.includes('Message')) {
                    messageInput = textareas[i];
                    break;
                }
            }

            if (!messageInput) {
                console.warn('No message input found');
                return false;
            }

            // Parse template if needed
            const finalMessage = Utils.parseTemplate(message);
            messageInput.value = finalMessage;
            Utils.dispatchEvent(messageInput, 'change');

            await Utils.sleep(this.delays.short2);

            // Click send button
            const sendButtons = this.controller.findButtonsByText('Send');
            if (sendButtons.length > 0) {
                await this.controller.clickWithDelay(sendButtons[0], this.delays.short1);

                this.controller.sendMessage('CommentedMedia', 'Media', {
                    caption: finalMessage,
                    shortcode: recipientInfo.username || '',
                    media_src: 'icon.png'
                });

                return true;
            }

            return false;
        } catch (error) {
            console.error('Send message action error:', error);
            return false;
        }
    }

    /**
     * Comment on media
     * @param {string} comment - Comment text
     * @param {object} mediaInfo - Media information
     * @returns {Promise<boolean>} True if successful
     */
    async comment(comment, mediaInfo = {}) {
        try {
            // Find comment input
            const commentInputs = Array.from(document.querySelectorAll('textarea'))
                .filter(ta => ta.getAttribute('placeholder')?.includes('Comment') || 
                             ta.getAttribute('placeholder')?.includes('Add a comment'));

            if (commentInputs.length === 0) {
                console.warn('No comment input found');
                return false;
            }

            const commentInput = commentInputs[0];
            const finalComment = Utils.parseTemplate(comment);
            
            await this.controller.clickWithDelay(commentInput, this.delays.short1);
            commentInput.value = finalComment;
            Utils.dispatchEvent(commentInput, 'change');

            await Utils.sleep(this.delays.short2);

            const postButtons = this.controller.findButtonsByText('Post');
            if (postButtons.length > 0) {
                await this.controller.clickWithDelay(postButtons[0], this.delays.short1);

                this.controller.sendMessage('CommentedMedia', 'Media', {
                    caption: finalComment,
                    shortcode: mediaInfo.shortcode || '',
                    media_src: 'icon.png'
                });

                return true;
            }

            return false;
        } catch (error) {
            console.error('Comment action error:', error);
            return false;
        }
    }

    /**
     * Apply filters to check if should skip interaction
     * @param {object} profile - Profile data
     * @param {object} config - Configuration with filter rules
     * @returns {object} Result with { shouldSkip: boolean, reason: string }
     */
    async checkProfileFilters(profile, config) {
        if (!config.getData('enableFilters')) {
            return { shouldSkip: false };
        }

        const checks = [
            {
                name: 'minFollowers',
                condition: profile.followers < config.getData('minFollowers', 0),
                message: `Below minimum followers: ${config.getData('minFollowers', 0)}`
            },
            {
                name: 'maxFollowers',
                condition: profile.followers > config.getData('maxFollowers', 1000000),
                message: `Exceeds maximum followers: ${config.getData('maxFollowers', 1000000)}`
            },
            {
                name: 'minPhotos',
                condition: profile.photoCount < config.getData('minPhotos', 3),
                message: `Below minimum photos: ${config.getData('minPhotos', 3)}`
            },
            {
                name: 'filters',
                condition: Utils.containsAny(profile.bio, config.getData('filters', [])),
                message: `Bio contains filtered text`
            }
        ];

        for (const check of checks) {
            if (check.condition) {
                return { shouldSkip: true, reason: check.message };
            }
        }

        return { shouldSkip: false };
    }
}

/**
 * View - Handles UI updates and display
 */

class View {
    constructor(containerId = 'inject') {
        this.containerId = containerId;
        this.ensureContainer();
    }

    /**
     * Ensure container exists in DOM
     */
    ensureContainer() {
        let container = document.getElementById(this.containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = this.containerId;
            container.style.cssText = `
                background-color: white;
                opacity: 0.95;
                position: fixed;
                top: 0;
                right: 0;
                width: 300px;
                height: 100%;
                z-index: 10000;
                overflow-y: auto;
                padding: 20px;
                font-family: Arial, sans-serif;
                box-shadow: -2px 0 10px rgba(0,0,0,0.1);
            `;
            document.body.appendChild(container);
        }
    }

    /**
     * Update display text
     * @param {string} text - HTML content to display
     */
    update(text) {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.innerHTML = text;
        }
    }

    /**
     * Append text to display
     * @param {string} text - HTML to append
     */
    append(text) {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.innerHTML += text;
        }
    }

    /**
     * Show status message
     * @param {string} message - Message to display
     * @param {string} type - Message type (info, success, warning, error)
     */
    showStatus(message, type = 'info') {
        const colors = {
            info: '#2196F3',
            success: '#4CAF50',
            warning: '#FF9800',
            error: '#F44336'
        };
        
        const html = `
            <div style="background-color: ${colors[type] || '#2196F3'}; color: white; padding: 10px; margin-bottom: 10px; border-radius: 4px;">
                ${message}
            </div>
        `;
        this.append(html);
    }

    /**
     * Show action status
     * @param {object} actionStatus - Status object with action details
     */
    showActionStatus(actionStatus) {
        const speed = actionStatus.speed || 'medium';
        const html = `
            <div style="margin: 10px 0; padding: 10px; background-color: #f5f5f5; border-left: 4px solid #2196F3;">
                <strong>Current Speed:</strong> ${speed}<br>
                ${actionStatus.lastAction ? `<strong>Last Action:</strong> ${actionStatus.lastAction}<br>` : ''}
                ${actionStatus.followCount ? `<strong>Followed:</strong> ${actionStatus.followCount}<br>` : ''}
                ${actionStatus.likeCount ? `<strong>Liked:</strong> ${actionStatus.likeCount}<br>` : ''}
                ${actionStatus.unfollowCount ? `<strong>Unfollowed:</strong> ${actionStatus.unfollowCount}<br>` : ''}
            </div>
        `;
        this.append(html);
    }

    /**
     * Clear display
     */
    clear() {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.innerHTML = '';
        }
    }

    /**
     * Hide container
     */
    hide() {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.style.display = 'none';
        }
    }

    /**
     * Show container
     */
    show() {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.style.display = 'block';
        }
    }
}
