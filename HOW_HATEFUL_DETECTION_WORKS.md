# How Hateful Comment Detection Works

## Location in Code

The hateful comment detection is in: **`backend/src/services/moderationService.js`**

## How It Works

### 1. Toxicity Model (TensorFlow.js)

The system uses **Google's TensorFlow.js Toxicity Model** which checks for multiple types of toxic content:

- **Identity Attack**: Attacks on someone's identity
- **Insult**: Insulting or inflammatory comments
- **Obscene**: Profanity or obscene language
- **Severe Toxicity**: Very toxic content
- **Sexual Explicit**: Sexually explicit content
- **Threat**: Threatening language
- **Toxicity**: General toxic content

### 2. Where Hateful is Determined

**File**: `backend/src/services/moderationService.js`

**Line 98**: The default threshold
```javascript
isHateful = toxicityScore > 0.7; // Default threshold
```

**Full function** (lines 72-122):
```javascript
async function analyzeComment(text) {
  // Analyze toxicity if model is loaded
  if (toxicityModel && text && text.trim().length > 0) {
    const predictions = await toxicityModel.classify([text]);
    
    // Calculate average toxicity score across all categories
    let totalScore = 0;
    let categoryCount = 0;
    
    predictions.forEach(prediction => {
      if (prediction.results && prediction.results[0]) {
        const match = prediction.results[0].match;
        if (match) {
          totalScore += prediction.results[0].probabilities[1]; // Probability of toxic
          categoryCount++;
        }
      }
    });
    
    if (categoryCount > 0) {
      toxicityScore = totalScore / categoryCount;
      isHateful = toxicityScore > 0.7; // ← HERE: Default threshold
    }
  }
  
  return {
    toxicityScore,
    isHateful,  // ← Boolean: true if toxicityScore > 0.7
    isNegative,
    sentimentScore
  };
}
```

### 3. Customizable Threshold

The threshold can be customized per user in their settings:

**File**: `backend/src/models/User.js` (lines 52-56)
```javascript
settings: {
  toxicityThreshold: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.7  // ← Default is 0.7 (70%)
  }
}
```

**File**: `backend/src/services/moderationService.js` (lines 130-145)
```javascript
function getModerationAction(analysis, settings) {
  const {
    toxicityThreshold = 0.7,  // ← Uses user's custom threshold or default 0.7
    sentimentThreshold = -0.5,
    autoModerate = true,
    autoHide = true,
    autoDelete = false
  } = settings;
  
  // Check if comment exceeds thresholds
  const isToxic = analysis.toxicityScore >= toxicityThreshold;  // ← Uses custom threshold
  
  if (isToxic || isNegative) {
    if (autoDelete) {
      return 'deleted';
    } else if (autoHide) {
      return 'hidden';
    }
  }
  
  return 'approved';
}
```

## Summary

### Default Behavior:
- **Toxicity Score > 0.7** (70%) = **Hateful** ✅
- **Toxicity Score ≤ 0.7** = **Not Hateful** ❌

### How to Change:

1. **Change Default Threshold** (affects all users):
   ```javascript
   // In moderationService.js line 98
   isHateful = toxicityScore > 0.8; // Change from 0.7 to 0.8 (stricter)
   ```

2. **Change Per User** (via MongoDB):
   ```javascript
   db.users.updateOne(
     { facebookId: "test_user_123" },
     { $set: { "settings.toxicityThreshold": 0.8 } }
   )
   ```

3. **Change in Code** (use user's custom threshold):
   ```javascript
   // Already implemented - uses user.settings.toxicityThreshold
   // See getModerationAction() function
   ```

## Toxicity Score Range

- **0.0 - 0.3**: Low toxicity (Safe)
- **0.3 - 0.5**: Moderate toxicity (Warning)
- **0.5 - 0.7**: High toxicity (Review needed)
- **0.7 - 1.0**: Very high toxicity (**Hateful** - Auto-moderated)

## Example

```javascript
// Comment: "You're an idiot!"
// Toxicity Model Analysis:
// - Identity Attack: 0.2
// - Insult: 0.9  ← High
// - Obscene: 0.1
// - Threat: 0.0
// Average: (0.2 + 0.9 + 0.1 + 0.0) / 4 = 0.3

// If threshold is 0.7:
// toxicityScore = 0.3
// isHateful = 0.3 > 0.7 = false ❌

// If threshold is 0.2:
// isHateful = 0.3 > 0.2 = true ✅
```

## Current Settings

- **Default Threshold**: `0.7` (70%)
- **Location**: `backend/src/services/moderationService.js:98`
- **Customizable**: Yes (via user settings)
- **Model**: TensorFlow.js Toxicity Model
- **Categories Checked**: 7 types of toxic content
