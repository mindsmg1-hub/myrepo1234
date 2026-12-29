# GREEN CONNECT

**CONNECT LOCALLY. ACT SUSTAINABLY. GROW GLOBALLY.**

Green Connect is an AI-powered Environmental Intelligence and Community Operating System connecting individuals, students, teachers, schools, apartments, NGOs, verified recycling centres, and municipal partners.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Interactive Canvas Holographic Globe, Neural Network Visualiser, Eco Radar.
- **Backend**: Express + TypeScript (`server.ts`) with Vite dev middleware, HTTP-only HMAC-signed session auth, scrypt password hashing, role-based access control, CSV/JSON import-export, and persistent storage.
- **AI Engine**: Server-side `@google/genai` SDK (`ai.interactions.create` with `gemini-helium`) powering the AI Green Assistant, Smart Waste Identifier (multimodal image analysis), AI Eco Prediction Engine, and Admin Command Assistant.
- **Database & Storage**: Complete 45-table Supabase PostgreSQL schema (`supabase/migrations/001_green_connect_schema.sql`) with Row Level Security + iDrive e2 / S3-compatible and Supabase Storage integration readiness.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure your keys:
   - `GEMINI_API_KEY`: Required for AI Green Assistant, Smart Waste Identifier, and Admin AI Command.
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` & `SUPABASE_SERVICE_ROLE_KEY`: Optional Supabase PostgreSQL, Auth, and Storage connection.
   - `VITE_GOOGLE_MAPS_API_KEY`, `LOCATIONIQ_API_KEY`, `GEOAPIFY_API_KEY`: Optional Google Maps or alternative geocoding/mapping providers (Open-Meteo & OSM Nominatim fallbacks run automatically without keys).
   - `IQAIR_API_KEY`, `WAQI_API_KEY`, `OPENWEATHER_API_KEY`, `WEATHERAPI_KEY`, `OPENAQ_API_KEY`: Optional live weather & air quality station feeds (Open-Meteo Copernicus live telemetry runs automatically as fallback).
   - `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: Optional iDrive e2 / S3 object storage.
3. Run the full-stack development server:
   ```bash
   npm run dev
   ```
4. Apply the SQL schema in Supabase SQL Editor from `supabase/migrations/001_green_connect_schema.sql`.

## Deployment (GitHub & Vercel)

- Connect repository to Vercel or deploy Node/Express container.
- Configure environment variables in Vercel Project Settings (never commit `.env`).
- Build command: `npm run build`.

## Troubleshooting

- **AI Assistant returns 503**: Ensure `GEMINI_API_KEY` is configured in environment secrets.
- **Admin Command Centre login**: On a fresh database, use the **Initialize Root Administrator** option on the Admin Auth panel to securely create the first Super Administrator account without hardcoded credentials.
