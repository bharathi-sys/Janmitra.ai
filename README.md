# JanMitra AI — AI-Assisted Citizen Grievance Classification & Routing Platform

**JanMitra AI** is a responsive full-stack web application built for intelligent municipal grievance intake, multilingual normalization, semantic duplicate clustering, configurable department routing, officer workflow tracking, and live executive analytics.

> **Disclaimer:** All sample users, complaints, departments, and metrics seeded by `seed_data.py` are **fictional demonstration data**.

## Key Features

### 4 Role-Based Web Portals
1. **Citizen Portal** (`/citizen/*`): Register/login, submit multilingual grievances (English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi), attach images, pin exact locations on **Leaflet/OpenStreetMap**, run **Live AI Preview** before submission, track status via unique Tracking ID (`JM-2026-XXXXXX`), receive notifications, submit 1–5★ feedback, and reopen resolved complaints.
2. **Government Officer Portal** (`/officer/*`): View assigned & department complaints with AI summaries, accept assignments, update workflow status, add timestamped progress notes, upload resolution evidence photos/PDFs (validated by magic bytes), view overdue SLA queue, and request reassignment with justification.
3. **Department Admin Portal** (`/admin/department/*`): Monitor department workload & KPIs, assign/reassign complaints to officers with live active-load indicators, handle reassignment requests, manage department categories & SLA targets, view officer performance charts, and correct misrouted complaints.
4. **Super Admin Portal** (`/admin/super/*`): Global command dashboard with Recharts visualizations, multi-dimensional filters, live database-derived **AI Insights Panel**, duplicate complaint clusters view, routing rules engine & correction history, departments/categories/users RBAC management, immutable **Audit Logs**, and CSV/JSON report export.

### Public Tracking Portal
- `/track`: Anyone with a tracking ID can inspect live status progress, workflow timeline, and pinned map location with citizen PII (email/phone) masked.

### 6-Step AI Intelligence Pipeline
1. **Language Detection**: Unicode script detection for Telugu, Hindi/Marathi, Tamil, Kannada, Malayalam, Bengali, Gujarati, Punjabi + romanized Indic hints (upgradable with `langdetect`). Preserves original text verbatim.
2. **Language Normalization**: Translates regional grievances to English via configured `LibreTranslate` / `googletrans`, with a built-in **local civic glossary fallback** (transparently flagged `fallback_mode: true`).
3. **Classification**: Weighted NLP classification (+ optional OpenAI LLM mode via `USE_LLM_CLASSIFICATION=true`) identifying category, department, keywords, location, confidence, and reasoning.
4. **Semantic Duplicate Detection**: Generates **384-dimensional embeddings** (`sentence-transformers` when available, otherwise deterministic concept-weighted + n-gram hashing fallback) combined with Haversine geographic proximity, ward match, and time window. Preserves every individual citizen record and allows officials to confirm/reject duplicate grouping.
5. **Intelligent Routing**: Configurable DB-backed priority rules (with optional JSON conditions) route complaints to departments. Admin corrections preserve `original_predicted_department_id`, reason, actor, and timestamp in `audit_logs`.
6. **Explainable Priority Scoring**: Assigns `Critical`, `High`, `Medium`, or `Low` considering safety hazards, severity, duration, affected population, and duplicate cluster volume—flagging critical issues for mandatory human official review.

## Architecture & Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Shadcn/Radix UI, React Router v6, Recharts, Leaflet + OpenStreetMap, Lucide Icons, Sonner
- **Backend**: Python, FastAPI, SQLAlchemy 2.0 Async, Pydantic v2, bcrypt, HS256 JWT, Alembic
- **Database**: Dual-mode! **PostgreSQL + `pgvector`** (Supabase-ready via `database/schema.sql` and Alembic) OR zero-config **SQLite** (`sqlite+aiosqlite:///./janmitra.db`) for instant local hackathon demos.

## Quick Start (Local Demo)

### 1. Backend Setup
```bash
cd backend
# Install Python packages if not already present:
# pip install fastapi uvicorn sqlalchemy aiosqlite asyncpg pydantic-settings bcrypt python-multipart httpx scikit-learn numpy email-validator pytest pytest-asyncio

python scripts/seed_data.py --reset
python -m uvicorn main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

Or from the repository root:
```bash
npm run dev:backend
npm run dev:frontend
```

See [DEMO_CREDENTIALS.md](DEMO_CREDENTIALS.md) for demo accounts (password: `Demo@123`) and walkthrough steps, and [DEPLOYMENT.md](DEPLOYMENT.md) for production setup on Supabase + Render/Railway + Vercel.

## Running Automated Tests

```bash
cd backend
python -m pytest -v
```

### Verified Test Results
- `test_health_and_ai_metadata`: **PASSED** (AI provider transparency & health status)
- `test_public_register_enforces_citizen_and_rbac`: **PASSED** (prevents role escalation; enforces 403 on admin endpoints for citizens)
- `test_full_hackathon_telugu_workflow_and_routing_correction`: **PASSED** (Telugu damaged-road submission → `te` detection → English normalization → Roads Department routing → semantic duplicate matching → officer update + PNG evidence upload + spoofed upload rejection → public tracking PII masking → citizen 5★ feedback → Super Admin routing correction → live analytics, AI insights, CSV export, audit logs)

## Project Structure

```
├── backend/
│   ├── main.py                      # FastAPI entrypoint & CORS / static uploads
│   ├── alembic/                     # Alembic migrations config & initial revision
│   ├── app/core/                    # Config & bcrypt/JWT security
│   ├── app/db/                      # Async DB engine & PG/SQLite portable types
│   ├── app/models/                  # 12 normalized SQLAlchemy tables
│   ├── app/schemas/                 # Pydantic schemas
│   ├── app/ml/                      # 7 AI/ML modules (lang, translate, classify, embed, dup, route, priority)
│   ├── app/services/                # auth, complaint, ai_pipeline, notification/audit, analytics
│   ├── app/api/routes/              # 10 REST API routers
│   ├── scripts/seed_data.py         # 36 fictional complaints + 3 clusters + 18 demo users
│   └── tests/test_janmitra_e2e.py   # End-to-end pytest suite
├── frontend/
│   └── src/
│       ├── components/ui/           # Shadcn UI primitives
│       ├── components/layout/       # Role-based Sidebar & MainLayout
│       ├── components/shared/       # Badges, Leaflet map, Timeline, NotificationBell
│       ├── contexts/                # AuthContext & ThemeContext
│       ├── lib/                     # Typed Axios API layer & auth utils
│       └── pages/                   # Landing, Auth, Citizen, Officer, Dept Admin, Super Admin
├── database/schema.sql              # Native PostgreSQL + pgvector DDL (Supabase)
├── .env.example
├── DEMO_CREDENTIALS.md
└── DEPLOYMENT.md
```
