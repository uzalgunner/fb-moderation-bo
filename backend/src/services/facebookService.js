const axios = require('axios');

/**
 * Facebook Service
 * Handles all interactions with Facebook Graph API v18.0
 */

const API_VERSION = process.env.FACEBOOK_API_VERSION || 'v18.0';
const BASE_URL = `https://graph.facebook.com/${API_VERSION}`;

/**
 * Get user's managed pages
 * @param {string} accessToken - User access token
 * @returns {Promise<Array>} List of pages with access tokens
 */
async function getUserPages(accessToken) {
  try {
    const response = await axios.get(`${BASE_URL}/me/accounts`, {
      params: {
        access_token: accessToken,
        fields: 'id,name,access_token'
      }
    });
    
    return response.data.data || [];
  } catch (error) {
    console.error('Error fetching user pages:', error.response?.data || error.message);
    throw new Error('Failed to fetch user pages from Facebook');
  }
}

/**
 * Fetch posts from a Facebook page
 * @param {string} pageId - Facebook page ID
 * @param {string} accessToken - Page access token
 * @param {number} limit - Maximum number of posts to fetch
 * @returns {Promise<Array>} List of posts
 */
async function getPagePosts(pageId, accessToken, limit = 25) {
  try {
    console.log(`Fetching posts for page ${pageId} with token: ${accessToken.substring(0, 20)}...`);
    const response = await axios.get(`${BASE_URL}/${pageId}/posts`, {
      params: {
        access_token: accessToken,
        fields: 'id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true),comments{id,message,from,created_time,like_count,comment_count,parent}',
        limit: limit
      }
    });
    const posts = response.data.data || [];
    console.log(`✓ Successfully fetched ${posts.length} posts for page ${pageId}`);
    return posts;
  } catch (error) {
    const errorData = error.response?.data || { message: error.message };
    console.error('✗ Error fetching page posts:', JSON.stringify(errorData, null, 2));

    // Fallback: try without nested comments
    try {
      console.log('Retrying without nested comments...');
      const fallbackResponse = await axios.get(`${BASE_URL}/${pageId}/posts`, {
        params: {
          access_token: accessToken,
          fields: 'id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true)',
          limit: limit
        }
      });
      const posts = fallbackResponse.data.data || [];
      console.log(`✓ Successfully fetched ${posts.length} posts (fallback method)`);
      return posts;
    } catch (fallbackError) {
      const err = errorData.error || errorData;
      const msg = err.error_user_msg || err.message || errorData.message || error.message;
      const code = err.code;
      if (code === 190 && err.error_subcode === 2069032) {
        throw new Error('A Page access token is required (you are using a User token). Get a Page token from Graph API Explorer: me/accounts, then save that token for this page in your user\'s pageAccessTokens. See HOW_TO_UPDATE_USER.md.');
      }
      throw new Error(`Failed to fetch posts from Facebook: ${msg}${code ? ` (code ${code})` : ''}`);
    }
  }
}

/**
 * Fetch comments for a specific post
 * @param {string} postId - Facebook post ID
 * @param {string} accessToken - Page access token
 * @param {number} limit - Maximum number of comments to fetch
 * @returns {Promise<Array>} List of comments
 */
async function getPostComments(postId, accessToken, limit = 100) {
  try {
    const response = await axios.get(`${BASE_URL}/${postId}/comments`, {
      params: {
        access_token: accessToken,
        fields: 'id,message,from,created_time',
        limit: limit
      }
    });
    
    const comments = response.data.data || [];
    if (comments.length > 0) {
      console.log(`  ✓ Post ${postId}: Found ${comments.length} comments`);
    }
    return comments;
  } catch (error) {
    const errorData = error.response?.data || { message: error.message };
    const errorCode = errorData.code;
    const errorMessage = errorData.message;
    
    console.error(`  ✗ Post ${postId}: Failed to fetch comments`);
    console.error(`    Error: ${errorMessage} (Code: ${errorCode})`);
    
    // If it's a permissions error, log it but don't fail completely
    if (errorCode === 200) {
      console.error(`    Note: This post may have restricted comments or require additional permissions`);
    }
    
    // Return empty array instead of throwing to allow partial sync
    return [];
  }
}

/**
 * Hide a comment on Facebook
 * @param {string} commentId - Facebook comment ID
 * @param {string} accessToken - Page access token
 * @returns {Promise<boolean>} Success status
 */
async function hideComment(commentId, accessToken) {
  try {
    await axios.post(`${BASE_URL}/${commentId}`, null, {
      params: {
        access_token: accessToken,
        is_hidden: true
      }
    });
    
    return true;
  } catch (error) {
    console.error('Error hiding comment:', error.response?.data || error.message);
    throw new Error('Failed to hide comment on Facebook');
  }
}

/**
 * Delete a comment on Facebook
 * @param {string} commentId - Facebook comment ID
 * @param {string} accessToken - Page access token
 * @returns {Promise<boolean>} Success status
 */
async function deleteComment(commentId, accessToken) {
  try {
    await axios.delete(`${BASE_URL}/${commentId}`, {
      params: {
        access_token: accessToken
      }
    });
    
    return true;
  } catch (error) {
    console.error('Error deleting comment:', error.response?.data || error.message);
    throw new Error('Failed to delete comment on Facebook');
  }
}

/**
 * Fetch all comments from all posts of a page
 * @param {string} pageId - Facebook page ID
 * @param {string} accessToken - Page access token
 * @returns {Promise<Array>} List of all comments
 */
async function fetchAllPageComments(pageId, accessToken) {
  try {
    // Fetch more posts (100 instead of 25) to catch older posts with fresh comments
    const posts = await getPagePosts(pageId, accessToken, 100);
    const allComments = [];
    const postsData = {}; // Store post data (message, created_time)
    
    console.log(`Fetching comments from ${posts.length} posts...`);
    
    for (const post of posts) {
      // Store ALL post data from Facebook API (everything that comes from FB)
      postsData[post.id] = {
        // Basic fields
        id: post.id,
        message: post.message || '',
        story: post.story || '',
        created_time: post.created_time,
        updated_time: post.updated_time || post.created_time,
        
        // Post type and status
        type: post.type || '',
        status_type: post.status_type || '',
        
        // Content fields
        link: post.link || '',
        name: post.name || '',
        caption: post.caption || '',
        description: post.description || '',
        
        // Media fields
        picture: post.picture || '',
        full_picture: post.full_picture || '',
        
        // URL
        permalink_url: post.permalink_url || '',
        
        // Engagement
        shares: post.shares ? post.shares.count : 0,
        likes: post.likes && post.likes.summary ? post.likes.summary.total_count : 0,
        
        // Store the ENTIRE raw post object from Facebook API for reference
        _raw: post
      };
      let comments = [];
      
      // Check if comments are already included in the post (from nested fields)
      if (post.comments && post.comments.data) {
        // Comments already fetched via nested fields
        comments = post.comments.data;
        if (comments.length > 0) {
          console.log(`  ✓ Post ${post.id}: Found ${comments.length} comments (from nested fields)`);
          
          // Ensure 'from' field exists and has required properties
          for (let comment of comments) {
            if (!comment.from || !comment.from.id || !comment.from.name) {
              try {
                // Try to get comment details with 'from' field
                const commentDetail = await axios.get(`${BASE_URL}/${comment.id}`, {
                  params: {
                    access_token: accessToken,
                    fields: 'id,from'
                  }
                });
                if (commentDetail.data.from && commentDetail.data.from.id && commentDetail.data.from.name) {
                  comment.from = commentDetail.data.from;
                } else {
                  // Use default if 'from' is missing or incomplete
                  comment.from = { id: 'unknown', name: 'Unknown User' };
                }
              } catch (err) {
                // If we can't get 'from', use default
                comment.from = { id: 'unknown', name: 'Unknown User' };
              }
            }
          }
        }
      } else {
        // Fallback: fetch comments separately
        comments = await getPostComments(post.id, accessToken, 100);
        if (comments.length > 0) {
          console.log(`  ✓ Post ${post.id}: Found ${comments.length} comments (separate call)`);
        }
      }
      
      // Add post ID to each comment and ensure 'from' field exists with required properties
      comments.forEach(comment => {
        comment.postId = post.id;
        // Ensure 'from' field exists and has both id and name
        if (!comment.from || !comment.from.id || !comment.from.name) {
          console.log(`  ⚠ Comment ${comment.id} missing 'from' field, using default`);
          comment.from = { id: 'unknown', name: 'Unknown User' };
        }
        // Double-check it's set correctly
        if (!comment.from.id) comment.from.id = 'unknown';
        if (!comment.from.name) comment.from.name = 'Unknown User';
      });
      
      allComments.push(...comments);
    }
    
    console.log(`✓ Total: Fetched ${allComments.length} comments from ${posts.length} posts`);
    return { comments: allComments, posts: postsData };
  } catch (error) {
    console.error('Error fetching all page comments:', error);
    throw error;
  }
}

/**
 * Get user profile information
 * @param {string} accessToken - User access token
 * @returns {Promise<Object>} User profile
 */
async function getUserProfile(accessToken) {
  try {
    const response = await axios.get(`${BASE_URL}/me`, {
      params: {
        access_token: accessToken,
        fields: 'id,name,email'
      }
    });
    
    return response.data;
  } catch (error) {
    console.error('Error fetching user profile:', error.response?.data || error.message);
    throw new Error('Failed to fetch user profile from Facebook');
  }
}

module.exports = {
  getUserPages,
  getPagePosts,
  getPostComments,
  hideComment,
  deleteComment,
  fetchAllPageComments,
  getUserProfile
};
