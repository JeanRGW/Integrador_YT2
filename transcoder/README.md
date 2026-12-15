# Transcoder Worker

A lightweight polling-based video transcoding worker. It:

- Atomically claims the next pending upload job (`status = uploaded` -> `processing`) via `GET /api/videos/jobs/next`.
- Downloads the raw video object from the uploads S3 bucket.
- Transcodes it to web-optimized MP4 (H.264/AAC, `+faststart`) using FFmpeg.
- Extracts duration and resolution metadata using `ffprobe`.
- Streams the transcoded MP4 to the videos S3 bucket.
- Reports completion (`POST /api/videos/jobs/complete`) or failure (`POST /api/videos/jobs/fail`) using the shared `X-Transcoder-Secret` header.
- Cleans up temporary files in `finally` on both success and failure.

## Requirements

- FFmpeg and `ffprobe` installed and available on `PATH`.
- Node.js 20+.
- Running API instance exposing `/api/videos/jobs/next`, `/api/videos/jobs/complete`, and `/api/videos/jobs/fail`.

## Environment Variables

```env
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_UPLOADS_BUCKET=uploads
S3_VIDEOS_BUCKET=videos
API_BASE_URL=http://localhost:3000/api
TRANSCODER_SECRET=your-transcoder-secret
```

## Install & Run

```bash
cd transcoder
npm ci
npm run dev
```

For production builds:

```bash
npm run build
npm start
```
