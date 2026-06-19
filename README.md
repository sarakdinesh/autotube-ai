# AutoTube AI — YouTube Automation SaaS

Full-stack SaaS for automated faceless YouTube video creation, rendering, and publishing.

## Local Setup (no Docker)

### Prerequisites

1. **Node.js 20+**
2. **PostgreSQL** — install locally and create a database:
   ```sql
   CREATE DATABASE youtube_automation;
   ```
3. **Redis** — optional. Set `USE_REDIS=true` only if you have Redis running locally.  
   By default the pipeline runs **in-process** (no Redis required).

### 1. Backend

```powershell
cd backend
copy .env.example .env
npm install
npm run db:generate
npm run db:push
npm run start:dev
```

API: http://localhost:4000/api

### 2. Frontend

```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

App: http://localhost:3000

### Environment (`backend/.env`)

| Variable | Default | Notes |
|----------|---------|-------|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/youtube_automation` | Match your local Postgres credentials |
| `USE_REDIS` | `false` | Set `true` when Redis is available |
| `REDIS_URL` | `redis://localhost:6379` | Only used when `USE_REDIS=true` |
| `STORAGE_PATH` | `./storage` | Local folder for videos, audio, thumbnails |
| `FRONTEND_URL` | `http://localhost:3000` | CORS origin |

Add API keys as needed (OpenAI, ElevenLabs, YouTube OAuth). The app works without them using fallbacks.

## Full Pipeline

```
Topic → Script → Voice → Images → FFmpeg Render → Thumbnail → SEO → YouTube Upload
```

Trigger via **Videos → Generate Video** or **Workflows**.

## API Overview

| Module | Base Path |
|--------|-----------|
| Auth | `/api/auth` |
| Channels | `/api/channels` |
| Projects | `/api/projects` |
| Topics | `/api/topics` |
| Workflows | `/api/workflows` |
| Analytics | `/api/analytics` |
| Notifications | `/api/notifications` |
| Teams | `/api/teams` |
| Billing | `/api/billing` |
| Files | `/api/files/*` |

## Docker (later)

When you're ready to containerize:

```bash
docker compose up --build
```

Services: `postgres`, `redis`, `api` (4000), `web` (3000). Set `USE_REDIS=true` in the api service environment.
