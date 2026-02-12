import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  Typography,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  Avatar,
  Divider,
} from "@mui/material";
import SyncIcon from "@mui/icons-material/Sync";
import CommentIcon from "@mui/icons-material/Comment";
import WarningIcon from "@mui/icons-material/Warning";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import DeleteIcon from "@mui/icons-material/Delete";
import AutoModeIcon from "@mui/icons-material/AutoMode";
import ArticleIcon from "@mui/icons-material/Article";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoIcon from "@mui/icons-material/Info";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import axios from "axios";
import { format } from "date-fns";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5001/api";

/**
 * Dashboard Component
 * Displays statistics and charts for comment moderation
 */
function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [syncMessage, setSyncMessage] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pageId, setPageId] = useState("");
  const [lastFetchedCount, setLastFetchedCount] = useState(null);
  const [expandedPosts, setExpandedPosts] = useState({});
  const [lastSyncData, setLastSyncData] = useState(null);
  const [databasePosts, setDatabasePosts] = useState(null);
  const [loadingPosts, setLoadingPosts] = useState(true);

  // Fetch statistics from API
  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");

      if (!token) {
        window.location.href = "/login";
        return;
      }

      const response = await axios.get(`${API_URL}/comments/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setStats(response.data.data);
    } catch (err) {
      console.error("Error fetching stats:", err);
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
      } else {
        setError("Failed to load statistics. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch posts with comments from database
  const fetchPostsWithComments = async () => {
    try {
      setLoadingPosts(true);
      const token = localStorage.getItem("token");

      if (!token) {
        return;
      }

      const response = await axios.get(`${API_URL}/comments/posts`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setDatabasePosts(response.data.data);
    } catch (err) {
      console.error("Error fetching posts with comments:", err);
      // Don't show error, just log it
    } finally {
      setLoadingPosts(false);
    }
  };

  // Open sync dialog
  const handleSyncClick = () => {
    setDialogOpen(true);
  };

  // Sync comments from Facebook
  const handleSync = async () => {
    if (!pageId.trim()) {
      setError("Please enter a valid Facebook Page ID");
      return;
    }

    try {
      setSyncing(true);
      setSyncMessage(null);
      setError(null);
      setDialogOpen(false);
      const token = localStorage.getItem("token");

      if (!token) {
        setError("You are not logged in. Please log in again.");
        window.location.href = "/login";
        return;
      }

      console.log("Syncing with token:", token.substring(0, 20) + "..."); // Debug log

      const response = await axios.post(
        `${API_URL}/comments/sync`,
        { pageId: pageId.trim() },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const { newComments, updatedComments, totalFetched, errors, posts } =
        response.data.data;

      // Store the fetched count and sync data
      setLastFetchedCount(totalFetched);
      setLastSyncData({ posts, totalFetched, newComments, updatedComments });

      let message = `Fetched ${totalFetched} comments from Facebook. `;
      if (newComments > 0) {
        message += `Synced ${newComments} new comments. `;
      }
      if (updatedComments > 0) {
        message += `${updatedComments} comments were already in database. `;
      }
      if (errors > 0) {
        message += `${errors} errors occurred.`;
      }

      setSyncMessage(message.trim());
      fetchStats(); // Refresh stats after sync
      fetchPostsWithComments(); // Refresh posts with comments
      fetchPostsWithComments(); // Refresh posts with comments
    } catch (err) {
      console.error("Error syncing comments:", err);
      console.error("Response:", err.response?.data);

      if (err.response?.status === 401) {
        // Token invalid or expired
        localStorage.removeItem("token");
        setError("Your session has expired. Please log in again.");
        setTimeout(() => {
          window.location.href = "/login";
        }, 2000);
      } else {
        const errorMessage =
          err.response?.data?.message ||
          "Failed to sync comments. Please check your Facebook connection and Page ID.";
        setError(errorMessage);
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchPostsWithComments();
  }, []);

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      {/* Header */}
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Dashboard
        </Typography>
        <Button
          variant="contained"
          startIcon={syncing ? <CircularProgress size={20} /> : <SyncIcon />}
          onClick={handleSyncClick}
          disabled={syncing}>
          {syncing ? "Syncing..." : "Sync Comments"}
        </Button>
      </Box>

      {/* Alerts */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {syncMessage && (
        <Alert
          severity="success"
          sx={{ mb: 2 }}
          onClose={() => setSyncMessage(null)}>
          {syncMessage}
        </Alert>
      )}

      {/* Statistics Cards */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <CommentIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6" component="div">
                  Total Comments
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {stats?.total || 0}
              </Typography>
              {lastFetchedCount !== null && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mt: 0.5, display: "block" }}>
                  Last sync: {lastFetchedCount} fetched
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <WarningIcon color="error" sx={{ mr: 1 }} />
                <Typography variant="h6" component="div">
                  Hateful
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold" color="error">
                {stats?.hateful || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <ThumbDownIcon color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6" component="div">
                  Negativity
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold" color="warning.main">
                {stats?.negative || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <DeleteIcon color="error" sx={{ mr: 1 }} />
                <Typography variant="h6" component="div">
                  Deleted
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold" color="error">
                {stats?.deleted || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <AutoModeIcon color="success" sx={{ mr: 1 }} />
                <Typography variant="h6" component="div">
                  Auto-Moderated
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold" color="success.main">
                {stats?.autoModerated || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Posts with Comments from Database */}
      <Card sx={{ mt: 4 }}>
        <CardContent>
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={2}>
            <Typography variant="h6" component="div" fontWeight="bold">
              Posts & Comments (From Database)
            </Typography>
            {databasePosts && (
              <Chip
                label={`${databasePosts.totalPosts} posts • ${databasePosts.totalComments} comments`}
                color="primary"
                size="small"
              />
            )}
          </Box>

          {loadingPosts ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress size={24} />
            </Box>
          ) : !databasePosts ||
            !databasePosts.posts ||
            databasePosts.posts.length === 0 ? (
            <Box textAlign="center" p={4}>
              <Typography variant="body2" color="text.secondary">
                No posts with comments found in database. Click "Sync Comments"
                to fetch from Facebook.
              </Typography>
            </Box>
          ) : (
            <>
              {[...databasePosts.posts]
                .sort((a, b) => {
                  // Sort by latest comment date first, then by post date if available
                  const aLatest =
                    a.comments.length > 0
                      ? new Date(a.comments[0].created_time || 0)
                      : new Date(0);
                  const bLatest =
                    b.comments.length > 0
                      ? new Date(b.comments[0].created_time || 0)
                      : new Date(0);
                  return bLatest - aLatest; // Latest first
                })
                .map((post) => (
                  <Accordion
                    key={post.postId}
                    expanded={expandedPosts[post.postId] || false}
                    onChange={() =>
                      setExpandedPosts((prev) => ({
                        ...prev,
                        [post.postId]: !prev[post.postId],
                      }))
                    }
                    sx={{ mb: 1 }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Box
                        display="flex"
                        alignItems="center"
                        gap={2}
                        width="100%">
                        <ArticleIcon color="primary" />
                        <Box flex={1}>
                          <Typography
                            variant="subtitle1"
                            fontWeight="bold"
                            sx={{ mb: 0.5 }}>
                            {post.postMessage
                              ? (() => {
                                  const words = post.postMessage
                                    .trim()
                                    .split(/\s+/);
                                  const preview = words.slice(0, 3).join(" ");
                                  return (
                                    preview + (words.length > 3 ? "..." : "")
                                  );
                                })()
                              : `Post: ${post.postId}`}
                          </Typography>
                          {post.postMessage && (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ mb: 0.5, whiteSpace: "pre-wrap" }}>
                              {post.postMessage}
                            </Typography>
                          )}
                          <Typography variant="caption" color="text.secondary">
                            {post.postCreatedTime &&
                              format(
                                new Date(post.postCreatedTime),
                                "MMM dd, yyyy HH:mm",
                              )}
                            {post.postCreatedTime && " • "}
                            {post.totalComments}{" "}
                            {post.totalComments === 1 ? "comment" : "comments"}
                          </Typography>
                        </Box>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Box>
                        {post.comments.length === 0 ? (
                          <Typography variant="body2" color="text.secondary">
                            No comments found for this post.
                          </Typography>
                        ) : (
                          post.comments.map((comment, idx) => (
                            <Box key={comment.id || idx} sx={{ mb: 1.5 }}>
                              <Box
                                display="flex"
                                justifyContent="space-between"
                                alignItems="start"
                                mb={0.5}>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    mb: 0.5,
                                    fontWeight: 500,
                                    textDecoration:
                                      comment.status === "deleted"
                                        ? "line-through"
                                        : "none",
                                    opacity:
                                      comment.status === "deleted" ? 0.6 : 1,
                                    color:
                                      comment.status === "deleted"
                                        ? "text.secondary"
                                        : "text.primary",
                                  }}>
                                  {comment.message || "(No message)"}
                                </Typography>
                                {comment.status === "deleted" && (
                                  <Chip
                                    label={
                                      comment.deletedExternally
                                        ? "DELETED (external)"
                                        : "DELETED"
                                    }
                                    size="small"
                                    color="error"
                                    sx={{ ml: 1, height: 20 }}
                                  />
                                )}
                                {comment.status === "hidden" && (
                                  <Chip
                                    label="HIDDEN"
                                    size="small"
                                    color="warning"
                                    sx={{ ml: 1, height: 20 }}
                                  />
                                )}
                                {comment.isHateful &&
                                  comment.status !== "deleted" &&
                                  comment.status !== "hidden" && (
                                    <Chip
                                      label="HATEFUL"
                                      size="small"
                                      color="error"
                                      sx={{ ml: 1, height: 20 }}
                                    />
                                  )}
                              </Box>
                              <Typography
                                variant="caption"
                                color="text.secondary">
                                {comment.created_time
                                  ? format(
                                      new Date(comment.created_time),
                                      "MMM dd, yyyy HH:mm",
                                    )
                                  : "Unknown date"}
                              </Typography>
                              {idx < post.comments.length - 1 && (
                                <Divider sx={{ mt: 1.5 }} />
                              )}
                            </Box>
                          ))
                        )}
                      </Box>
                    </AccordionDetails>
                  </Accordion>
                ))}
            </>
          )}
        </CardContent>
      </Card>

      {/* Last Sync Results - Posts with Comments */}
      {lastSyncData && lastSyncData.posts && lastSyncData.posts.length > 0 && (
        <Card sx={{ mt: 4 }}>
          <CardContent>
            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              mb={2}>
              <Typography variant="h6" component="div" fontWeight="bold">
                Last Sync: Posts & Comments
              </Typography>
              <Chip
                label={`${lastSyncData.totalFetched} total fetched`}
                color="primary"
                size="small"
              />
            </Box>

            {[...lastSyncData.posts]
              .sort((a, b) => {
                const aDate = a.postCreatedTime
                  ? new Date(a.postCreatedTime)
                  : new Date(0);
                const bDate = b.postCreatedTime
                  ? new Date(b.postCreatedTime)
                  : new Date(0);
                return bDate - aDate; // Latest first
              })
              .map((post) => (
                <Accordion
                  key={post.postId}
                  expanded={expandedPosts[post.postId] || false}
                  onChange={() =>
                    setExpandedPosts((prev) => ({
                      ...prev,
                      [post.postId]: !prev[post.postId],
                    }))
                  }
                  sx={{ mb: 1 }}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Box
                      display="flex"
                      alignItems="center"
                      gap={2}
                      width="100%">
                      <ArticleIcon color="primary" />
                      <Box flex={1}>
                        <Typography
                          variant="subtitle1"
                          fontWeight="bold"
                          sx={{ mb: 0.5 }}>
                          {post.postMessage
                            ? (() => {
                                const words = post.postMessage
                                  .trim()
                                  .split(/\s+/);
                                const preview = words.slice(0, 3).join(" ");
                                return (
                                  preview + (words.length > 3 ? "..." : "")
                                );
                              })()
                            : `Post: ${post.postId}`}
                        </Typography>
                        {post.postMessage && (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mb: 0.5, whiteSpace: "pre-wrap" }}>
                            {post.postMessage}
                          </Typography>
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {post.postCreatedTime && (
                            <Box component="span" sx={{ mr: 1 }}>
                              {format(
                                new Date(post.postCreatedTime),
                                "MMM dd, yyyy HH:mm",
                              )}{" "}
                              •
                            </Box>
                          )}
                          {post.totalComments}{" "}
                          {post.totalComments === 1 ? "comment" : "comments"}
                          {post.newComments > 0 && (
                            <Chip
                              label={`${post.newComments} new`}
                              size="small"
                              color="success"
                              sx={{ ml: 1, height: 20 }}
                            />
                          )}
                          {post.existingComments > 0 && (
                            <Chip
                              label={`${post.existingComments} existing`}
                              size="small"
                              color="default"
                              sx={{ ml: 1, height: 20 }}
                            />
                          )}
                        </Typography>
                      </Box>
                    </Box>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Box>
                      {post.comments.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                          No comments found for this post.
                        </Typography>
                      ) : (
                        post.comments.map((comment, idx) => (
                          <Box key={comment.id || idx} sx={{ mb: 1.5 }}>
                            <Typography
                              variant="body2"
                              sx={{ mb: 0.5, fontWeight: 500 }}>
                              {comment.message || "(No message)"}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary">
                              {comment.created_time
                                ? format(
                                    new Date(comment.created_time),
                                    "MMM dd, yyyy HH:mm",
                                  )
                                : "Unknown date"}
                            </Typography>
                            {idx < post.comments.length - 1 && (
                              <Divider sx={{ mt: 1.5 }} />
                            )}
                          </Box>
                        ))
                      )}
                    </Box>
                  </AccordionDetails>
                </Accordion>
              ))}
          </CardContent>
        </Card>
      )}

      {/* Page ID Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth>
        <DialogTitle>Sync Comments from Facebook</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Enter your Facebook Page ID or username to sync comments.
          </Typography>
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>Note:</strong> You need a Facebook Developer App with App
              ID and App Secret configured in your .env file for this to work.
            </Typography>
          </Alert>
          <TextField
            autoFocus
            margin="dense"
            label="Facebook Page ID or Username"
            fullWidth
            variant="outlined"
            value={pageId}
            onChange={(e) => setPageId(e.target.value)}
            placeholder="e.g., score08 or 123456789012345"
            helperText="You can use your page username (like 'score08') or numeric Page ID"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSync}
            variant="contained"
            disabled={!pageId.trim() || syncing}>
            Sync
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Dashboard;
