# Platform Controller Implementation Guide

## Overview
This guide provides a template and step-by-step instructions for implementing platform-specific controllers for Facebook, LinkedIn, Pinterest, TikTok, and Twitter.

## Template for New Platform Controller

```javascript
/**
 * [PlatformName]Controller - [Platform] specific implementation
 * Inherits from ContentScriptController and implements MVC pattern
 */

class [PlatformName]Controller extends ContentScriptController {
    constructor() {
        super('[platform-name]');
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
        // Register handlers for messages from background script
        this.onMessage('MessageTag', (msg) => this.handleMessageTag(msg));
    }

    /**
     * Initialize controller
     */
    init() {
        this.actionHandler = new ActionHandler(this);
        this.view = new View('inject');
        this.checkPageSecurity();

        $(document).ready(() => {
            this.onDocumentReady();
        });
    }

    /**
     * Called when document is ready
     */
    onDocumentReady() {
        const security = this.checkPageSecurity();
        if (security.blocked) {
            this.handleBlocked(security.reason);
        }
    }

    // Implement platform-specific methods here
}

// Initialize on script load
const [platformName]Controller = new [PlatformName]Controller();
[platformName]Controller.init();
```

---

## Platform-Specific Implementation Details

### Facebook Controller

**Key Differences from Instagram:**
- Different DOM structure and CSS selectors
- "Add Friend" buttons instead of "Follow"
- Different page layout and element hierarchy

**Implementation Steps:**

1. **Selector Updates**:
   ```javascript
   // Override findButtonsByText for Facebook-specific buttons
   findFacebookAddFriendButtons() {
       return Array.from(document.querySelectorAll('[aria-label*="Add friend"]'));
   }
   ```

2. **DOM Navigation**:
   - Update deep nesting paths (e.g., `parentNode.parentNode.parentNode`)
   - Use Facebook's data attributes for more reliable selection
   - Handle different page structures (feed, profile, search results)

3. **Key Features to Implement**:
   - Friend request sending (equivalent to follow)
   - Profile data extraction
   - Feed interaction
   - Message sending

4. **Unique Handlers**:
   - `handleAddFriend(msg)` - Add Facebook friend
   - `handleSendRequest(msg)` - Send friend request
   - `handleFeedInteraction(msg)` - Like/comment on feed

---

### LinkedIn Controller

**Key Differences:**
- Connection requests instead of follows
- Endorsements and skills system
- Different messaging system (InMail)

**Implementation Steps:**

1. **Connection System**:
   ```javascript
   async connectWithUser(userInfo) {
       // Find "Connect" button
       // Fill optional message
       // Send connection request
   }
   ```

2. **Profile Features**:
   - Extract headline, industry, company
   - Handle endorsements
   - Work with LinkedIn API structure

3. **Key Features**:
   - Send connection requests
   - Accept pending connections
   - Message connections
   - Endorse skills

4. **Unique Handlers**:
   - `handleConnectUser(msg)` - Send connection
   - `handleEndorseSkill(msg)` - Endorse skill
   - `handleViewProfile(msg)` - Get profile data

---

### Pinterest Controller

**Key Differences:**
- "Follow" for both users and boards
- Pin saving/repinning
- Different interaction model

**Implementation Steps:**

1. **Follow System**:
   - Follow individual users
   - Follow boards
   - Different button structures for each

2. **Pin Interactions**:
   ```javascript
   async savePin(pinInfo) {
       // Find save/repin button
       // Select board to save to
       // Save pin
   }
   ```

3. **Key Features**:
   - Follow users
   - Follow boards
   - Save/repin pins
   - Create pins (advanced)

4. **Unique Handlers**:
   - `handleFollowBoard(msg)` - Follow Pinterest board
   - `handleSavePin(msg)` - Save pin to board
   - `handleRepinContent(msg)` - Repin content

---

### TikTok Controller

**Key Differences:**
- Video-only platform
- Following and liking short videos
- Different interaction patterns

**Implementation Steps:**

1. **Video Interaction**:
   ```javascript
   async likeVideo() {
       // Find like button (heart icon)
       // Handle video scrolling
       // Track watch time
   }
   ```

2. **Following**:
   - Follow from profile
   - Follow from video
   - Handle different follow states

3. **Key Features**:
   - Like videos
   - Follow creators
   - Comment on videos
   - Watch videos (track engagement)

4. **Unique Handlers**:
   - `handleLikeVideo(msg)` - Like TikTok video
   - `handleFollowCreator(msg)` - Follow creator
   - `handleCommentVideo(msg)` - Comment on video

---

### Twitter Controller

**Key Differences:**
- Follow system similar to Instagram
- Like tweets instead of posts
- Retweet and reply functionality

**Implementation Steps:**

1. **Tweet Interactions**:
   ```javascript
   async likeTweet(tweetInfo) {
       // Find tweet like button
       // Handle dynamic loading
       // Track liked tweets
   }
   ```

2. **Following**:
   - Follow from timeline
   - Follow from profile
   - Handle follow/unfollow toggle

3. **Key Features**:
   - Like tweets
   - Follow users
   - Retweet content
   - Reply to tweets

4. **Unique Handlers**:
   - `handleLikeTweet(msg)` - Like tweet
   - `handleFollowUser(msg)` - Follow Twitter user
   - `handleReplyTweet(msg)` - Reply to tweet

---

## Common Implementation Patterns

### Pattern 1: Element Finding and Clicking

```javascript
// Standard pattern for most platforms
async performAction(actionName) {
    try {
        const button = this.findElementByText('button', actionName);
        if (!button) {
            console.warn(`${actionName} button not found`);
            return false;
        }

        await this.clickWithDelay(button, Utils.getRandomInt(1000, 2000));
        return true;
    } catch (error) {
        console.error(`${actionName} error:`, error);
        return false;
    }
}
```

### Pattern 2: Profile Data Extraction

```javascript
async extractProfileData() {
    const profile = {
        username: this.getCurrentUsername(),
        followers: this.extractFollowerCount(),
        following: this.extractFollowingCount(),
        posts: this.extractPostCount(),
        bio: this.extractBio()
    };
    return profile;
}

extractFollowerCount() {
    const element = document.querySelector('[data-follower-count]');
    const text = element?.innerText || '0';
    return parseInt(text.replace(/[^0-9]/g, ''));
}
```

### Pattern 3: Handling Dynamic Content

```javascript
async waitForAndClick(selector, timeout = 5000) {
    const element = await this.waitForElement(selector, timeout);
    if (element) {
        await this.clickWithDelay(element);
        return true;
    }
    return false;
}
```

### Pattern 4: Error Handling and Recovery

```javascript
async performActionWithRetry(action, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            const result = await action();
            if (result) return true;
        } catch (error) {
            console.error(`Attempt ${i + 1} failed:`, error);
            if (i < maxRetries - 1) {
                await Utils.sleep(Utils.getRandomInt(2000, 5000));
            }
        }
    }
    return false;
}
```

---

## Testing Checklist for New Platform

### Functional Testing
- [ ] User can be followed/connected
- [ ] User can be unfollowed/disconnected
- [ ] Content can be liked
- [ ] Messages can be sent
- [ ] Profile data is correctly extracted
- [ ] Filters are correctly applied
- [ ] Actions happen in correct sequence

### Security Testing
- [ ] Account blocks are detected
- [ ] Password compromise warnings are caught
- [ ] Phishing warnings are caught
- [ ] Unusual activity alerts are caught
- [ ] Logout is triggered on block

### Performance Testing
- [ ] Actions complete within expected time
- [ ] Memory usage is acceptable
- [ ] No infinite loops or hangs
- [ ] Delays are randomized properly

### User Experience Testing
- [ ] Status messages display correctly
- [ ] Progress is visible
- [ ] Errors are clearly communicated
- [ ] UI doesn't interfere with platform UI

---

## Integration with Manifest

Update `manifest.json` to include new controller:

```json
{
  "content_scripts": [
    {
      "matches": ["*://*.facebook.com/*"],
      "js": [
        "jquery-3.5.1.min.js",
        "core/Utils.js",
        "core/BaseModel.js",
        "core/BaseController.js",
        "core/ActionHandler.js",
        "controllers/FacebookController.js"
      ]
    }
  ]
}
```

---

## Debugging Tips

1. **Check Console Errors**: 
   ```javascript
   // Add to controller
   window.addEventListener('error', (e) => {
       console.error('Global error:', e);
   });
   ```

2. **Log Message Handlers**:
   ```javascript
   setupMessageHandlers() {
       this.onMessage('*', (msg) => {
           console.log('Received message:', msg);
       });
   }
   ```

3. **Test DOM Selectors**:
   ```javascript
   // In browser console
   document.querySelectorAll('[your-selector]')
   ```

4. **Monitor State Changes**:
   ```javascript
   const model = controller.getModel('action');
   model.addObserver((key, value) => {
       console.log(`Action state changed: ${key} = ${value}`);
   });
   ```

---

## Performance Optimization Tips

1. **Cache Element Queries**:
   ```javascript
   // Don't: repeated queries
   for (let i = 0; i < 100; i++) {
       document.querySelectorAll('button').length;
   }

   // Do: cache result
   const buttons = Array.from(document.querySelectorAll('button'));
   console.log(buttons.length);
   ```

2. **Use Event Delegation**:
   ```javascript
   document.addEventListener('click', (e) => {
       if (e.target.matches('.follow-button')) {
           // Handle follow
       }
   });
   ```

3. **Debounce Handlers**:
   ```javascript
   const debounce = (fn, delay) => {
       let timeout;
       return function(...args) {
           clearTimeout(timeout);
           timeout = setTimeout(() => fn(...args), delay);
       };
   };
   ```

---

## Estimated Implementation Time

- Facebook: 4-6 hours
- LinkedIn: 6-8 hours
- Pinterest: 4-5 hours
- TikTok: 5-7 hours
- Twitter: 4-6 hours

**Total**: ~25-32 hours for all platforms

---

## Success Criteria

A platform controller is complete when:

1. ✅ All inheritance is used (extends ContentScriptController)
2. ✅ All DRY violations eliminated (uses Utils, ActionHandler)
3. ✅ Models are used for state (User, Action, Config models)
4. ✅ View is used for display (View class)
5. ✅ Message handlers are registered
6. ✅ Security checks are implemented
7. ✅ All platform-specific features work
8. ✅ Code review approved
9. ✅ All tests pass

