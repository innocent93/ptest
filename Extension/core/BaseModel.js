/**
 * BaseModel - Handles data and state management
 * Base class for all data models in the extension
 */

class BaseModel {
    constructor() {
        this.data = {};
        this.observers = [];
    }

    /**
     * Get data by key
     * @param {string} key - Data key
     * @param {*} defaultValue - Default value if key doesn't exist
     * @returns {*} Data value
     */
    getData(key, defaultValue = undefined) {
        return key in this.data ? this.data[key] : defaultValue;
    }

    /**
     * Set data and notify observers
     * @param {string} key - Data key
     * @param {*} value - Data value
     */
    setData(key, value) {
        this.data[key] = value;
        this.notifyObservers(key, value);
    }

    /**
     * Update multiple data values
     * @param {object} updates - Object with key-value pairs
     */
    updateData(updates) {
        Object.keys(updates).forEach(key => {
            this.setData(key, updates[key]);
        });
    }

    /**
     * Add observer function
     * @param {function} callback - Callback(key, value)
     */
    addObserver(callback) {
        this.observers.push(callback);
    }

    /**
     * Remove observer
     * @param {function} callback - Observer function to remove
     */
    removeObserver(callback) {
        this.observers = this.observers.filter(obs => obs !== callback);
    }

    /**
     * Notify all observers
     * @param {string} key - Changed key
     * @param {*} value - New value
     */
    notifyObservers(key, value) {
        this.observers.forEach(callback => {
            try {
                callback(key, value);
            } catch (error) {
                console.error('Observer notification error:', error);
            }
        });
    }

    /**
     * Clear all data
     */
    clear() {
        this.data = {};
    }

    /**
     * Get all data
     * @returns {object} All data
     */
    getAllData() {
        return { ...this.data };
    }
}

/**
 * UserModel - Manages user information
 */
class UserModel extends BaseModel {
    constructor() {
        super();
        this.data = {
            username: '',
            userId: '',
            fullName: '',
            userPicUrl: 'icon.png',
            followedTime: null
        };
    }

    setUser(userData) {
        this.updateData({
            username: userData.username || '',
            userId: userData.user_id || '',
            fullName: userData.full_name || '',
            userPicUrl: userData.user_pic_url || 'icon.png',
            followedTime: userData.followed_time || null
        });
    }

    getUser() {
        return this.getAllData();
    }

    setUsername(username) {
        this.setData('username', username);
    }

    getUsername() {
        return this.getData('username', '');
    }
}

/**
 * ActionModel - Manages action states and statistics
 */
class ActionModel extends BaseModel {
    constructor() {
        super();
        this.data = {
            followPool: 0,
            unfollowPool: 0,
            likePool: 0,
            commentPool: [],
            isFollowing: false,
            isUnfollowing: false,
            isLiking: false,
            isCommenting: false,
            lastAction: null,
            errorCount: 0
        };
    }

    incrementFollowPool() {
        this.setData('followPool', this.getData('followPool', 0) + 1);
    }

    incrementUnfollowPool() {
        this.setData('unfollowPool', this.getData('unfollowPool', 0) + 1);
    }

    incrementLikePool() {
        this.setData('likePool', this.getData('likePool', 0) + 1);
    }

    addToCommentPool(comment) {
        const pool = this.getData('commentPool', []);
        if (!pool.includes(comment)) {
            pool.push(comment);
            this.setData('commentPool', pool);
        }
    }

    recordAction(actionType) {
        this.setData('lastAction', {
            type: actionType,
            timestamp: Date.now()
        });
    }

    recordError(errorMessage) {
        this.setData('errorCount', this.getData('errorCount', 0) + 1);
        this.setData('lastError', {
            message: errorMessage,
            timestamp: Date.now()
        });
    }

    reset() {
        this.clear();
        this.data = {
            followPool: 0,
            unfollowPool: 0,
            likePool: 0,
            commentPool: [],
            isFollowing: false,
            isUnfollowing: false,
            isLiking: false,
            isCommenting: false,
            lastAction: null,
            errorCount: 0
        };
    }
}

/**
 * ConfigModel - Manages user configuration/settings
 */
class ConfigModel extends BaseModel {
    constructor() {
        super();
        this.data = {
            maxFollows: 100,
            maxUnfollows: 100,
            maxLikes: 100,
            minFollowers: 100,
            maxFollowers: 100000,
            minFollowing: 100,
            maxFollowing: 100000,
            minPhotos: 3,
            enableFilters: true,
            currentSpeed: 'medium', // fast, medium, slow
            whitelist: [],
            blacklist: [],
            filters: [],
            enableBackgroundDMs: false
        };
    }

    setConfig(configData) {
        this.updateData(configData);
    }

    getConfig(key) {
        return this.getData(key);
    }
}
