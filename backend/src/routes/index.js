const express = require("express");
const router = express.Router();
const commentController = require("../controllers/commentController");
const { authenticateToken, generateToken } = require("../middleware/auth");
const User = require("../models/User");

/**
 * API Routes
 * All routes require authentication
 */

// Mock authentication endpoint for development/testing
router.post("/auth/mock-login", async (req, res) => {
  try {
    // Create or find a test user
    let user = await User.findOne({ facebookId: "test_user_123" });

    if (!user) {
      // Create test user
      user = new User({
        facebookId: "test_user_123",
        name: "Test User",
        email: "test@example.com",
        accessToken: "mock_access_token",
        pageAccessTokens: [], // Will be added when syncing with real Facebook
      });
      await user.save();
    }

    // Generate valid JWT token
    const token = generateToken(user);

    res.json({
      success: true,
      message: "Mock login successful",
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      },
    });
  } catch (error) {
    console.error("Mock login error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create mock user",
    });
  }
});

// Comment routes
router.post(
  "/comments/sync",
  authenticateToken,
  commentController.syncComments,
);
router.post(
  "/comments/re-analyze",
  authenticateToken,
  commentController.reAnalyzeAllComments,
);
router.get("/comments", authenticateToken, commentController.getComments);
router.get(
  "/comments/posts",
  authenticateToken,
  commentController.getPostsWithComments,
);
router.post(
  "/comments/:id/moderate",
  authenticateToken,
  commentController.moderateComment,
);
router.get("/comments/stats", authenticateToken, commentController.getStats);

module.exports = router;
