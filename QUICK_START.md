# Refactored Extension - Quick Start Guide

## Overview

The extension has been refactored from a monolithic codebase into a professional, maintainable MVC architecture. This guide helps you get started with the new structure.

## Project Structure

```
Extension/
├── core/                          # Core framework
│   ├── Utils.js                   # Utilities (static methods)
│   ├── BaseModel.js               # Data models
│   ├── BaseController.js          # Controllers & messaging
│   └── ActionHandler.js           # Actions & views
├── controllers/                   # Platform controllers
│   ├── InstagramController.js     # Instagram implementation
│   ├── FacebookController.js      # (In development)
│   ├── LinkedInController.js      # (In development)
│   └── ...
├── ARCHITECTURE.md                # Architecture documentation
├── IMPLEMENTATION_GUIDE.md        # Implementation guide
└── manifest.json                  # Extension configuration
```

## Understanding the Architecture

### The 4-Layer Architecture

```
┌─────────────────────────────────────────────────────┐
│  MESSAGE LAYER                                      │
│  Messages from background script via Messenger      │
└────────────────────┬────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────┐
│  CONTROLLER LAYER                                   │
│  Platform-specific logic (InstagramController, etc) │
└────────────────────┬────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
┌───────▼────────┐     ┌─────────▼────────┐
│  MODEL LAYER   │     │  ACTION LAYER    │
│  User, Action, │     │  Follow, Like,   │
│  Config models │     │  Comment, etc    │
└────────────────┘     └──────────┬───────┘
                                  │
                       ┌──────────▼────────┐
                       │  VIEW LAYER       │
                       │  UI Display       │
                       └───────────────────┘
```

## Key Concepts

### 1. Models - Data Management
Models hold application state and notify observers of changes.

```javascript
// Get a model
const userModel = controller.getModel('user');

// Set data
userModel.setUser({ username: 'john', userId: '123' });

// Subscribe to changes
userModel.addObserver((key, value) => {
    console.log(`${key} changed to ${value}`);
});

// Get data
const username = userModel.getUsername();
```

### 2. Controllers - Business Logic
Controllers orchestrate actions and handle messages.

```javascript
class InstagramController extends ContentScriptController {
    // Setup happens in constructor
    constructor() {
        super('instagram');
        this.setupModels();
    }

    // Handle messages from background
    setupMessageHandlers() {
        this.onMessage('FollowUser', (msg) => this.handleFollowUser(msg));
    }

    // Implement message handlers
    async handleFollowUser(msg) {
        const success = await this.actionHandler.follow(msg.User);
        this.view.showStatus(success ? 'Followed!' : 'Failed');
    }
}
```

### 3. Actions - Interaction Logic
ActionHandler encapsulates all social media interactions.

```javascript
// All actions are centralized and reusable
const actionHandler = new ActionHandler(controller);

await actionHandler.follow(userInfo);
await actionHandler.like(mediaInfo);
await actionHandler.sendMessage(text, recipientInfo);
```

### 4. Views - UI Display
View class handles all display updates.

```javascript
// Create view
const view = new View('inject');

// Display messages
view.showStatus('Processing...', 'info');
view.showActionStatus({ followCount: 5, likeCount: 10 });
view.update('<div>Custom HTML</div>');
```

## Working with the Refactored Code

### Creating a New Platform Controller

1. **Extend ContentScriptController**:
```javascript
class FacebookController extends ContentScriptController {
    constructor() {
        super('facebook');
        this.setupModels();
    }
}
```

2. **Setup Models**:
```javascript
setupModels() {
    this.registerModel('user', new UserModel());
    this.registerModel('action', new ActionModel());
    this.registerModel('config', new ConfigModel());
}
```

3. **Setup Message Handlers**:
```javascript
setupMessageHandlers() {
    this.onMessage('FollowUser', (msg) => this.handleFollowUser(msg));
    this.onMessage('RunFollowLike', (msg) => this.handleRunFollowLike(msg));
}
```

4. **Implement Handlers**:
```javascript
async handleFollowUser(msg) {
    try {
        const success = await this.actionHandler.follow(msg.User);
        if (success) {
            this.view.showStatus('User followed!', 'success');
        }
    } catch (error) {
        this.view.showStatus('Error following user', 'error');
    }
}
```

### Using Utilities

Instead of defining helper functions everywhere, use the Utils class:

```javascript
// Random number
Utils.getRandomInt(1000, 5000);

// Cookie
Utils.getCookie('session_id');

// Element finding
Utils.findElementByText('button', 'Follow');

// Event dispatching
Utils.dispatchEvent(element, 'change');

// Template parsing
Utils.parseTemplate('Hello {name|user|guest}!');

// Sleep
await Utils.sleep(2000);
```

### Accessing Models

```javascript
// From controller
const userModel = this.getModel('user');
const actionModel = this.getModel('action');
const configModel = this.getModel('config');

// Setting user data
userModel.setUser({ username: 'john' });

// Tracking actions
actionModel.incrementFollowPool();
actionModel.recordAction('like');
actionModel.recordError('Element not found');

// Configuration
configModel.setConfig({ maxFollows: 100, maxLikes: 50 });
const max = configModel.getConfig('maxFollows');
```

### Security Checks

Controllers automatically check for security issues:

```javascript
// This happens in onDocumentReady()
const security = this.checkPageSecurity();
if (security.blocked) {
    this.handleBlocked(security.reason); // Auto logout
}

// Custom security monitoring
setupPageSecurityMonitoring() {
    setInterval(() => {
        const security = this.checkPageSecurity();
        if (security.blocked) {
            this.handleBlocked(security.reason);
        }
    }, 5000);
}
```

## Manifest.json Integration

When adding a new controller, update manifest.json:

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

## Common Patterns

### Pattern 1: Execute Action with Delays

```javascript
async performAction(action, delayMs = 1000) {
    await this.executeWithDelay(action, delayMs);
}

// Usage
await this.performAction(() => {
    Utils.clickElement(followButton);
}, 2000);
```

### Pattern 2: Click Element with Delay

```javascript
// Easy method
await this.clickWithDelay(element, 1500);
```

### Pattern 3: Wait for Element

```javascript
const element = await this.waitForElement('.follow-button', 5000);
if (element) {
    await this.clickWithDelay(element);
}
```

### Pattern 4: Handle Errors

```javascript
try {
    const success = await this.actionHandler.follow(userInfo);
    if (!success) {
        this.view.showStatus('Failed to follow', 'warning');
    }
} catch (error) {
    console.error('Follow error:', error);
    this.view.showStatus('Error following user', 'error');
    actionModel.recordError(`Follow failed: ${error.message}`);
}
```

### Pattern 5: Update UI

```javascript
// Show status
this.view.showStatus('Following user...', 'info');

// Show action status
this.view.showActionStatus({
    speed: 'medium',
    followCount: 10,
    likeCount: 25,
    lastAction: 'like'
});

// Update custom HTML
this.view.update(`
    <div>
        <strong>Status:</strong> Processing
        <br>
        <strong>Followed:</strong> ${followCount}
    </div>
`);
```

## Testing Your Controller

### Basic Test
1. Add breakpoints in your controller
2. Open extension in Chrome DevTools
3. Trigger actions and verify:
   - Models update correctly
   - Actions execute as expected
   - View displays correct information
   - Messages send properly

### Debugging Tips
```javascript
// Check if model data is correct
console.log(controller.getModel('user').getAllData());

// Monitor action execution
const actionModel = controller.getModel('action');
actionModel.addObserver((key, value) => {
    console.log('Action changed:', key, value);
});

// Check messages being received
controller.messenger.onMessage('*', (msg) => {
    console.log('Message received:', msg);
});
```

## Documentation References

- **ARCHITECTURE.md**: Detailed architecture documentation
- **IMPLEMENTATION_GUIDE.md**: Platform-specific implementation details
- **Code Comments**: Inline documentation in all core files

## Common Issues & Solutions

### Issue: "controller not defined"
**Solution**: Ensure controller is initialized at bottom of script:
```javascript
const facebookController = new FacebookController();
facebookController.init();
```

### Issue: "Model not found"
**Solution**: Register model in setupModels():
```javascript
setupModels() {
    this.registerModel('user', new UserModel()); // Don't forget this!
}
```

### Issue: "Message handler not called"
**Solution**: Register handler in setupMessageHandlers():
```javascript
setupMessageHandlers() {
    this.onMessage('YourTag', (msg) => this.handleYourMessage(msg));
}
```

### Issue: "Element not found"
**Solution**: Check selectors in browser console:
```javascript
// In DevTools console
document.querySelectorAll('.follow-button')
Utils.findElementByText('button', 'Follow')
```

## Performance Tips

1. **Cache DOM queries**: Don't query same elements repeatedly
2. **Use debouncing**: For frequently-called handlers
3. **Lazy load**: Only init components when needed
4. **Batch updates**: Combine multiple model updates

## Best Practices

1. ✅ Always use models for state (not global variables)
2. ✅ Always use ActionHandler for actions (not custom code)
3. ✅ Always use View for display (not direct DOM manipulation)
4. ✅ Use Utils for common operations
5. ✅ Add error handling with try-catch
6. ✅ Log important events to console
7. ✅ Use meaningful variable names
8. ✅ Add comments for complex logic

## Support & Resources

- **Architecture**: See ARCHITECTURE.md
- **Implementation**: See IMPLEMENTATION_GUIDE.md
- **Code Examples**: See InstagramController.js
- **Issues**: Check console for errors and debug using browser DevTools

