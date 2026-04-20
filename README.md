# Call NPS Lab MVP

Internal MVP for predicting post-call customer NPS from help-center call recordings.

The prediction method intentionally avoids direct numeric LLM scoring. The backend transcribes a call, extracts a normalized first-person customer feedback statement, embeds that statement, compares it against configurable NPS anchor statements, and normalizes semantic similarities into NPS probabilities.

## Stack

- Backend: NestJS, TypeScript, REST DTOs, class-validator
- Frontend: Next.js App Router, shadcn-style UI, Tailwind, Recharts
- AI orchestration: Vercel AI SDK with OpenAI provider adapters
- Database: PostgreSQL with Prisma 7
- Jobs: BullMQ with Redis
- Storage: S3-compatible storage, with local fallback for quick testing

## Project Layout

```text
apps/api                 NestJS API
apps/api/prisma          Prisma schema, migration, seed
apps/web/next-app        Next.js App Router frontend
sample-data              Local transcript examples
docker-compose.yml       Postgres, Redis, MinIO, API, web
```

## Local Setup

### Docker

```bash
docker compose up --build
```

Open:

- Web: http://localhost:3000
- API health: http://localhost:4000/health
- MinIO console: http://localhost:9001

The Docker setup uses mock AI/transcription by default, so it works without provider keys.

### Manual Dev

Start Postgres and Redis locally, then:

```bash
cd apps/api
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run start:dev
```

In a second terminal:

```bash
cd apps/web/next-app
cp .env.example .env.local
npm install
npm run dev
```

## Example Flow

1. Open http://localhost:3000.
2. Upload one recording, or paste `sample-data/mock-call-transcript.txt`.
3. Select `0-10 anchors` or `3 buckets`.
4. Run analysis.
5. Review transcript, feedback summary, expected NPS, class probabilities, 0-10 distribution, confidence notes, and raw JSON.

## API Endpoints

- `POST /recordings/upload`
- `POST /analyses/:id/start`
- `GET /analyses/:id`
- `GET /analyses/:id/result`
- `GET /anchor-sets`
- `POST /anchor-sets`
- `PATCH /anchor-sets/:id`
- `GET /health`

## AI Providers

Defaults are safe for local testing:

```env
AI_PROVIDER=mock
TRANSCRIPTION_PROVIDER=mock
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=
```

If `OPENAI_API_KEY` is absent, embeddings fall back to a deterministic local hash embedding model and the API surfaces an uncertainty note. To use live providers, set:

```env
AI_PROVIDER=openai
TRANSCRIPTION_PROVIDER=openai
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=...
```

The speech-to-text provider boundary is `TranscriptionProvider`, with OpenAI implemented and Deepgram/AssemblyAI ready to add behind the same interface.

## Scoring Method

1. Normalize transcript segments.
2. Extract support-call facts and a first-person customer feedback text.
3. Embed the customer feedback text.
4. Embed/cache active anchor statements from the database.
5. Compute cosine similarities.
6. Aggregate paraphrase statements per score or bucket.
7. Apply minimum-similarity subtraction, temperature scaling, and smoothing.
8. Average active anchor sets.
9. Return expected NPS, `0..10` distribution, promoter/passive/detractor probabilities, confidence, and uncertainty notes.

Anchor sets are seeded in `apps/api/prisma/seed.ts` and can be edited at `/anchor-sets`.

## Calibration Path

Intermediate artifacts are persisted:

- original recording metadata
- transcript and transcript segments
- extraction JSON
- raw anchor similarities
- final NPS probabilities
- audit log events

This gives a direct path to later compare predictions with real post-call survey labels and recalibrate anchor sets, temperature, smoothing, and score mappings.
