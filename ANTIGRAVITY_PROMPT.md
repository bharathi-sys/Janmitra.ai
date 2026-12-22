# JanMitra AI - Handoff Prompt for Antigravity Agent

## Project Overview
Building **JanMitra AI** - AI-Assisted Citizen Grievance Classification and Routing Platform for a 24-hour college hackathon. A complete, functional web application (React + FastAPI + PostgreSQL) with AI/ML pipeline for complaint classification, duplicate detection, and intelligent routing.

## Current Status: ~60% Complete

### ✅ COMPLETED

#### Frontend (React + TypeScript + Vite + Tailwind + Shadcn UI)
- Project structure with workspaces (root, frontend, backend)
- All UI components: Button, Input, Textarea, Label, Card, Badge, Select, Dialog, Table, Tabs, DropdownMenu, Tooltip, Avatar, Separator, ScrollArea, Progress, Skeleton, Switch, Checkbox, RadioGroup, AlertDialog, Popover, Collapsible
- Layout components: Sidebar (role-based navigation), MainLayout
- Auth pages: Login, Register with form validation (Zod + React Hook Form)
- Contexts: AuthContext (JWT), ThemeContext (light/dark/system)
- API layer: Axios instance with interceptors, typed API endpoints
- Types: Complete TypeScript interfaces for all entities

#### Backend (FastAPI + SQLAlchemy + Pydantic)
- Config: Pydantic Settings with environment variables
- Database: Async SQLAlchemy with PostgreSQL + pgvector support
- Models: User, Department, Complaint, ComplaintCategory, ComplaintHistory, ResolutionEvidence, Feedback, ComplaintCluster, RoutingRule, Notification, AuditLog
- Schemas: Complete Pydantic models for all entities with validation
- ML Pipeline Modules:
  - `language_detection.py` - langdetect for 10+ Indian languages
  - `translation.py` - Google Translate integration with caching
  - `classification.py` - Rule-based keyword classifier with 8 categories
  - `embeddings.py` - Sentence Transformers (multilingual MiniLM-L12-v2)
  - `duplicate_detection.py` - Semantic similarity + geo proximity + ward matching
  - `routing.py` - Configurable routing engine with correction tracking

### 🔴 REMAINING WORK (Priority Order)

---

#### 1. Backend API Routes (CRITICAL - ~40 files needed)
Create all FastAPI routers in `backend/app/api/`:
```
app/api/
├── auth.py          # Login, register, profile, JWT tokens
├── users.py         # CRUD, role management
├── departments.py   # CRUD, officers, stats
├── categories.py    # CRUD, department filtering
├── complaints.py    # CRUD, status updates, assignment, evidence, notes, duplicates, feedback, tracking
├── routing.py       # Rules CRUD, correction, stats
├── analytics.py     # Dashboard stats, performance, trends, insights, export
├── notifications.py # List, mark read, unread count
├── upload.py        # Image/document upload
└── ai.py            # Classify, detect language, translate, find duplicates, embedding
```

#### 2. Backend Services Layer
- `app/services/auth_service.py` - Password hashing, JWT, user management
- `app/services/complaint_service.py` - Business logic for complaint lifecycle
- `app/services/ai_pipeline.py` - Orchestrates: detect lang → translate → classify → find duplicates → route → detect priority
- `app/services/notification_service.py` - Create notifications on events

#### 3. Database Migrations & Seed Data
- Alembic configuration in `backend/alembic/`
- Initial migration with all tables + pgvector extension
- `scripts/seed_data.py` - 30+ sample complaints, departments, categories, users (citizen, officer, dept_admin, super_admin)

#### 4. Frontend Pages (Role-Based Portals)
```
src/pages/
├── citizen/
│   ├── Dashboard.tsx      # Stats cards, recent complaints, quick actions
│   ├── SubmitComplaint.tsx # Multi-step form: description, location, images, language
│   ├── MyComplaints.tsx   # Searchable table with filters, pagination
│   ├── TrackComplaint.tsx # Public tracking by ID, timeline view
│   └── Notifications.tsx  # List with mark read
├── officer/
│   ├── Dashboard.tsx      # Assigned stats, overdue, quick actions
│   ├── Complaints.tsx     # Assigned complaints table
│   ├── TaskDetail.tsx     # View/update status, add notes, upload evidence
│   ├── Overdue.tsx        # Overdue complaints
│   └── Profile.tsx
├── admin/department/
│   ├── Dashboard.tsx      # Dept stats, workload, officer performance
│   ├── Complaints.tsx     # All dept complaints with assignment
│   ├── AssignComplaints.tsx # Drag-drop or modal assignment
│   ├── Officers.tsx       # Performance table
│   ├── Analytics.tsx      # Dept-level charts
│   └── Categories.tsx     # Manage categories
└── admin/super/
    ├── Dashboard.tsx      # Global stats, charts (Recharts)
    ├── Complaints.tsx     # All complaints with routing correction
    ├── Departments.tsx    # CRUD departments
    ├── Users.tsx          # User management, role assignment
    ├── Categories.tsx     # Global category management
    ├── RoutingRules.tsx   # Configure routing rules
    ├── Analytics.tsx      # Advanced charts, AI insights panel
    └── AuditLogs.tsx      # Searchable audit trail
```

#### 5. AI Pipeline Integration
- Wire `ai_pipeline.py` into complaint creation endpoint
- Store embeddings in pgvector column on Complaint model
- Background task for duplicate detection on submit
- Priority detection service

#### 6. Maps Integration
- Leaflet + OpenStreetMap in complaint submission (location picker)
- Map view in complaint detail/tracking pages

#### 7. Real-time Features (Optional but nice)
- WebSocket for notifications
- Server-Sent Events for status updates

#### 8. Testing & Polish
- Functional test script
- Demo credentials setup
- README.md with installation/deployment instructions
- `.env.example`

---

## Key Technical Details

### Database Schema Highlights
- **Complaint** has: `embedding VECTOR(384)`, `ai_classification JSONB`, `tracking_id` (unique)
- **ComplaintCluster** for duplicate grouping
- **RoutingRule** links Category → Department with priority
- **AuditLog** tracks all changes

### AI Pipeline Flow (MUST IMPLEMENT)
```
POST /complaints
  → detect_language(text)
  → translate_to_english(text, detected_lang)
  → classify(translated_text) → {category, dept, priority, keywords, confidence}
  → find_duplicates(translated_text, category_id, location)
  → route_complaint(category_id, ai_dept, priority)
  → detect_priority(text, category, keywords, duplicate_count)
  → save complaint with embedding, classification, routing
  → create notifications
  → return tracking_id
```

### Demo Credentials to Create
| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@janmitra.gov.in | Admin@123 |
| Dept Admin (Water) | water.admin@janmitra.gov.in | Admin@123 |
| Dept Admin (Roads) | roads.admin@janmitra.gov.in | Admin@123 |
| Officer (Water) | officer.water@janmitra.gov.in | Officer@123 |
| Officer (Roads) | officer.roads@janmitra.gov.in | Officer@123 |
| Citizen | citizen@janmitra.gov.in | Citizen@123 |

### Environment Variables (.env)
```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/janmitra
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_service_key
SECRET_KEY=change-me-in-production
OPENAI_API_KEY=optional
ANTHROPIC_API_KEY=optional
```

---

## File Structure Reference
```
Binary beats/
├── package.json                    # Root workspace
├── frontend/
│   ├── package.json
│   ├── tsconfig.json, vite.config.ts, tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx, index.css, App.tsx
│       ├── components/ui/          # 25+ Shadcn components ✅
│       ├── components/layout/      # Sidebar, MainLayout ✅
│       ├── contexts/               # Auth, Theme ✅
│       ├── lib/                    # api, auth, utils ✅
│       ├── types/                  # All interfaces ✅
│       └── pages/                  # 🔴 NEED TO CREATE ALL
├── backend/
│   ├── requirements.txt
│   ├── alembic/                    # 🔴 NEED TO SETUP
│   ├── scripts/seed_data.py        # 🔴 NEED TO CREATE
│   └── app/
│       ├── main.py                 # 🔴 NEED TO CREATE (FastAPI app)
│       ├── core/config.py          # ✅
│       ├── db/base.py              # ✅
│       ├── models/                 # ✅ All 8 models
│       ├── schemas/                # ✅ All schemas
│       ├── ml/                     # ✅ All 6 ML modules
│       ├── api/                    # 🔴 NEED 9 ROUTERS
│       └── services/               # 🔴 NEED 4 SERVICES
└── database/                       # SQL schema scripts (optional)
```

---

## Next Steps for Antigravity

1. **Start with backend API routes** - Create `backend/app/main.py` and all 9 routers
2. **Create services layer** - Auth, Complaint, AI Pipeline, Notification
3. **Setup Alembic** - Run migration, create seed script
4. **Build frontend pages** - Start with citizen portal, then officer, then admin
5. **Integrate AI pipeline** - Wire into complaint creation
6. **Test end-to-end** - Run the hackathon demo scenario
7. **Documentation** - README, deployment guide

## Hackathon Demo Scenario (Must Work)
1. Citizen logs in → Submits Telugu complaint about damaged road
2. AI detects Telugu → Translates → Classifies (Roads & Infrastructure, High priority)
3. Duplicate detection finds similar complaints in same ward
4. Routing engine assigns to Roads Department
5. Officer logs in → Sees complaint → Updates status → Uploads evidence
6. Citizen tracks status → Sees updates
7. Super Admin views analytics → Sees department performance
8. Admin corrects routing → System records correction

---

## Commands to Run
```bash
# Backend
cd backend
pip install -r requirements.txt
cp .env.example .env  # Configure
alembic upgrade head
python scripts/seed_data.py
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```

---

**Good luck! The foundation is solid - just need to wire it all together.**