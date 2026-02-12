# Facebook Moderation Bot — System Overview

This document describes how the Facebook Moderation Bot works: architecture, data flow, moderation logic, and main components.

---

## Table of Contents

1. [High-Level Architecture](#high-level-architecture)
2. [Tech Stack](#tech-stack)
3. [Data Flow](#data-flow)
4. [Moderation Logic](#moderation-logic)
5. [Core Components](#core-components)
6. [API Endpoints](#api-endpoints)
7. [Database Models](#database-models)
8. [Frontend Pages](#frontend-pages)

---

## High-Level Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Frontend      │────▶│   Backend API    │────▶│  Facebook       │
│   (React)       │     │   (Express)      │     │  Graph API      │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                         │
        │                         ▼
        │                ┌──────────────────┐
        │                │   MongoDB        │
        │                │   (Comments,     │
        │                │    Users)        │
        │                └──────────────────┘
        │                         │
        │                         ▼
        │                ┌──────────────────┐
        │                │  Moderation      │
        │                │  Service        │
        │                │  (TensorFlow.js) │
        └────────────────┴──────────────────┘
```

- **Frontend**: React app for dashboard, comment list, and settings.
- **Backend**: Express API handling auth, sync, moderation, and Facebook integration.
- **MongoDB**: Stores users, comments, and moderation metadata.
- **Facebook Graph API**: Source of posts/comments and target for hide/delete actions.
- **Moderation Service**: Uses TensorFlow.js toxicity model and sentiment analysis.

---

## Tech Stack

| Layer        | Technology                             |
| ------------ | -------------------------------------- |
| Frontend     | React, Material-UI, React Query, Axios |
| Backend      | Node.js, Express                       |
| Database     | MongoDB with Mongoose                  |
| AI/ML        | TensorFlow.js Toxicity Model           |
| Auth         | JWT                                    |
| External API | Facebook Graph API v18.0               |

---

## Data Flow

### 1. Sync Flow (Fetch & Moderate Comments)

```
User clicks "Sync" → POST /api/comments/sync { pageId }
    │
    ▼
Fetch posts & comments from Facebook (up to 100 posts)
    │
    ▼
For each comment NOT in database:
    │
    ├─▶ Analyze with AI (toxicity + sentiment)
    │
    ├─▶ Determine action: approved | hidden | deleted
    │
    ├─▶ Save to MongoDB
    │
    └─▶ If hidden/deleted → Call Facebook API (hide/delete)
    │
For each comment IN database but NOT in Facebook response:
    │
    └─▶ Mark as deleted, set deletedExternally = true
```

### 2. Externally Deleted Comments

On sync, comments that exist in the DB but **not** in the Facebook response are treated as deleted elsewhere (by user, Facebook, or another system):

- `status` → `'deleted'`
- `deletedExternally` → `true`
- `moderatedAt` → current time

---

## Moderation Logic

### Location

`backend/src/services/moderationService.js`

### Two-Stage Process

#### 1. Analysis (`analyzeComment`)

Each comment is analyzed by:

| Method                 | Purpose                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Toxicity Model**     | TensorFlow.js toxicity model, checks 7 categories (identity attack, insult, obscene, severe toxicity, sexual explicit, threat, toxicity) |
| **Sentiment Keywords** | Negative and positive keyword lists for sentiment scoring                                                                                |

**Output:**

- `toxicityScore` (0–1): higher = more toxic
- `sentimentScore` (-1 to 1): lower = more negative
- `isHateful`: true if `toxicityScore > 0.7`
- `isNegative`: true if `sentimentScore < -0.5`

**Negative keywords (examples):** hate, awful, terrible, horrible, disgusting, worst, stupid, idiot, dumb, sucks, garbage, trash, useless, pathetic, annoying, frustrating, angry, mad, disappointed, upset

**Positive keywords (examples):** love, great, awesome, amazing, wonderful, excellent, fantastic, good, nice, beautiful, perfect, best, happy, thank, thanks, appreciate, helpful, impressive, brilliant, outstanding

#### 2. Action (`getModerationAction`)

Uses user settings and analysis result to decide:

| User Setting         | Default | Description                              |
| -------------------- | ------- | ---------------------------------------- |
| `autoModerate`       | true    | Enable auto-moderation                   |
| `toxicityThreshold`  | 0.7     | Toxicity score threshold                 |
| `sentimentThreshold` | -0.5    | Sentiment score threshold                |
| `autoHide`           | true    | Hide comments when moderation triggers   |
| `autoDelete`         | false   | Delete comments when moderation triggers |

**Logic:**

- If `!autoModerate` → `'pending'`
- If `toxicityScore >= threshold` OR `sentimentScore <= threshold` OR `isHateful`:
  - If `autoDelete` → `'deleted'`
  - Else if `autoHide` → `'hidden'`
- Else → `'approved'`

---

## Core Components

### Backend

| File                   | Role                                            |
| ---------------------- | ----------------------------------------------- |
| `moderationService.js` | AI analysis and moderation decision             |
| `facebookService.js`   | Graph API calls (posts, comments, hide, delete) |
| `commentController.js` | Sync, CRUD, stats, moderation actions           |
| `Comment.js`           | Comment schema                                  |
| `User.js`              | User schema and settings                        |

### Facebook Service

| Function               | Purpose                                   |
| ---------------------- | ----------------------------------------- |
| `fetchAllPageComments` | Get posts and comments for a page         |
| `getPagePosts`         | Get posts (with optional nested comments) |
| `getPostComments`      | Get comments for a post                   |
| `hideComment`          | Hide comment on Facebook                  |
| `deleteComment`        | Delete comment on Facebook                |
| `getUserPages`         | Get pages the user manages                |
| `getUserProfile`       | Get user profile                          |

---

## API Endpoints

| Method | Endpoint                 | Purpose                                                      |
| ------ | ------------------------ | ------------------------------------------------------------ |
| POST   | `/auth/mock-login`       | Mock login (dev/test)                                        |
| POST   | `/comments/sync`         | Sync comments from Facebook                                  |
| POST   | `/comments/re-analyze`   | Re-analyze all non-deleted comments                          |
| GET    | `/comments`              | List comments (filter: status, isHateful, isNegative)        |
| GET    | `/comments/posts`        | Posts with comments from DB                                  |
| POST   | `/comments/:id/moderate` | Approve/Hide/Delete a comment                                |
| GET    | `/comments/stats`        | Total, pending, approved, hidden, deleted, hateful, negative |

---

## Database Models

### Comment

| Field               | Type     | Description                                |
| ------------------- | -------- | ------------------------------------------ |
| `facebookId`        | String   | Facebook comment ID                        |
| `postId`            | String   | Facebook post ID                           |
| `message`           | String   | Comment text                               |
| `from`              | Object   | `{ id, name }`                             |
| `createdTime`       | Date     | Comment creation time                      |
| `toxicityScore`     | Number   | 0–1                                        |
| `sentimentScore`    | Number   | -1 to 1                                    |
| `isHateful`         | Boolean  | From toxicity model                        |
| `isNegative`        | Boolean  | From sentiment                             |
| `status`            | String   | `pending`, `approved`, `hidden`, `deleted` |
| `moderatedBy`       | ObjectId | User who moderated                         |
| `moderatedAt`       | Date     | When moderated                             |
| `autoModerated`     | Boolean  | Auto vs manual moderation                  |
| `deletedExternally` | Boolean  | Deleted outside this system                |

### User

| Field              | Type   | Description                           |
| ------------------ | ------ | ------------------------------------- |
| `facebookId`       | String | Facebook user ID                      |
| `name`             | String | Display name                          |
| `email`            | String | Email                                 |
| `accessToken`      | String | User access token                     |
| `pageAccessTokens` | Array  | `[{ pageId, pageName, accessToken }]` |
| `settings`         | Object | Moderation settings                   |

---

## Frontend Pages

| Route        | Component    | Purpose                          |
| ------------ | ------------ | -------------------------------- |
| `/login`     | Login        | Auth (mock or Facebook)          |
| `/dashboard` | Dashboard    | Stats, sync, posts with comments |
| `/comments`  | CommentsList | Filter by status, view, moderate |
| `/settings`  | Settings     | Moderation settings              |

### Dashboard

- **Stats:** Total, Hateful, Negativity, Deleted, Auto-Moderated
- **Sync:** Sync comments from Facebook by page ID
- **Posts & Comments:** Posts grouped with comments from DB

### Comments

- **Filters:** Pending, Approved, Hidden, Deleted
- **Views:** Grouped by post or table
- **Actions:** Approve, Hide, Delete

---

## Summary

1. **Sync** pulls comments from Facebook, runs them through the moderation service, stores in MongoDB, and applies hide/delete on Facebook when configured.
2. **Moderation** uses TensorFlow.js toxicity model and sentiment keywords; actions are driven by user settings.
3. **Externally deleted** comments are detected when missing from Facebook and marked in the DB.
4. **Frontend** uses a React app with Dashboard, Comments, and Settings pages.
