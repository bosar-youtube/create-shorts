# Short-Form Video Creator

Automatically clip long-form YouTube videos into vertical short-form content (Shorts, Reels, TikTok) with captions and a branded banner overlay.

## First-Time Setup

Guide the user through these steps one at a time.

### Step 1: YouTube Handle
Ask: "What's your YouTube handle? (e.g. @your-channel)"

Then update `src/ShortForm/YouTubeBanner.tsx` - change `CHANNEL_HANDLE` to their handle.

Also ask: "Do you want to keep the banner text 'Follow me on YouTube' or change it?"
If they want to change it, update `BANNER_TEXT` in the same file.

### Step 2: System Dependencies
FFmpeg is required for video processing:
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt install ffmpeg
```

### Step 3: Install Node Dependencies
```bash
npm install
```

### Step 4: Environment Variables
```bash
cp .env.example .env
```

Guide them to get:
1. **Deepgram API key** (required) - Sign up at https://deepgram.com for speech-to-text
2. **Anthropic API key** (required) - For AI clip selection at https://console.anthropic.com/settings/keys
3. **Gemini API key** (optional) - For frame classification at https://aistudio.google.com/apikey

### Step 5: Test
```bash
node scripts/create-shorts.js path/to/any-video.mp4 2
```

This will create 2 short clips in the `out/` directory.

## Usage

```bash
# Create 3 shorts from a video
node scripts/create-shorts.js my-video.mp4 3

# Preview in Remotion Studio
npm run dev
```

## How It Works

1. **Extract audio** from video (FFmpeg)
2. **Transcribe** with word-level timing (Deepgram)
3. **Classify frames** every 15-30s (Gemini - talking head vs screen share)
4. **Select best clips** using AI analysis (Claude)
5. **Extract each clip** (FFmpeg, preserves original 16:9)
6. **Transcribe each clip** for captions (Deepgram)
7. **Render** vertical 9:16 video with banner + captions (Remotion)

## Output Format

- 1080x1920 vertical video (9:16)
- Original video letterboxed in center
- YouTube banner at top with your handle
- Rolling word-by-word captions at bottom
- H.264 codec, CRF 18 quality, 30fps

## Customization

- **Banner**: Edit `src/ShortForm/YouTubeBanner.tsx`
- **Colors**: Edit `src/ShortForm/types.ts` (COLORS object)
- **Caption style**: Edit `src/ShortForm/Caption.tsx`
- **Text overlays**: Edit `src/ShortForm/TextOverlay.tsx`

## Tech Stack

- Remotion (React-based video rendering)
- FFmpeg (video processing)
- Deepgram (speech-to-text)
- Claude (clip selection)
- Gemini (frame classification)
