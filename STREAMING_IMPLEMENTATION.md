# Online Streaming Implementation - Complete Guide

## Overview

Fully redesigned tier-based online streaming system for IRFLIX with the following features:

- Authentication-required streaming (redirects to login page)
- Multi-quality support (480p, 720p, 1080p, 2K, 4K)
- Subscription-based quality restrictions
- Seamless quality switching with position preservation
- Optimized for external HTTPS streaming sources
- Support for both movies and series episodes

## Subscription-Based Quality Access

| Plan    | Available Qualities       |
| ------- | ------------------------- |
| Free    | 480p only                 |
| Silver  | 480p, 720p                |
| Gold    | 480p, 720p, 1080p         |
| Diamond | 480p, 720p, 1080p, 2K, 4K |

## Backend Implementation

### Database Schema Updates

#### 1. Movie Model (`backend/src/modules/movies/models/movie.model.js`)

- Added `stream_links` array field with quality options
- Structure:
  ```javascript
  stream_links: [
    {
      quality: { type: String, enum: ['480p', '720p', '1080p', '2k', '4k'] },
      url: { type: String, required: true },
      is_default: { type: Boolean, default: false },
    },
  ];
  ```

#### 2. Episode Model (`backend/src/modules/movies/models/episode.model.js`)

- Same `stream_links` structure as movies
- Each episode can have independent quality links

### API Endpoints

The existing endpoints return `stream_links`:

- `GET /api/movies/:slug` - Returns movie with stream_links
- `GET /api/series/:slug` - Returns series data
- `GET /api/series/:seriesId/episodes?season=X` - Returns episodes with stream_links

## Frontend Implementation

### 1. VideoPlayer Component (`client/src/components/player/VideoPlayer.tsx`)

**Features:**

- Multi-quality video player with dynamic quality switching
- Seamless quality change with position preservation
- Optimized for external HTTPS streaming
- Fullscreen support with keyboard shortcuts
- Custom controls with progress bar, buffer indicator
- Volume control with mute toggle
- Skip forward/backward buttons (10 seconds)
- Loading states and buffer indicators

**Keyboard Shortcuts:**

- `Space` / `K` - Play/Pause
- `F` - Toggle fullscreen
- `M` - Toggle mute
- `←` / `→` - Skip 10 seconds
- `↑` / `↓` - Volume control
- `Esc` - Close player (when not fullscreen)

### 2. QualitySelector Component (`client/src/components/player/QualitySelector.tsx`)

**Features:**

- Pre-play quality selection dialog
- Shows only qualities available in database for specific content
- Displays locked qualities based on subscription tier
- Bandwidth hints for each quality level
- Upgrade prompts for locked qualities
- Modern UI with gradient styling

### 3. MovieInfo Component Integration

**Changes:**

- Added login redirect for unauthenticated users
- Created `handlePlayOnline()` function with:
  - Authentication check (redirects to `/login`)
  - Stream links validation
  - Quality selector modal trigger

### 4. SeasonSection Component Integration

**Changes:**

- Added episode playback support with login redirect
- Created `handlePlayEpisode(episode)` function
- Updated play buttons to check authentication
- Renders `VideoPlayer` for selected episode

## User Flow

### For Movies:

1. User navigates to movie detail page
2. Clicks "پخش آنلاین" (Play Online) button
3. System checks:
   - **Authentication**: If not logged in → Redirect to `/login`
   - **Stream links**: If no links in database → Show error toast
4. Quality selector dialog opens showing:
   - Available qualities (from database)
   - Locked qualities (based on subscription)
5. User selects quality
6. VideoPlayer opens with:
   - Poster image as backdrop
   - Selected quality stream
   - In-player quality switching available

### For Series Episodes:

1. User expands season accordion
2. Episodes load asynchronously
3. User clicks play button (thumbnail or "تماشا کنید")
4. Same validation as movies
5. VideoPlayer opens with:
   - Episode thumbnail as poster
   - Episode title (e.g., "Breaking Bad - 1. Pilot")
   - Same quality restrictions

## Quality Enforcement Logic

```typescript
// In VideoPlayer.tsx and QualitySelector.tsx
const getAllowedQualities = (plan: string): StreamQuality[] => {
  const p = plan.toLowerCase();
  if (p === 'diamond' || p === 'exclusive')
    return ['480p', '720p', '1080p', '2k', '4k'];
  if (p === 'gold' || p === 'special') return ['480p', '720p', '1080p'];
  if (p === 'silver') return ['480p', '720p'];
  return ['480p']; // Free
};
```

## Session Data Structure

```typescript
session?.user?.subscription?.plan; // 'Free' | 'Silver' | 'Gold' | 'Diamond'
```

Default: 'Free' if not authenticated or no subscription

## Optimization for External Streaming

The VideoPlayer is optimized for external HTTPS sources:

- Uses `preload="auto"` for faster playback start
- `crossOrigin="anonymous"` for CORS compatibility
- Buffer progress indicator showing loaded content
- Seamless quality switching preserves playback position
- Loading states during buffering

## Testing Checklist

- [x] Backend schema updated with stream_links (including 2K)
- [x] Admin panel can add/edit stream links
- [x] Movie playback requires authentication
- [x] Episode playback requires authentication
- [x] Unauthenticated users redirected to login
- [x] Quality restrictions work per plan tier
- [x] Quality switching preserves playback position
- [x] Fullscreen functionality works
- [x] Keyboard shortcuts work
- [x] Error messages display correctly
- [x] Player controls are responsive
- [x] Only database-available qualities shown in selector

## Known Limitations

1. **MP4 Source Switching**: When changing quality with direct MP4 URLs, video needs to reload. For truly seamless quality switching, HLS/DASH protocols would be needed.

2. **External Server Dependencies**: Playback quality depends on the external streaming servers. CORS must be properly configured on those servers.

3. **Mobile Optimization**: Player is functional but could be enhanced with mobile-specific controls and gestures.

## Future Enhancements

1. **HLS Support**: Implement adaptive bitrate streaming with HLS/DASH protocols
2. **Resume Playback**: Save watch progress to database
3. **Subtitles**: Add subtitle support with multiple languages
4. **Chromecast**: Enable casting to TV devices
5. **Download Option**: For premium users, allow offline downloads
6. **Watch Party**: Synchronized viewing for multiple users
7. **Quality Auto-Select**: Automatically select best quality based on internet speed
