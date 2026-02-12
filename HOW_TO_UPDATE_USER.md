# How to Write and Update User Data in MongoDB

## Method 1: Using MongoDB Shell (Direct Database Access)

### Connect to MongoDB
```bash
# If running locally
mongosh mongodb://localhost:27017/facebook-moderation

# Or if using Docker
docker exec -it facebook-moderation-mongodb mongosh facebook-moderation
```

### Find a User
```javascript
// Find user by Facebook ID
db.users.findOne({ facebookId: "test_user_123" })

// Find user by email
db.users.findOne({ email: "test@example.com" })

// Find all users
db.users.find({})
```

### Update User Data

#### Update Basic Fields
```javascript
// Update user name
db.users.updateOne(
  { facebookId: "test_user_123" },
  { $set: { name: "New Name" } }
)

// Update email
db.users.updateOne(
  { facebookId: "test_user_123" },
  { $set: { email: "newemail@example.com" } }
)

// Update access token
db.users.updateOne(
  { facebookId: "test_user_123" },
  { $set: { accessToken: "new_access_token_here" } }
)
```

#### Get a Page Access Token (required for Sync)

If you see **"User Access Token Is Not Supported"** or **"A Page access token is required"** when syncing:

1. Open [Graph API Explorer](https://developers.facebook.com/tools/explorer/).
2. Select your app. Under "User or Page", choose **your Page** (e.g. score08) so the token is a **Page** token, not a User token.  
   - Or: with a **User** token, call `GET /me/accounts` and use the `access_token` from the page you want.
3. Ensure these permissions are granted: `pages_read_engagement`, `pages_manage_posts`, `pages_show_list`.
4. Copy the **Page** access token and store it in the user's `pageAccessTokens` (see below). Use the page's numeric **id** as `pageId`.

#### Update Page Access Tokens
```javascript
// Add a new page access token (use the PAGE token from Graph API Explorer / me/accounts)
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $push: { 
      pageAccessTokens: {
        pageId: "625213057542349",
        pageName: "score08",
        accessToken: "your_page_access_token_here"
      }
    }
  }
)

// Update existing page access token
db.users.updateOne(
  { 
    facebookId: "test_user_123",
    "pageAccessTokens.pageId": "625213057542349"
  },
  { 
    $set: { 
      "pageAccessTokens.$.accessToken": "new_page_token_here"
    }
  }
)

// Remove a page access token
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $pull: { 
      pageAccessTokens: { pageId: "625213057542349" }
    }
  }
)
```

#### Update Settings
```javascript
// Update moderation settings
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $set: { 
      "settings.autoModerate": true,
      "settings.toxicityThreshold": 0.8,
      "settings.sentimentThreshold": -0.6,
      "settings.autoHide": true,
      "settings.autoDelete": false
    }
  }
)
```

#### Update Multiple Fields at Once
```javascript
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $set: { 
      name: "Updated Name",
      email: "updated@example.com",
      accessToken: "new_user_token",
      "settings.toxicityThreshold": 0.75
    }
  }
)
```

## Method 2: Using Mongoose in Node.js Code

### Update User in Backend Code

```javascript
const User = require('./models/User');

// Find and update user
async function updateUser() {
  try {
    // Method 1: Find, modify, save
    const user = await User.findOne({ facebookId: 'test_user_123' });
    if (user) {
      user.name = 'New Name';
      user.email = 'newemail@example.com';
      user.accessToken = 'new_token';
      await user.save();
    }

    // Method 2: FindOneAndUpdate (more efficient)
    const updatedUser = await User.findOneAndUpdate(
      { facebookId: 'test_user_123' },
      { 
        $set: { 
          name: 'New Name',
          email: 'newemail@example.com',
          accessToken: 'new_token'
        }
      },
      { new: true } // Return updated document
    );

    // Method 3: UpdateOne (doesn't return document)
    await User.updateOne(
      { facebookId: 'test_user_123' },
      { 
        $set: { 
          name: 'New Name'
        }
      }
    );

    // Update page access tokens
    await User.findOneAndUpdate(
      { facebookId: 'test_user_123' },
      {
        $push: {
          pageAccessTokens: {
            pageId: '625213057542349',
            pageName: 'score08',
            accessToken: 'page_token_here'
          }
        }
      }
    );

    // Update nested settings
    await User.findOneAndUpdate(
      { facebookId: 'test_user_123' },
      {
        $set: {
          'settings.toxicityThreshold': 0.8,
          'settings.autoModerate': true
        }
      }
    );

  } catch (error) {
    console.error('Error updating user:', error);
  }
}
```

## Method 3: Create API Endpoint to Update User

### Add to `backend/src/routes/index.js`:

```javascript
// Update user endpoint
router.put('/user/profile', authenticateToken, async (req, res) => {
  try {
    const { name, email, settings } = req.body;
    const userId = req.user._id;

    const updateData = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (settings) updateData.settings = settings;

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true }
    );

    res.json({
      success: true,
      message: 'User updated successfully',
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update user',
      error: error.message
    });
  }
});

// Update page access tokens
router.post('/user/pages', authenticateToken, async (req, res) => {
  try {
    const { pageId, pageName, accessToken } = req.body;
    const userId = req.user._id;

    // Check if page already exists
    const user = await User.findById(userId);
    const existingPage = user.pageAccessTokens.find(
      p => p.pageId === pageId
    );

    if (existingPage) {
      // Update existing
      existingPage.pageName = pageName;
      existingPage.accessToken = accessToken;
    } else {
      // Add new
      user.pageAccessTokens.push({ pageId, pageName, accessToken });
    }

    await user.save();

    res.json({
      success: true,
      message: 'Page access token updated',
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update page token',
      error: error.message
    });
  }
});
```

## Method 4: Using MongoDB Compass (GUI)

1. **Download MongoDB Compass**: https://www.mongodb.com/products/compass
2. **Connect**: `mongodb://localhost:27017`
3. **Select Database**: `facebook-moderation`
4. **Select Collection**: `users`
5. **Find Document**: Search for `{ facebookId: "test_user_123" }`
6. **Edit**: Click on document and modify fields
7. **Save**: Click "Update" button

## Common Update Operations

### 1. Update User Access Token
```javascript
db.users.updateOne(
  { facebookId: "test_user_123" },
  { $set: { accessToken: "EAAMnARvxYBwBO..." } }
)
```

### 2. Add/Update Page Access Token
```javascript
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $set: { 
      "pageAccessTokens.0.accessToken": "new_page_token",
      "pageAccessTokens.0.pageName": "score08"
    }
  }
)
```

### 3. Update Settings
```javascript
db.users.updateOne(
  { facebookId: "test_user_123" },
  { 
    $set: { 
      "settings.autoModerate": true,
      "settings.toxicityThreshold": 0.7
    }
  }
)
```

### 4. Replace Entire User Document
```javascript
db.users.replaceOne(
  { facebookId: "test_user_123" },
  {
    facebookId: "test_user_123",
    name: "Test User",
    email: "test@example.com",
    accessToken: "new_token",
    pageAccessTokens: [
      {
        pageId: "625213057542349",
        pageName: "score08",
        accessToken: "page_token"
      }
    ],
    settings: {
      autoModerate: true,
      toxicityThreshold: 0.7,
      sentimentThreshold: -0.5,
      autoHide: true,
      autoDelete: false
    }
  }
)
```

## Quick Reference: MongoDB Update Operators

- `$set` - Set field value
- `$unset` - Remove field
- `$inc` - Increment numeric value
- `$push` - Add to array
- `$pull` - Remove from array
- `$addToSet` - Add to array if not exists
- `$pop` - Remove first/last from array

## Example: Complete User Update Script

```javascript
// updateUser.js
const mongoose = require('mongoose');
const User = require('./models/User');

async function updateUser() {
  await mongoose.connect('mongodb://localhost:27017/facebook-moderation');
  
  const user = await User.findOneAndUpdate(
    { facebookId: 'test_user_123' },
    {
      $set: {
        name: 'Updated User Name',
        email: 'updated@example.com',
        accessToken: 'new_user_access_token',
        'settings.toxicityThreshold': 0.8,
        'settings.autoModerate': true
      },
      $push: {
        pageAccessTokens: {
          pageId: '625213057542349',
          pageName: 'score08',
          accessToken: 'new_page_access_token'
        }
      }
    },
    { new: true, upsert: false }
  );
  
  console.log('User updated:', user);
  await mongoose.disconnect();
}

updateUser();
```

## Tips

1. **Always use `$set`** for updating fields to avoid overwriting entire document
2. **Use `{ new: true }`** in `findOneAndUpdate` to get updated document
3. **Use `upsert: true`** to create document if it doesn't exist
4. **Validate data** before updating
5. **Use transactions** for multiple related updates
