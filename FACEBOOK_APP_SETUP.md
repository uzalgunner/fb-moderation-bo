# Facebook Developer App Setup Guide

Complete step-by-step guide to create and configure a Facebook Developer App for the Facebook Comment Moderation Bot.

## 📋 Prerequisites

- A Facebook account
- Access to your Facebook Page (score08)
- Admin access to the page you want to moderate

---

## 🚀 Step-by-Step Guide

### Step 1: Go to Facebook Developers

1. Open your browser and go to: **https://developers.facebook.com/**
2. Log in with your Facebook account
3. If this is your first time, you may need to verify your account

### Step 2: Create a New App

1. Click the **"My Apps"** dropdown in the top right corner
2. Click **"Create App"**
3. You'll see a modal asking **"What do you want your app to do?"**
4. Select one of these use cases (all work, but recommended in order):
   
   **Option 1 (Recommended): "Manage Your Business"**
   - Best for: Comment moderation, page management, content moderation
   - Select this if you see it
   
   **Option 2: "Customer Communication"**
   - Good for: Managing customer interactions, comments, messages
   - Also works well for moderation bots
   
   **Option 3: "Build Connected Experiences"**
   - Generic option that works for any use case
   - Select this if the above options aren't available
   
5. Click **"Next"**

### Step 3: Fill in App Details

1. **App Name**: Enter a name (e.g., "Comment Moderation Bot" or "Score08 Moderation")
2. **App Contact Email**: Enter your email address
3. **Business Account** (optional): 
   - **You can SKIP this!** ✅
   - A normal Facebook Page (like score08) works perfectly for testing
   - Business Account is only needed for advanced features or production use
   - For development/testing, just skip this step
4. Click **"Create App"**

### Step 4: Add Facebook Login Product

1. After creating the app, you'll see the app dashboard
2. Look for **"Add Products"** or a product selection screen
3. Find **"Facebook Login"** and click **"Set Up"** or **"Get Started"**
4. You'll be taken to the Facebook Login configuration page

### Step 5: Configure Facebook Login Settings

1. In the left sidebar, click **"Settings"** under Facebook Login
2. Scroll down to **"Valid OAuth Redirect URIs"**
3. Click **"Add URI"** and add:
   ```
   http://localhost:5001/auth/facebook/callback
   ```
4. Click **"Save Changes"**

**Note**: If you plan to deploy to production later, add your production URL here too.

### Step 6: Get Your App Credentials

1. In the left sidebar, click **"Settings"** → **"Basic"**
2. You'll see:
   - **App ID**: A long number (copy this)
   - **App Secret**: Click **"Show"** next to it to reveal (copy this)
   
   ⚠️ **Important**: Keep your App Secret secure! Never share it publicly.

### Step 7: Configure App Permissions

1. Go to **"App Review"** → **"Permissions and Features"** in the left sidebar
2. You need to request these permissions:
   - `pages_read_engagement` - Read page content and comments
   - `pages_manage_posts` - Manage posts and comments
   - `pages_manage_metadata` - Access page metadata

**For Development Mode** (testing with your own account):
- These permissions are automatically available
- You can test immediately without app review

**For Production** (public use):
- You'll need to submit your app for review
- Provide use case descriptions for each permission
- This can take several days

### Step 8: Add Your Facebook Page

1. Make sure you're an admin of the page you want to moderate (score08)
2. The app will automatically have access to pages you manage when you log in

### Step 9: Update Your .env File

Open your `.env` file in the project root and update it:

```env
JWT_SECRET=I6fqEabCQtXG/W2YTcoLXxqZ2BQe1tzXr/wEaM16he4=
FACEBOOK_APP_ID=your_app_id_from_step_6
FACEBOOK_APP_SECRET=your_app_secret_from_step_6
FACEBOOK_CALLBACK_URL=http://localhost:5001/auth/facebook/callback
```

Replace:
- `your_app_id_from_step_6` with your actual App ID
- `your_app_secret_from_step_6` with your actual App Secret

### Step 10: Restart Docker Containers

```bash
docker-compose down
docker-compose up -d --build
```

---

## 🔍 Verification Checklist

After setup, verify everything is working:

- [ ] App created successfully
- [ ] Facebook Login product added
- [ ] OAuth redirect URI configured: `http://localhost:5001/auth/facebook/callback`
- [ ] App ID copied to `.env` file
- [ ] App Secret copied to `.env` file
- [ ] Docker containers restarted
- [ ] Can access http://localhost:3000
- [ ] Can click "Login with Facebook"
- [ ] OAuth flow completes successfully
- [ ] Can sync comments from your page

---

## 🎯 Testing Your Setup

### Test 1: Check Backend Health

```bash
curl http://localhost:5001/health
```

Expected response:
```json
{
  "success": true,
  "message": "Server is running"
}
```

### Test 2: Login Flow

1. Open http://localhost:3000
2. Click "Login with Facebook"
3. You should be redirected to Facebook
4. Grant permissions to your app
5. You should be redirected back to the dashboard

### Test 3: Sync Comments

1. Go to Dashboard
2. Click "Sync Comments"
3. Enter your Page ID: `score08`
4. Click "Sync"
5. You should see comments being synced

---

## ⚠️ Common Issues & Solutions

### Issue 1: "Invalid OAuth Redirect URI"

**Solution**: 
- Make sure the redirect URI in Facebook matches exactly: `http://localhost:5001/auth/facebook/callback`
- Check for typos or extra spaces
- Make sure you saved the changes in Facebook

### Issue 2: "App Not Setup: This app is still in development mode"

**Solution**:
- This is normal for development
- Add yourself as a test user: Settings → Roles → Test Users
- Or make the app public (not recommended for development)

### Issue 3: "Permissions Not Granted"

**Solution**:
- Make sure you're an admin of the Facebook page
- Check that you granted all permissions during login
- Verify permissions in App Review → Permissions and Features

### Issue 4: "Page Not Found" when syncing

**Solution**:
- Verify you're using the correct Page ID
- Make sure you're an admin of the page
- Check that the page access token is valid

### Issue 5: "Invalid App ID or App Secret"

**Solution**:
- Double-check your `.env` file
- Make sure there are no extra spaces
- Restart Docker containers after updating `.env`

---

## 📱 App Settings Summary

Here's what your Facebook App should have configured:

| Setting | Value |
|---------|-------|
| **App Type** | Business |
| **Product** | Facebook Login |
| **OAuth Redirect URI** | `http://localhost:5001/auth/facebook/callback` |
| **Required Permissions** | `pages_read_engagement`, `pages_manage_posts`, `pages_manage_metadata` |
| **App Mode** | Development (for testing) |

---

## 🔐 Security Best Practices

1. **Never commit `.env` file** to git
2. **Keep App Secret secure** - don't share it publicly
3. **Use different apps** for development and production
4. **Rotate secrets** if they're ever exposed
5. **Review permissions** regularly

---

## 📚 Additional Resources

- [Facebook Developers Documentation](https://developers.facebook.com/docs/)
- [Graph API Reference](https://developers.facebook.com/docs/graph-api)
- [Facebook Login Documentation](https://developers.facebook.com/docs/facebook-login/)
- [Page Access Tokens](https://developers.facebook.com/docs/pages/access-tokens)

---

## 🆘 Need Help?

If you encounter issues:

1. Check the Docker logs: `docker-compose logs backend`
2. Check browser console for errors
3. Verify all `.env` values are correct
4. Make sure ports 3000 and 5001 are available
5. Review Facebook App settings in the dashboard

---

## ✅ Next Steps

After completing this setup:

1. ✅ Test the login flow
2. ✅ Sync comments from your page
3. ✅ Configure moderation thresholds in Settings
4. ✅ Test auto-moderation features
5. ✅ Explore the dashboard and comments list

**Happy Moderating! 🚀**
