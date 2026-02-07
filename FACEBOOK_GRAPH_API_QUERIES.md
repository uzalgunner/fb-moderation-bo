# Facebook Graph API Queries for Posts and Comments

## Basic Query Structure

### 1. Get All Posts from a Page
```
GET https://graph.facebook.com/v18.0/{page-id}/posts
```

**With Access Token:**
```
GET https://graph.facebook.com/v18.0/{page-id}/posts?access_token={page-access-token}
```

### 2. Get Posts with All Fields
```
GET https://graph.facebook.com/v18.0/{page-id}/posts?fields={fields}&access_token={token}
```

**Example with all post fields:**
```
GET https://graph.facebook.com/v18.0/625213057542349/posts?fields=id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true)&access_token={token}
```

### 3. Get Posts with Nested Comments (All in One Call)
```
GET https://graph.facebook.com/v18.0/{page-id}/posts?fields=id,message,created_time,comments{id,message,from,created_time,like_count}&access_token={token}
```

**Full example with all fields:**
```
GET https://graph.facebook.com/v18.0/625213057542349/posts?fields=id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true),comments{id,message,from,created_time,like_count,comment_count,parent}&access_token={token}&limit=100
```

## Available Post Fields

### Basic Fields
- `id` - Post ID
- `message` - Post message text
- `story` - Post story text
- `created_time` - When post was created
- `updated_time` - When post was last updated

### Content Fields
- `type` - Post type (photo, video, link, status, etc.)
- `status_type` - Status type (mobile_status_update, etc.)
- `link` - Link URL if post contains a link
- `name` - Name/title of the post
- `caption` - Caption text
- `description` - Description text

### Media Fields
- `picture` - Thumbnail picture URL
- `full_picture` - Full-size picture URL

### Engagement Fields
- `shares` - Share count (object with `count`)
- `likes` - Likes (use `likes.summary(true)` to get total count)
- `comments` - Comments (nested field)

### URL Fields
- `permalink_url` - Permanent link to the post

## Available Comment Fields (Nested)

When using nested comments, you can fetch:
- `id` - Comment ID
- `message` - Comment text
- `from` - Comment author (object with `id` and `name`)
- `created_time` - When comment was created
- `like_count` - Number of likes on comment
- `comment_count` - Number of replies
- `parent` - Parent comment if it's a reply

## Complete Query Examples

### Example 1: All Posts with All Comments (Recommended)
```
GET https://graph.facebook.com/v18.0/625213057542349/posts?
  fields=id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true),comments{id,message,from,created_time,like_count,comment_count,parent}&
  access_token={page-access-token}&
  limit=100
```

### Example 2: Just Posts with Basic Info
```
GET https://graph.facebook.com/v18.0/625213057542349/posts?
  fields=id,message,created_time&
  access_token={page-access-token}&
  limit=100
```

### Example 3: Posts with Comments (Minimal)
```
GET https://graph.facebook.com/v18.0/625213057542349/posts?
  fields=id,message,created_time,comments{id,message,from,created_time}&
  access_token={page-access-token}&
  limit=100
```

## Using Graph API Explorer

1. Go to: https://developers.facebook.com/tools/explorer/
2. Select your App
3. Get Page Access Token with permissions:
   - `pages_read_engagement`
   - `pages_manage_posts`
   - `pages_manage_metadata`
   - `pages_show_list`
4. Enter query: `{page-id}/posts?fields=id,message,created_time,comments{id,message,from,created_time}&limit=100`
5. Click "Submit"

## Pagination

Facebook API returns pagination links in the response:
```json
{
  "data": [...],
  "paging": {
    "cursors": {
      "before": "...",
      "after": "..."
    },
    "next": "https://graph.facebook.com/v18.0/..."
  }
}
```

To get more results, use the `next` URL or add `&after={cursor}` parameter.

## Important Notes

1. **Page Access Token Required**: You need a Page Access Token (not User Access Token) for the new Pages experience
2. **Limit**: Maximum is 100 posts per request
3. **Permissions**: Ensure you have the right permissions for the page
4. **Rate Limits**: Facebook has rate limits - don't make too many requests too quickly
5. **Nested Comments**: Using nested fields like `comments{...}` is more efficient than separate calls

## Current Implementation

In this project, the query is:
```javascript
fields: 'id,message,story,created_time,updated_time,type,status_type,link,name,caption,description,picture,full_picture,permalink_url,shares,likes.summary(true),comments{id,message,from,created_time,like_count,comment_count,parent}'
```

This fetches ALL available post data and ALL comment data in a single API call!
