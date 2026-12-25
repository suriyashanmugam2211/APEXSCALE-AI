# ApexScale AI

**Never Miss a Customer. Automate Your Business. Grow Smarter.**

ApexScale AI is a multilingual AI-powered business operating assistant built first for salons and beauty studios (demonstrated with **Glow Studio** in Chennai), and extensible to tuition centres, repair shops, clinics (administrative scheduling), fitness studios, retail, and agencies.

## Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Backend:** Express + TypeScript (`server.ts`) with modular API routers under `server/`
- **AI Orchestration:** Server-side `@google/genai` (`ai.interactions.create` with `gemini-helium` and function calling) + `gemini-embedding-2` for RAG semantic retrieval
- **Voice AI Adapter:** Sarvam AI (`saaras:v4` STT & `bulbul:v4-flash` TTS) when `SARVAM_API_KEY` is configured
- **Database:** Complete Supabase PostgreSQL + `pgvector` + Row Level Security migrations in `/supabase/migrations/001_initial_schema.sql` and seed script in `/supabase/seed.sql` (target project: `https://mrpzuivhcjypaljcchxk.supabase.co`). When Supabase service keys are omitted, the app runs against an atomic persistent local server store (`.data/apexscale-db.json`) with an explicit **Demo Mode · Local Store** indicator.

## Environment Variables

Copy `.env.example` to `.env`:

- **Mandatory for live AI:** `GEMINI_API_KEY`
- **Optional for live Supabase PostgreSQL:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Optional for Voice AI:** `SARVAM_API_KEY`
- **Optional for External Integrations:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `EMAIL_PROVIDER_API_KEY`

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm start
```

## Demo Access

Click **Explore Glow Studio Demo** on the home page (or **Demo Owner View / Demo Staff View** on the sign-in page) to test the pre-seeded Chennai salon workspace immediately.
