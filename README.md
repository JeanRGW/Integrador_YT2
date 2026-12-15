<p align="center">
  <img src="./docs/assets/sable-banner.svg" alt="Sable — Self-hosted Video Platform" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.9-050505?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5-050505?style=flat-square&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-050505?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/React-19-050505?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/FFmpeg-Worker-050505?style=flat-square&logo=ffmpeg&logoColor=white" alt="FFmpeg" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-050505?style=flat-square" alt="Apache-2.0 License" />
</p>

# Sable

**Sable** is a self-hosted video sharing and streaming platform built with a TypeScript/Express 5 REST API, direct-to-S3 presigned uploads, an asynchronous FFmpeg transcoding worker, PostgreSQL (Drizzle ORM), and a minimalist React web client.

---

## Screenshots

### Explore
![Sable Explore](./docs/assets/screenshot-explore.png)

### Watch & Manage
![Sable Watch](./docs/assets/screenshot-watch.png)

### Upload & Processing Queue
![Sable Upload](./docs/assets/screenshot-upload.png)

---

## Architecture Overview

Media transfer is decoupled from application traffic. Clients request a presigned POST policy from the API, upload raw footage directly to S3-compatible storage (such as MinIO), and confirm completion. A dedicated transcoder worker atomically claims queued jobs, transcodes videos to web-optimized H.264/AAC MP4 (`+faststart`), extracts metadata via `ffprobe`, streams the output to the videos bucket, and reports job completion back to the API.

```mermaid
sequenceDiagram
    participant C as Web Client
    participant A as Express API
    participant S as S3 / MinIO
    participant T as FFmpeg Worker
    participant P as PostgreSQL

    C->>A: POST /api/videos/initiate
    A->>P: Create pending upload job
    A-->>C: Presigned POST URL + fields
    C->>S: Direct multipart upload (raw video)
    C->>A: POST /api/videos/complete
    T->>A: GET /api/videos/jobs/next
    T->>S: Download raw upload
    T->>T: Transcode MP4 (H.264/AAC) + ffprobe
    T->>S: Stream transcoded MP4
    T->>A: POST /api/videos/jobs/complete
    A->>P: Publish video & delete raw upload
```

---

## Key Features

- **Direct-to-S3 Video Uploads & Thumbnails**: Presigned POST workflow with size caps, content-type enforcement, upload rate limiting, optional custom thumbnails, and hourly cleanup of abandoned uploads.
- **Asynchronous FFmpeg Transcoding**: Isolated worker (`transcoder/`) that claims jobs atomically, encodes to H.264/AAC MP4 (`+faststart`), extracts duration/resolution via `ffprobe`, auto-generates a fallback JPEG thumbnail when none is provided, streams outputs back to S3, and retries transient API failures.
- **Role-Based Auth & Visibility**: JWT authentication with `user` / `admin` roles, profile & password management, and `public`, `link-only`, and `hidden` video visibility controls.
- **Social Interactions & Video Management**: Video search with filters/sorting/pagination, in-app video editing (title, description, visibility, thumbnail), likes & dislikes, comments, and user avatar uploads with preview/confirmation modals.
- **Interactive OpenAPI Documentation**: Live Swagger UI served directly at `/api/docs` (raw spec at `/api/docs/openapi.yaml`).
- **Minimalist Web Frontend**: Dark-mode React + Vite + Tailwind CSS client (`web/`) with video discovery, streaming player, live S3 upload progress bar, processing queue monitor, likes, comments, and profile management.
- **Automated Tests & CI**: Vitest + Supertest suite and GitHub Actions workflow validating the API, transcoder, and web builds.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **API** | Node.js 22, TypeScript, Express 5, Zod, Swagger UI (OpenAPI 3.0) |
| **Database** | PostgreSQL 16, Drizzle ORM |
| **Storage & Media** | AWS SDK v3 (S3-compatible / MinIO), FFmpeg, `ffprobe` |
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Testing & DevOps** | Vitest, Supertest, Docker Compose, GitHub Actions |

---

## Quick Start (Docker Compose)

Run the entire stack (**PostgreSQL + MinIO + API + FFmpeg Transcoder + Web Client**) with one command:

```bash
docker compose up --build
```

Once running:
- **Web App**: http://localhost:5173 (override with `WEB_PORT`)
- **API**: http://localhost:3000/api/health
- **Interactive API Docs (Swagger UI)**: http://localhost:3000/api/docs
- **MinIO Console**: http://localhost:9001 (`minioadmin` / `minioadmin`)

> **Note:** Database migrations run automatically when the `api` container starts. Never reuse default secrets (`JWT_SECRET`, `TRANSCODER_SECRET`, MinIO credentials) in production.

---

## Local Development

Requires **Node.js 20+**, **PostgreSQL**, **FFmpeg**, and an S3-compatible store (e.g. **MinIO**).

### 1. API
```bash
npm ci
cp .env.example .env
npx drizzle-kit migrate
npm run dev
```

### 2. Transcoder Worker
```bash
cd transcoder
npm ci
npm run dev
```

### 3. Web Frontend
```bash
cd web
npm ci
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:3000`.

---

## Testing & Verification

```bash
# Build API (TypeScript + path alias resolution)
npm run build

# Run API test suite (Vitest + Supertest)
npm test

# Build Transcoder worker
cd transcoder && npm run build

# Build Web frontend
cd web && npm run build
```

---

## Documentation

- **Live Swagger UI**: `GET /api/docs`
- **OpenAPI 3.0 Spec**: [`docs/openapi.yaml`](./docs/openapi.yaml)
- **Full API Reference**: [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md)
- **Video Search API Guide**: [`docs/VIDEO_SEARCH_API.md`](./docs/VIDEO_SEARCH_API.md)
- **Transcoder Worker Guide**: [`transcoder/README.md`](./transcoder/README.md)

---

## Credits & Origin

This project originated as a team assignment for the **"Projeto em Computação"** class in the Computer Science program at **UNICENTRO** (*Universidade Estadual do Centro-Oeste*). The original version was developed collaboratively with [@GuilhermeKwT](https://github.com/GuilhermeKwT).

---

## License

Licensed under the [Apache-2.0 License](./LICENSE).
