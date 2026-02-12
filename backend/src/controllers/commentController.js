const Comment = require("../models/Comment");
const User = require("../models/User");
const moderationService = require("../services/moderationService");
const facebookService = require("../services/facebookService");

/**
 * Comment Controller
 * Handles all comment-related operations
 */

/**
 * Sync comments from Facebook
 * POST /api/comments/sync
 */
async function syncComments(req, res) {
  try {
    const user = req.user;
    const { pageId } = req.body;

    if (!pageId) {
      return res.status(400).json({
        success: false,
        message: "Page ID is required",
      });
    }

    // Find page access token
    const page = user.pageAccessTokens.find((p) => p.pageId === pageId);
    if (!page) {
      return res.status(404).json({
        success: false,
        message: "Page not found or access denied",
      });
    }

    // Fetch comments from Facebook
    const fbResult = await facebookService.fetchAllPageComments(
      pageId,
      page.accessToken,
    );
    const fbComments = fbResult.comments || [];
    const fbPosts = fbResult.posts || {};

    console.log(`Processing ${fbComments.length} comments from Facebook...`);

    let newCommentsCount = 0;
    let updatedCommentsCount = 0;
    let errorCount = 0;
    let deletedCount = 0;

    // Get all existing comments for this page (to check which ones are missing)
    const postIds = Object.keys(fbPosts);
    const existingComments =
      postIds.length > 0
        ? await Comment.find({ postId: { $in: postIds } })
        : [];
    const fbCommentIds = new Set(fbComments.map((c) => c.id));

    console.log(
      `📊 Found ${existingComments.length} existing comments in database for these posts`,
    );

    // Mark comments as deleted if they exist in DB but not in Facebook response (deleted by user/FB/our system)
    for (const existingComment of existingComments) {
      if (
        !fbCommentIds.has(existingComment.facebookId) &&
        existingComment.status !== "deleted"
      ) {
        console.log(
          `  🗑️  Comment ${existingComment.facebookId} not found in Facebook - marking as deleted (deletedExternally)`,
        );
        existingComment.status = "deleted";
        existingComment.deletedExternally = true;
        existingComment.moderatedAt = new Date();
        await existingComment.save();
        deletedCount++;
      } else if (
        !fbCommentIds.has(existingComment.facebookId) &&
        existingComment.status === "deleted"
      ) {
        if (!existingComment.deletedExternally) {
          existingComment.deletedExternally = true;
          await existingComment.save();
        }
      }
    }

    // Group comments by post for response
    const postsWithComments = {};

    // Process each comment
    for (const fbComment of fbComments) {
      try {
        // Check if comment already exists
        let comment = await Comment.findOne({ facebookId: fbComment.id });

        // Track post and comment info for response
        const currentPostId = fbComment.postId || "unknown";
        if (!postsWithComments[currentPostId]) {
          const postData = fbPosts[currentPostId] || {};
          postsWithComments[currentPostId] = {
            postId: currentPostId,
            postMessage: postData.message || "",
            postCreatedTime: postData.created_time || null,
            totalComments: 0,
            newComments: 0,
            existingComments: 0,
            comments: [],
          };
        }

        if (comment) {
          updatedCommentsCount++;
          postsWithComments[currentPostId].existingComments++;
          postsWithComments[currentPostId].totalComments++;
          postsWithComments[currentPostId].comments.push({
            id: fbComment.id,
            message: fbComment.message || "",
            from: fbComment.from || { id: "unknown", name: "Unknown User" },
            created_time: fbComment.created_time,
            status: "existing",
          });
          console.log(`  ⏭ Comment ${fbComment.id} already exists, skipping`);
          continue; // Skip already processed comments
        }

        // Validate required fields
        if (!fbComment.id) {
          console.error(`  ✗ Comment missing ID:`, fbComment);
          errorCount++;
          continue;
        }

        if (!fbComment.message && fbComment.message !== "") {
          console.warn(
            `  ⚠ Comment ${fbComment.id} has no message, using empty string`,
          );
        }

        // Analyze comment with AI
        const analysis = await moderationService.analyzeComment(
          fbComment.message || "",
        );

        // Determine moderation action
        const status = moderationService.getModerationAction(
          analysis,
          user.settings,
        );

        // Ensure 'from' field has required properties
        let fromField = { id: "unknown", name: "Unknown User" };
        if (fbComment.from) {
          fromField = {
            id: fbComment.from.id || "unknown",
            name: fbComment.from.name || "Unknown User",
          };
        }

        // Create new comment
        comment = new Comment({
          facebookId: fbComment.id,
          postId: fbComment.postId,
          message: fbComment.message || "",
          from: fromField,
          createdTime: new Date(fbComment.created_time),
          toxicityScore: analysis.toxicityScore,
          sentimentScore: analysis.sentimentScore,
          isHateful: analysis.isHateful,
          isNegative: analysis.isNegative,
          status: status,
          autoModerated: status !== "pending",
        });

        await comment.save();
        newCommentsCount++;

        // Track new comment
        const newPostId = fbComment.postId || "unknown";
        if (!postsWithComments[newPostId]) {
          const postData = fbPosts[newPostId] || {};
          postsWithComments[newPostId] = {
            postId: newPostId,
            postMessage: postData.message || "",
            postCreatedTime: postData.created_time || null,
            totalComments: 0,
            newComments: 0,
            existingComments: 0,
            comments: [],
          };
        }
        postsWithComments[newPostId].newComments++;
        postsWithComments[newPostId].totalComments++;
        postsWithComments[newPostId].comments.push({
          id: fbComment.id,
          message: fbComment.message || "",
          from: fbComment.from || { id: "unknown", name: "Unknown User" },
          created_time: fbComment.created_time,
          status: "new",
        });

        console.log(
          `  ✓ Saved comment ${fbComment.id}: "${(fbComment.message || "").substring(0, 50)}..."`,
        );

        // Apply Facebook actions if auto-moderated
        if (status === "hidden") {
          try {
            await facebookService.hideComment(fbComment.id, page.accessToken);
          } catch (error) {
            console.error("Failed to hide comment on Facebook:", error);
          }
        } else if (status === "deleted") {
          try {
            await facebookService.deleteComment(fbComment.id, page.accessToken);
          } catch (error) {
            console.error("Failed to delete comment on Facebook:", error);
          }
        }
      } catch (error) {
        errorCount++;
        console.error(
          `  ✗ Error processing comment ${fbComment?.id || "unknown"}:`,
          error.message,
        );
        console.error("  Full error:", error);
        // Continue with next comment
      }
    }

    console.log(
      `Sync complete: ${newCommentsCount} new, ${updatedCommentsCount} updated, ${deletedCount} marked as deleted, ${errorCount} errors`,
    );

    // Convert postsWithComments object to array
    const postsArray = Object.values(postsWithComments);

    res.json({
      success: true,
      message: "Comments synced successfully",
      data: {
        newComments: newCommentsCount,
        updatedComments: updatedCommentsCount,
        deletedComments: deletedCount,
        totalFetched: fbComments.length,
        errors: errorCount,
        posts: postsArray, // Include posts with comments
      },
    });
  } catch (error) {
    console.error("Error syncing comments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to sync comments",
      error: error.message,
    });
  }
}

/**
 * Get comments with filtering and pagination
 * GET /api/comments?status=pending&page=1&limit=20
 */
async function getComments(req, res) {
  try {
    const { status, page = 1, limit = 20, isHateful, isNegative } = req.query;

    // Build query
    const query = {};

    if (status) {
      query.status = status;
    }

    if (isHateful !== undefined) {
      query.isHateful = isHateful === "true";
    }

    if (isNegative !== undefined) {
      query.isNegative = isNegative === "true";
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Fetch comments
    const comments = await Comment.find(query)
      .sort({ createdTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Comment.countDocuments(query);

    res.json({
      success: true,
      data: {
        comments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch comments",
      error: error.message,
    });
  }
}

/**
 * Moderate a specific comment
 * POST /api/comments/:id/moderate
 */
async function moderateComment(req, res) {
  try {
    const { id } = req.params;
    const { action } = req.body; // approve, hide, delete
    const user = req.user;

    if (!["approve", "hide", "delete"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Invalid action. Must be: approve, hide, or delete",
      });
    }

    // Find comment
    const comment = await Comment.findById(id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found",
      });
    }

    // Map action to status
    const statusMap = {
      approve: "approved",
      hide: "hidden",
      delete: "deleted",
    };

    const newStatus = statusMap[action];

    // Update comment in database
    comment.status = newStatus;
    comment.moderatedBy = user._id;
    comment.moderatedAt = new Date();
    comment.autoModerated = false;

    await comment.save();

    // Apply action on Facebook if needed
    if (action === "hide" || action === "delete") {
      try {
        // Find page access token for this comment
        const fbComment = await facebookService.getPostComments(
          comment.postId,
          user.pageAccessTokens[0]?.accessToken,
          1,
        );

        if (user.pageAccessTokens && user.pageAccessTokens.length > 0) {
          const pageToken = user.pageAccessTokens[0].accessToken;

          if (action === "hide") {
            await facebookService.hideComment(comment.facebookId, pageToken);
          } else if (action === "delete") {
            await facebookService.deleteComment(comment.facebookId, pageToken);
          }
        }
      } catch (error) {
        console.error("Failed to apply action on Facebook:", error);
        // Continue even if Facebook action fails
      }
    }

    res.json({
      success: true,
      message: `Comment ${action}d successfully`,
      data: comment,
    });
  } catch (error) {
    console.error("Error moderating comment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to moderate comment",
      error: error.message,
    });
  }
}

/**
 * Get posts with comments from database
 * GET /api/comments/posts
 */
async function getPostsWithComments(req, res) {
  try {
    // Get all comments from database (including deleted ones to show moderation history)
    const comments = await Comment.find({})
      .sort({ createdTime: -1 })
      .limit(1000); // Limit to prevent too much data

    console.log(
      `📊 Fetching posts with comments: ${comments.length} total comments`,
    );
    const deletedCount = comments.filter((c) => c.status === "deleted").length;
    const hiddenCount = comments.filter((c) => c.status === "hidden").length;
    const hatefulCount = comments.filter((c) => c.isHateful === true).length;
    console.log(
      `   - Deleted: ${deletedCount}, Hidden: ${hiddenCount}, Hateful: ${hatefulCount}`,
    );

    // Group comments by postId
    const postsMap = {};

    comments.forEach((comment) => {
      const postId = comment.postId || "unknown";

      if (!postsMap[postId]) {
        // Try to get post message from the first comment's post data if available
        // Note: We don't store post messages in database, so this will be empty for database posts
        postsMap[postId] = {
          postId: postId,
          postMessage: "", // Will be populated from sync response, not from database
          postCreatedTime: null,
          totalComments: 0,
          comments: [],
        };
      }

      postsMap[postId].totalComments++;
      postsMap[postId].comments.push({
        id: comment.facebookId,
        message: comment.message,
        from: comment.from,
        created_time: comment.createdTime,
        status: comment.status,
        toxicityScore: comment.toxicityScore,
        sentimentScore: comment.sentimentScore,
        isHateful: comment.isHateful,
        isNegative: comment.isNegative,
        deletedExternally: comment.deletedExternally || false,
      });
    });

    // Convert to array and sort by latest comment date (descending - newest first)
    const posts = Object.values(postsMap).sort((a, b) => {
      const aLatest =
        a.comments.length > 0
          ? new Date(a.comments[0].created_time || 0)
          : new Date(0);
      const bLatest =
        b.comments.length > 0
          ? new Date(b.comments[0].created_time || 0)
          : new Date(0);
      return bLatest - aLatest; // Latest first
    });

    res.json({
      success: true,
      data: {
        posts: posts,
        totalPosts: posts.length,
        totalComments: comments.length,
      },
    });
  } catch (error) {
    console.error("Error fetching posts with comments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch posts with comments",
      error: error.message,
    });
  }
}

/**
 * Get comment statistics
 * GET /api/comments/stats
 */
async function getStats(req, res) {
  try {
    // Get counts for each status
    const [
      total,
      pending,
      approved,
      hidden,
      deleted,
      hateful,
      negative,
      autoModerated,
    ] = await Promise.all([
      Comment.countDocuments(),
      Comment.countDocuments({ status: "pending" }),
      Comment.countDocuments({ status: "approved" }),
      Comment.countDocuments({ status: "hidden" }),
      Comment.countDocuments({ status: "deleted" }),
      Comment.countDocuments({ isHateful: true }),
      Comment.countDocuments({ isNegative: true }),
      Comment.countDocuments({ autoModerated: true }),
    ]);

    console.log(
      `📊 Stats: total=${total}, hateful=${hateful}, deleted=${deleted}, hidden=${hidden}, negative=${negative}`,
    );

    res.json({
      success: true,
      data: {
        total,
        pending,
        approved,
        hidden,
        deleted,
        hateful,
        negative,
        autoModerated,
      },
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch statistics",
      error: error.message,
    });
  }
}

/**
 * Re-analyze all comments with current moderation logic (toxicity + sentiment)
 * POST /api/comments/re-analyze
 */
async function reAnalyzeAllComments(req, res) {
  try {
    const user = req.user;

    const comments = await Comment.find({ status: { $ne: "deleted" } });

    console.log(
      `🔄 Re-analyzing ${comments.length} comments with generic moderation logic`,
    );

    let updatedCount = 0;

    for (const comment of comments) {
      const analysis = await moderationService.analyzeComment(
        comment.message || "",
      );
      const status = moderationService.getModerationAction(
        analysis,
        user.settings,
      );

      comment.toxicityScore = analysis.toxicityScore;
      comment.sentimentScore = analysis.sentimentScore;
      comment.isHateful = analysis.isHateful;
      comment.isNegative = analysis.isNegative;
      comment.status = status;
      comment.autoModerated = status !== "pending";

      await comment.save();
      updatedCount++;
    }

    res.json({
      success: true,
      message: `Re-analyzed ${updatedCount} comments`,
      data: {
        updated: updatedCount,
        total: comments.length,
      },
    });
  } catch (error) {
    console.error("Error re-analyzing comments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to re-analyze comments",
      error: error.message,
    });
  }
}

module.exports = {
  syncComments,
  getComments,
  getPostsWithComments,
  moderateComment,
  getStats,
  reAnalyzeAllComments,
};
