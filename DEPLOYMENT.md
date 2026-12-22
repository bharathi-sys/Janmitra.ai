# JanMitra AI — Deployment Guide

## 1. Database Setup (PostgreSQL + pgvector on Supabase)

1. Create a Supabase project (or any PostgreSQL 15+ instance with `pgvector` enabled).
2. Open the **SQL Editor** and run [database/schema.sql](database/schema.sql) to create all 12 normalized tables, foreign keys, constraints, and the `IVFFlat` cosine vector index on `complaints.embedding`.
3. Alternatively, configure `DATABASE_URL=postgresql+asyncpg://...` in `backend/.env` and run Alembic migrations from `backend/`:
   ```bash
   alembic upgrade head
   ```
4. Seed clearly fictional demo records (optional):
   ```bash
   python scripts/seed_data.py
   ```

## 2. Backend Deployment (FastAPI)

Works on **Render**, **Railway**, **Fly.io**, or **Google Cloud Run**.

- Root directory: `backend`
- Install command: `pip install -r requirements.txt` (for lightweight deployments without PyTorch/Transformers, install `fastapi uvicorn sqlalchemy aiosqlite asyncpg pydantic-settings bcrypt python-multipart httpx scikit-learn numpy email-validator` — local NLP fallback works automatically with zero GPU needed!)
- Start command:
  ```bash
  uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
  ```
- Required environment variables:
  - `DATABASE_URL`
  - `SECRET_KEY` (32+ random characters)
  - `CORS_ORIGINS` (your deployed frontend URL, e.g. `https://janmitra.vercel.app`)
- Optional AI enhancement variables:
  - `USE_LLM_CLASSIFICATION=true` and `OPENAI_API_KEY=...`
  - `LIBRETRANSLATE_URL=https://...`

Verify deployment via `GET /api/health`. Interactive API docs are available at `/docs` and `/redoc`.

## 3. Frontend Deployment (React + Vite)

Works on **Vercel**, **Netlify**, or **Cloudflare Pages**.

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable:
  - `VITE_API_URL=https://<your-backend-host>/api`
- Add SPA rewrite fallback so client routes (`/login`, `/citizen/dashboard`, `/admin/super/dashboard`, `/track`) serve `index.html`.
  - Vercel `frontend/vercel.json` example:
    ```json
    { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
    ```

## 4. Security Checklist for Production

- Replace default `SECRET_KEY` with a strong cryptographically random key.
- Set `DEBUG=false` and restrict `CORS_ORIGINS` to your exact frontend domain(s).
- Use HTTPS everywhere.
- Store uploaded evidence photos in persistent object storage (e.g. Supabase Storage / S3) instead of ephemeral container disks.
- Change or remove seeded `@janmitra.demo` accounts before going live with real citizens.
