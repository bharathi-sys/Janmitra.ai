const pptxgen = require('pptxgenjs');

const pres = new pptxgen();

const THEME = {
  name: "JanMitraTheme",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1E3A5F",    // Dark navy
    lt1: "FFFFFF",    // White
    dk2: "2C3E50",    // Dark slate
    lt2: "F4F6F8",    // Light gray
    accent1: "2E86C1", // Primary blue
    accent2: "17A589", // Teal green
    accent3: "F39C12", // Amber
    accent4: "E74C3C", // Red
    accent5: "8E44AD", // Purple
    accent6: "27AE60", // Green
    hlink: "2E86C1",
    folHlink: "1B4F72"
  }
};

pres.layout = "LAYOUT_16x9";
pres.theme = THEME;
pres.company = "JanMitra AI";
pres.subject = "AI-Assisted Citizen Grievance Classification & Routing Platform";
pres.author = "Hackathon Team";

const C = pres.SchemeColor;

const titleSlideLayout = pres.defineSlideMaster({
  title: "TITLE_SLIDE",
  background: { color: "1E3A5F" },
  objects: [
    { placeholder: { name: "title", options: { x: 1.5, y: 1.8, w: 10, h: 1.5, color: "FFFFFF", fontSize: 44, bold: true, align: "center", fontFace: "Calibri" } } },
    { placeholder: { name: "subtitle", options: { x: 1.5, y: 3.5, w: 10, h: 1, color: "D5DBDB", fontSize: 24, align: "center", fontFace: "Calibri" } } },
    { placeholder: { name: "footer", options: { x: 1, y: 5.0, w: 11.3, h: 0.5, color: "85C1E9", fontSize: 14, align: "center", fontFace: "Calibri" } } }
  ]
});

const sectionDividerLayout = pres.defineSlideMaster({
  title: "SECTION_DIVIDER",
  background: { color: "2C3E50" },
  objects: [
    { placeholder: { name: "title", options: { x: 1.5, y: 2.0, w: 10, h: 1.2, color: "FFFFFF", fontSize: 40, bold: true, align: "center", fontFace: "Calibri" } } },
    { placeholder: { name: "body", options: { x: 2, y: 3.5, w: 9, h: 1, color: "D5DBDB", fontSize: 18, align: "center", fontFace: "Calibri" } } }
  ]
});

const contentLayout = pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: "FFFFFF" },
  objects: [
    { placeholder: { name: "title", options: { x: 0.7, y: 0.4, w: 11.9, h: 0.8, color: "1E3A5F", fontSize: 32, bold: true, fontFace: "Calibri" } } },
    { placeholder: { name: "body", options: { x: 0.7, y: 1.5, w: 11.9, h: 3.8, color: "2C3E50", fontSize: 16, fontFace: "Calibri" } } },
    { text: "JanMitra AI  |  Hackathon 2024", options: { x: 0.7, y: 5.2, w: 5, h: 0.3, color: "85929E", fontSize: 10, fontFace: "Calibri" } },
    { text: "Confidential", options: { x: 10.5, y: 5.2, w: 2, h: 0.3, color: "85929E", fontSize: 10, align: "right", fontFace: "Calibri" } }
  ],
  margin: [0.5, 0.5, 0.8, 0.5]
});

const twoColumnLayout = pres.defineSlideMaster({
  title: "TWO_COLUMN",
  background: { color: "FFFFFF" },
  objects: [
    { placeholder: { name: "title", options: { x: 0.7, y: 0.4, w: 11.9, h: 0.8, color: "1E3A5F", fontSize: 32, bold: true, fontFace: "Calibri" } } },
    { placeholder: { name: "left", options: { x: 0.7, y: 1.5, w: 5.5, h: 3.8, color: "2C3E50", fontSize: 15, fontFace: "Calibri" } } },
    { placeholder: { name: "right", options: { x: 6.8, y: 1.5, w: 5.5, h: 3.8, color: "2C3E50", fontSize: 15, fontFace: "Calibri" } } },
    { text: "JanMitra AI  |  Hackathon 2024", options: { x: 0.7, y: 5.2, w: 5, h: 0.3, color: "85929E", fontSize: 10, fontFace: "Calibri" } },
    { text: "Confidential", options: { x: 10.5, y: 5.2, w: 2, h: 0.3, color: "85929E", fontSize: 10, align: "right", fontFace: "Calibri" } }
  ],
  margin: [0.5, 0.5, 0.8, 0.5]
});

const cardsLayout = pres.defineSlideMaster({
  title: "CARDS_LAYOUT",
  background: { color: "FFFFFF" },
  objects: [
    { placeholder: { name: "title", options: { x: 0.7, y: 0.4, w: 11.9, h: 0.8, color: "1E3A5F", fontSize: 32, bold: true, fontFace: "Calibri" } } },
    { placeholder: { name: "body", options: { x: 0.7, y: 1.4, w: 11.9, h: 4.0, color: "2C3E50", fontSize: 14, fontFace: "Calibri" } } },
    { text: "JanMitra AI  |  Hackathon 2024", options: { x: 0.7, y: 5.2, w: 5, h: 0.3, color: "85929E", fontSize: 10, fontFace: "Calibri" } },
    { text: "Confidential", options: { x: 10.5, y: 5.2, w: 2, h: 0.3, color: "85929E", fontSize: 10, align: "right", fontFace: "Calibri" } }
  ],
  margin: [0.5, 0.5, 0.8, 0.5]
});

const chartLayout = pres.defineSlideMaster({
  title: "CHART_LAYOUT",
  background: { color: "FFFFFF" },
  objects: [
    { placeholder: { name: "title", options: { x: 0.7, y: 0.4, w: 11.9, h: 0.8, color: "1E3A5F", fontSize: 32, bold: true, fontFace: "Calibri" } } },
    { placeholder: { name: "chart", options: { x: 0.7, y: 1.4, w: 11.9, h: 4.0 } } },
    { text: "JanMitra AI  |  Hackathon 2024", options: { x: 0.7, y: 5.2, w: 5, h: 0.3, color: "85929E", fontSize: 10, fontFace: "Calibri" } },
    { text: "Confidential", options: { x: 10.5, y: 5.2, w: 2, h: 0.3, color: "85929E", fontSize: 10, align: "right", fontFace: "Calibri" } }
  ],
  margin: [0.5, 0.5, 0.8, 0.5]
});

function addStatCard(slide, x, y, value, label, color) {
  slide.addShape("ROUNDED_RECTANGLE", {
    x, y, w: 2.5, h: 1.4,
    fill: { color: "F4F6F8" },
    line: { color: color, width: 2 },
    rectRadius: 0.15,
    shadow: { type: "outer", color: "000000", blur: 4, offset: 2, angle: 270, opacity: 0.1 }
  });
  slide.addText(value, {
    x, y: y + 0.15, w: 2.5, h: 0.7,
    fontSize: 36, bold: true, color, align: "center", fontFace: "Calibri", margin: 0
  });
  slide.addText(label, {
    x, y: y + 0.85, w: 2.5, h: 0.5,
    fontSize: 13, color: "5D6D7E", align: "center", fontFace: "Calibri", margin: 0
  });
}

function addIconCircle(slide, x, y, iconText, color) {
  slide.addShape("ELLIPSE", {
    x, y, w: 0.55, h: 0.55,
    fill: { color },
    line: { color: "none" }
  });
}

pres.addSection({ title: "Introduction" });

let slide = pres.addSlide({ masterName: "TITLE_SLIDE", sectionTitle: "Introduction" });
slide.addText("JanMitra AI", { placeholder: "title" });
slide.addText("AI-Assisted Citizen Grievance Classification & Routing Platform", { placeholder: "subtitle" });
slide.addText("24-Hour College Hackathon Project  |  Full-Stack Web Application", { placeholder: "footer" });
slide.addNotes("JanMitra AI - A complete AI-powered citizen grievance management platform built for a 24-hour hackathon. This presentation covers the problem, solution, architecture, workflow, tech stack, features, and conclusion.");

pres.addSection({ title: "Problem Statement" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Problem Statement" });
slide.addText("Problem Statement", { placeholder: "title" });
slide.addText("Why current grievance systems fail citizens and governments", { placeholder: "body" });
slide.addNotes("Current grievance systems suffer from manual classification, poor routing, no duplicate detection, language barriers, and lack of transparency. Citizens don't know status, officers are overloaded, and admins have no analytics.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Problem Statement" });
slide.addText("Key Pain Points in Current Grievance Systems", { placeholder: "title" });
slide.addText([
  { text: "Manual Classification", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Complaints routed manually → delays, errors, inconsistency", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "No Duplicate Detection", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Same issue reported multiple times → wasted resources, citizen frustration", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Language Barriers", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Regional language complaints (Telugu, Hindi, Tamil) not processed efficiently", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Poor Routing & No Accountability", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Wrong department assignment → ping-pong between depts, no correction tracking", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "No Visibility for Citizens", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Citizens can't track progress → loss of trust, repeated follow-ups", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "No Analytics for Decision Makers", options: { bullet: true, breakLine: true, fontSize: 16 } },
  { text: "Admins lack real-time dashboards, SLA tracking, performance metrics", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } }
], { placeholder: "body" });
slide.addNotes("Six major pain points: 1) Manual classification causes delays and errors. 2) No duplicate detection wastes resources. 3) Language barriers exclude regional language speakers. 4) Poor routing with no accountability. 5) Citizens lack visibility into complaint status. 6) Admins have no analytics for data-driven decisions.");

pres.addSection({ title: "Solution" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Solution" });
slide.addText("Our Solution", { placeholder: "title" });
slide.addText("JanMitra AI: End-to-end AI-powered grievance management", { placeholder: "body" });
slide.addNotes("JanMitra AI solves all six pain points with a complete AI pipeline that classifies, translates, detects duplicates, routes intelligently, and provides full transparency to all stakeholders.");

slide = pres.addSlide({ masterName: "TWO_COLUMN", sectionTitle: "Solution" });
slide.addText("JanMitra AI Solution", { placeholder: "title" });
slide.addText([
  { text: "AI Classification Pipeline", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Language detection → Translation → Category/Dept/Priority classification", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Semantic Duplicate Detection", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Multilingual embeddings + cosine similarity + geo proximity", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Intelligent Routing Engine", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Configurable rules + AI prediction + admin correction tracking", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Priority Detection (4 levels)", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Critical, High, Medium, Low with reasoning", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
], { placeholder: "left" });
slide.addText([
  { text: "Four Role-Based Portals", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Citizen, Officer, Department Admin, Super Admin", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Full Transparency & Tracking", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Unique tracking ID, timeline, status notifications", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Real-Time Analytics Dashboards", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Recharts visualizations, AI insights, SLA compliance", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Multilingual Support", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "10+ Indian languages (Telugu, Hindi, Tamil, etc.)", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
  { text: "Audit Trail & Accountability", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Complete history, routing corrections, performance metrics", options: { bullet: true, breakLine: true, fontSize: 13, color: "5D6D7E" } },
], { placeholder: "right" });
slide.addNotes("JanMitra AI provides 8 core capabilities: AI classification pipeline with 6 steps, semantic duplicate detection using embeddings, intelligent routing with correction tracking, 4-level priority detection, 4 role-based portals, full citizen transparency, real-time analytics with AI insights, and multilingual support for 10+ Indian languages.");

pres.addSection({ title: "Overview" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Overview" });
slide.addText("Platform Overview", { placeholder: "title" });
slide.addText("Complete citizen-to-officer-to-admin workflow in one platform", { placeholder: "body" });
slide.addNotes("The platform connects citizens, officers, department admins, and super admins in a seamless workflow. Citizens submit complaints in any language, AI processes them, officers resolve them, and admins monitor everything with analytics.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Overview" });
slide.addText("End-to-End Workflow", { placeholder: "title" });
slide.addText([
  { text: "1. CITIZEN SUBMITS", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "2E86C1" } },
  { text: "Multilingual complaint with location, images, description", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "2. AI PROCESSES (6 Steps)", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "17A589" } },
  { text: "Language detection → Translation → Classification → Duplicate detection → Routing → Priority", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "3. AUTO-ASSIGNED TO OFFICER", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "F39C12" } },
  { text: "Routed to correct department, assigned to available officer with SLA deadline", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "4. OFFICER RESOLVES", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "8E44AD" } },
  { text: "Updates status, adds notes, uploads evidence, marks resolved", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "5. CITIZEN TRACKS & FEEDBACK", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "E74C3C" } },
  { text: "Real-time tracking via unique ID, submits feedback after resolution", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "6. ADMIN MONITORS & ANALYZES", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "27AE60" } },
  { text: "Dashboards, AI insights, routing corrections, performance reports", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
], { placeholder: "body" });
slide.addNotes("Six-step workflow: 1) Citizen submits in any language with location and images. 2) AI pipeline processes in 6 steps automatically. 3) Auto-assigned to correct department and officer with SLA. 4) Officer resolves with evidence. 5) Citizen tracks via unique ID and gives feedback. 6) Admin monitors with real-time dashboards and AI insights.");

slide = pres.addSlide({ masterName: "CARDS_LAYOUT", sectionTitle: "Overview" });
slide.addText("Four Role-Based Portals", { placeholder: "title" });
addStatCard(slide, 0.7, 1.5, "👤", "Citizen Portal", "2E86C1");
slide.addText([
  { text: "Submit complaints in any language", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Track via unique ID", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "View AI classification results", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Submit feedback after resolution", options: { bullet: true, breakLine: true, fontSize: 12 } },
], { x: 0.7, y: 3.0, w: 2.5, h: 2.0, fontSize: 12, color: "5D6D7E" });

addStatCard(slide, 3.5, 1.5, "🛡️", "Officer Portal", "17A589");
slide.addText([
  { text: "View assigned complaints", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Update status & add notes", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Upload resolution evidence", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Request reassignment", options: { bullet: true, breakLine: true, fontSize: 12 } },
], { x: 3.5, y: 3.0, w: 2.5, h: 2.0, fontSize: 12, color: "5D6D7E" });

addStatCard(slide, 6.3, 1.5, "🏢", "Dept Admin Portal", "F39C12");
slide.addText([
  { text: "Assign complaints to officers", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Monitor workload & SLA", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Correct incorrect routing", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "View officer performance", options: { bullet: true, breakLine: true, fontSize: 12 } },
], { x: 6.3, y: 3.0, w: 2.5, h: 2.0, fontSize: 12, color: "5D6D7E" });

addStatCard(slide, 9.1, 1.5, "📊", "Super Admin Portal", "8E44AD");
slide.addText([
  { text: "Global dashboard & analytics", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Manage users, roles, departments", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "Configure routing rules", options: { bullet: true, breakLine: true, fontSize: 12 } },
  { text: "AI insights & audit logs", options: { bullet: true, breakLine: true, fontSize: 12 } },
], { x: 9.1, y: 3.0, w: 2.5, h: 2.0, fontSize: 12, color: "5D6D7E" });
slide.addNotes("Four distinct portals: Citizen (submit, track, feedback), Officer (resolve, evidence, notes), Department Admin (assign, monitor, correct routing), Super Admin (global analytics, user management, routing config, audit logs). Each role sees only what they need.");

pres.addSection({ title: "Architecture" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Architecture" });
slide.addText("System Architecture", { placeholder: "title" });
slide.addText("Scalable, secure, and maintainable full-stack architecture", { placeholder: "body" });
slide.addNotes("The architecture follows a clean separation: React/TypeScript frontend, FastAPI backend, PostgreSQL with pgvector for embeddings, and a modular ML pipeline. All components communicate via REST APIs with JWT authentication.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Architecture" });
slide.addText("High-Level Architecture", { placeholder: "title" });
slide.addText([
  { text: "FRONTEND LAYER", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "2E86C1" } },
  { text: "React 18 + TypeScript + Vite", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Tailwind CSS + Shadcn UI Components", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "React Router + Axios + Recharts", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Leaflet + OpenStreetMap for Maps", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "BACKEND LAYER", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "17A589" } },
  { text: "FastAPI (Python 3.11+) with async SQLAlchemy", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Pydantic v2 validation + JWT Authentication", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "RESTful APIs with role-based access control", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "DATA LAYER", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "F39C12" } },
  { text: "PostgreSQL 15+ with pgvector extension", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Supabase for auth/storage (optional)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Alembic migrations + normalized schema", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
], { placeholder: "body" });
slide.addNotes("Three-layer architecture: Frontend (React/TypeScript/Vite/Tailwind/Shadcn/Recharts/Leaflet), Backend (FastAPI/Python/SQLAlchemy/Pydantic/JWT), Data (PostgreSQL/pgvector/Supabase/Alembic). Clean separation enables independent scaling and maintenance.");

slide = pres.addSlide({ masterName: "TWO_COLUMN", sectionTitle: "Architecture" });
slide.addText("AI/ML Pipeline Architecture", { placeholder: "title" });
slide.addText([
  { text: "Modular ML Services", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "LanguageDetector (langdetect)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "TranslationService (Google Translate)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "ComplaintClassifier (Rule-based + keywords)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "EmbeddingService (Sentence Transformers)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "DuplicateDetector (Cosine similarity + geo)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "RoutingEngine (Configurable rules)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "PriorityDetector (4-level with reasoning)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
], { placeholder: "left" });
slide.addText([
  { text: "Pipeline Orchestration", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "AI Pipeline Service coordinates all steps", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Async execution for non-blocking API", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Fallback to local models if LLM unavailable", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Data Storage", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "Embeddings stored in pgvector column", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "AI classification JSON in complaint record", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Routing corrections tracked for learning", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Audit logs for all AI decisions", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Configurable LLM Integration", options: { bullet: true, breakLine: true, fontSize: 16, bold: true } },
  { text: "OpenAI / Anthropic API keys via env", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Graceful degradation to local models", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
], { placeholder: "right" });
slide.addNotes("AI Pipeline has 7 modular services: LanguageDetector, TranslationService, ComplaintClassifier, EmbeddingService, DuplicateDetector, RoutingEngine, PriorityDetector. All orchestrated by AI Pipeline Service with async execution. Embeddings stored in pgvector. LLM integration configurable with graceful fallback to local models.");

pres.addSection({ title: "Workflow" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Workflow" });
slide.addText("AI Processing Workflow", { placeholder: "title" });
slide.addText("6-step pipeline from submission to routing", { placeholder: "body" });
slide.addNotes("The AI workflow has 6 sequential steps: Language Detection, Translation, Classification, Duplicate Detection, Intelligent Routing, and Priority Detection. Each step builds on the previous and all results are stored for transparency.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Workflow" });
slide.addText("6-Step AI Pipeline", { placeholder: "title" });

const steps = [
  { num: "1", title: "Language Detection", desc: "Detects English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi using langdetect. Preserves original text.", color: "2E86C1" },
  { num: "2", title: "Language Normalization", desc: "Translates non-English complaints to English for processing. Uses Google Translate with caching. Stores both original and translated versions.", color: "17A589" },
  { num: "3", title: "Complaint Classification", desc: "Keyword-based classifier identifies: Category, Department, Keywords, Problem description, Location, Urgency, Priority, Confidence score. 8 categories supported.", color: "F39C12" },
  { num: "4", title: "Semantic Duplicate Detection", desc: "Multilingual sentence embeddings (MiniLM-L12-v2) + cosine similarity (threshold 0.85). Considers geo proximity (2km), category, time window (30 days). Never auto-discards.", color: "8E44AD" },
  { num: "5", title: "Intelligent Routing", desc: "Configurable routing rules (Category→Dept). AI recommends, engine assigns. Tracks: original prediction, final assignment, confidence, correction reason, admin, timestamp.", color: "E74C3C" },
  { num: "6", title: "Priority Detection", desc: "4 levels: Critical, High, Medium, Low. Factors: severity, safety risk, affected population, duration, duplicate volume. Provides reasoning for each prediction.", color: "27AE60" }
];

let yPos = 1.4;
steps.forEach((step, i) => {
  slide.addShape("ROUNDED_RECTANGLE", {
    x: 0.7, y: yPos, w: 11.9, h: 0.55,
    fill: { color: "F4F6F8" },
    line: { color: step.color, width: 2 },
    rectRadius: 0.08
  });
  slide.addText(`STEP ${step.num}`, { x: 0.9, y: yPos + 0.05, w: 0.8, h: 0.45, fontSize: 14, bold: true, color: step.color, align: "center", fontFace: "Calibri" });
  slide.addText(step.title, { x: 1.8, y: yPos + 0.05, w: 3, h: 0.45, fontSize: 15, bold: true, color: "1E3A5F", fontFace: "Calibri" });
  slide.addText(step.desc, { x: 4.9, y: yPos + 0.05, w: 7.5, h: 0.45, fontSize: 13, color: "5D6D7E", fontFace: "Calibri" });
  yPos += 0.6;
});

slide.addNotes("Step 1: Language detection for 10 languages. Step 2: Translation to English with caching. Step 3: Classification into 8 categories with confidence. Step 4: Duplicate detection using embeddings + geo + time. Step 5: Routing with correction tracking. Step 6: 4-level priority with reasoning.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Workflow" });
slide.addText("Complaint Status Lifecycle", { placeholder: "title" });
slide.addText([
  { text: "SUBMITTED → AI_PROCESSING → CLASSIFIED → ASSIGNED → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CITIZEN_FEEDBACK", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "2E86C1" } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Additional States:", options: { bullet: true, breakLine: true, fontSize: 15, bold: true } },
  { text: "REJECTED (with reason) → REASSIGNED (with justification) → REOPENED (with reason)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Complete timestamped history maintained for every complaint", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "SLA deadlines calculated from category configuration", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Notifications sent at each state transition", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
], { placeholder: "body" });
slide.addNotes("Main flow: Submitted → AI Processing → Classified → Assigned → Acknowledged → In Progress → Resolved → Citizen Feedback. Additional states: Rejected, Reassigned, Reopened. Full timestamped history, SLA tracking, and notifications at each transition.");

pres.addSection({ title: "Tech Stack" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Tech Stack" });
slide.addText("Technology Stack", { placeholder: "title" });
slide.addText("Modern, production-ready technologies across the stack", { placeholder: "body" });
slide.addNotes("We use a modern, production-ready tech stack: React/TypeScript/Vite on frontend, FastAPI/Python on backend, PostgreSQL with pgvector for data, and a comprehensive ML stack with Sentence Transformers, langdetect, and Google Translate.");

slide = pres.addSlide({ masterName: "TWO_COLUMN", sectionTitle: "Tech Stack" });
slide.addText("Frontend & Backend", { placeholder: "title" });
slide.addText([
  { text: "FRONTEND", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "2E86C1" } },
  { text: "React 18 + TypeScript + Vite", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Tailwind CSS + Shadcn UI (25+ components)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "React Router v6 + Axios + React Hook Form + Zod", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Recharts (analytics) + Leaflet (maps)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Sonner (toasts) + Lucide Icons", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "BACKEND", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "17A589" } },
  { text: "FastAPI + Python 3.11 + Uvicorn", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "SQLAlchemy 2.0 (async) + Pydantic v2", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "PostgreSQL + pgvector + AsyncPG", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "JWT (python-jose) + Passlib (bcrypt)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Alembic (migrations) + Pytest", options: { bullet: true, breakLine: true, fontSize: 14 } },
], { placeholder: "left" });
slide.addText([
  { text: "AI / ML", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "F39C12" } },
  { text: "Sentence Transformers (MiniLM-L12-v2)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "langdetect (10+ languages)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Google Translate (googletrans)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "scikit-learn (cosine similarity)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Configurable LLM (OpenAI/Anthropic)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "INFRASTRUCTURE & TOOLS", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "8E44AD" } },
  { text: "PostgreSQL 15+ with pgvector", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Supabase (auth/storage optional)", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Git + GitHub + Environment configs", options: { bullet: true, breakLine: true, fontSize: 14 } },
  { text: "Docker-ready + CI/CD ready", options: { bullet: true, breakLine: true, fontSize: 14 } },
], { placeholder: "right" });
slide.addNotes("Frontend: React 18/TypeScript/Vite/Tailwind/Shadcn/Recharts/Leaflet. Backend: FastAPI/Python/SQLAlchemy/Pydantic/PostgreSQL/pgvector/JWT/Alembic. AI/ML: Sentence Transformers/langdetect/Google Translate/scikit-learn/LLM configurable. Infrastructure: PostgreSQL/Supabase/Git/Docker-ready.");

pres.addSection({ title: "Features" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Features" });
slide.addText("Key Features", { placeholder: "title" });
slide.addText("Comprehensive functionality across all user roles", { placeholder: "body" });
slide.addNotes("Key features span all four portals: Citizen portal for submission and tracking, Officer portal for resolution, Department Admin for assignment and monitoring, Super Admin for global analytics and configuration. Plus AI features and system capabilities.");

slide = pres.addSlide({ masterName: "CARDS_LAYOUT", sectionTitle: "Features" });
slide.addText("Citizen & Officer Features", { placeholder: "title" });

addStatCard(slide, 0.7, 1.5, "📝", "Complaint Submission", "2E86C1");
slide.addText([
  { text: "Multilingual (10+ languages)", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Location picker (map/GPS)", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Image upload support", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "AI classification preview", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 0.7, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 3.5, 1.5, "🔍", "Tracking & History", "17A589");
slide.addText([
  { text: "Unique tracking ID (JAN-XXX)", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Real-time status timeline", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Complaint history view", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Notifications (in-app/email)", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 3.5, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 6.3, 1.5, "🛡️", "Officer Workspace", "F39C12");
slide.addText([
  { text: "Assigned complaints dashboard", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "AI summary & classification", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Status updates + notes", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Evidence upload (photos/docs)", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 6.3, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 9.1, 1.5, "⚙️", "Reassignment & SLA", "8E44AD");
slide.addText([
  { text: "Request reassignment w/ reason", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "SLA deadline visibility", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Overdue alerts", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Progress tracking", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 9.1, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });
slide.addNotes("Citizen features: Multilingual submission, location picker, image upload, AI preview, tracking ID, timeline, history, notifications. Officer features: Assigned dashboard, AI summary, status updates, notes, evidence upload, reassignment requests, SLA tracking, overdue alerts.");

slide = pres.addSlide({ masterName: "CARDS_LAYOUT", sectionTitle: "Features" });
slide.addText("Department Admin & Super Admin Features", { placeholder: "title" });

addStatCard(slide, 0.7, 1.5, "🏢", "Dept Admin Portal", "2E86C1");
slide.addText([
  { text: "Dept complaint overview", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Assign to officers (drag-drop)", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Workload monitoring", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Correct routing errors", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 0.7, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 3.5, 1.5, "📊", "Performance Analytics", "17A589");
slide.addText([
  { text: "Officer performance metrics", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Resolution time tracking", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "SLA compliance rates", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Dept-level charts", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 3.5, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 6.3, 1.5, "🌐", "Super Admin Global View", "F39C12");
slide.addText([
  { text: "Global dashboard (all depts)", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "User & role management", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Department CRUD", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Category & routing config", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 6.3, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });

addStatCard(slide, 9.1, 1.5, "🤖", "AI Insights & Audit", "8E44AD");
slide.addText([
  { text: "AI-generated insights panel", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Routing accuracy tracking", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Duplicate cluster analysis", options: { bullet: true, breakLine: true, fontSize: 11 } },
  { text: "Full audit logs", options: { bullet: true, breakLine: true, fontSize: 11 } },
], { x: 9.1, y: 3.0, w: 2.5, h: 2.0, fontSize: 11, color: "5D6D7E" });
slide.addNotes("Dept Admin: Complaint overview, drag-drop assignment, workload monitoring, routing correction. Performance: Officer metrics, resolution times, SLA compliance. Super Admin: Global dashboard, user/role management, department CRUD, category/routing config. AI: Insights panel, routing accuracy, duplicate analysis, audit logs.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Features" });
slide.addText("AI & Intelligence Features", { placeholder: "title" });
slide.addText([
  { text: "Multilingual Support", options: { bullet: true, breakLine: true, fontSize: 15, bold: true, color: "2E86C1" } },
  { text: "10+ Indian languages (English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Language detection confidence scoring", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Semantic Duplicate Detection", options: { bullet: true, breakLine: true, fontSize: 15, bold: true, color: "17A589" } },
  { text: "Multilingual embeddings (384-dim) + cosine similarity", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Geo proximity (2km radius) + category + time window (30 days)", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Officer confirms/rejects duplicates — never auto-discards", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Complaint clustering for trend analysis", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Configurable Routing Engine", options: { bullet: true, breakLine: true, fontSize: 15, bold: true, color: "F39C12" } },
  { text: "Admin-defined Category→Department rules with priority", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "AI recommendation + rule-based assignment", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Correction tracking with reason & admin attribution", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Priority Detection (4 Levels)", options: { bullet: true, breakLine: true, fontSize: 15, bold: true, color: "8E44AD" } },
  { text: "Critical / High / Medium / Low with reasoning", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
  { text: "Factors: severity, safety, population, duration, duplicate volume", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E", indentLevel: 1 } },
], { placeholder: "body" });
slide.addNotes("AI Features: 10+ languages with detection confidence. Duplicate detection: 384-dim embeddings, cosine similarity 0.85 threshold, geo 2km, category, 30-day window. Officers confirm/reject - never auto-discard. Routing: admin-configurable rules, AI recommendation, correction tracking with attribution. Priority: 4 levels with reasoning based on severity, safety, population, duration, duplicates.");

pres.addSection({ title: "Conclusion" });

slide = pres.addSlide({ masterName: "SECTION_DIVIDER", sectionTitle: "Conclusion" });
slide.addText("Conclusion", { placeholder: "title" });
slide.addText("JanMitra AI: Transforming citizen grievance management with AI", { placeholder: "body" });
slide.addNotes("JanMitra AI delivers a complete, working platform that solves real problems in grievance management. Built in 24 hours with production-ready code, it demonstrates the power of AI in government technology.");

slide = pres.addSlide({ masterName: "TWO_COLUMN", sectionTitle: "Conclusion" });
slide.addText("What We Built", { placeholder: "title" });
slide.addText([
  { text: "✅ Complete Full-Stack Web Application", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ 4 Role-Based Portals (Citizen, Officer, Dept Admin, Super Admin)", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ 6-Step AI Pipeline (Lang Detect → Translate → Classify → Duplicate → Route → Priority)", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Semantic Duplicate Detection with pgvector", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Configurable Routing Engine with Correction Tracking", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Real-Time Analytics Dashboards with Recharts", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ 10+ Indian Language Support", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Map-Based Location Selection (Leaflet + OSM)", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Complete Audit Trail & Accountability", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "✅ Production-Ready Code (TypeScript, FastAPI, PostgreSQL)", options: { bullet: true, breakLine: true, fontSize: 15 } },
], { placeholder: "left" });
slide.addText([
  { text: "Impact & Value", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "2E86C1" } },
  { text: "Citizens: Transparency, multilingual access, real-time tracking", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Officers: AI summaries, reduced manual work, evidence upload", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Dept Admins: Workload visibility, routing correction, performance data", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Super Admins: Global insights, data-driven decisions, AI recommendations", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "", options: { bullet: true, breakLine: true, fontSize: 8 } },
  { text: "Technical Excellence", options: { bullet: true, breakLine: true, fontSize: 16, bold: true, color: "17A589" } },
  { text: "Clean architecture, modular ML, type safety, RBAC, pgvector", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Fallback to local models if LLM unavailable", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
  { text: "Docker-ready, CI/CD ready, comprehensive seed data", options: { bullet: true, breakLine: true, fontSize: 14, color: "5D6D7E" } },
], { placeholder: "right" });
slide.addNotes("We built a complete platform in 24 hours: 4 portals, 6-step AI pipeline, duplicate detection with pgvector, configurable routing with corrections, real-time analytics, 10+ languages, maps, audit trail. Impact: citizens get transparency, officers get AI assistance, admins get analytics. Technical: clean architecture, modular ML, type safety, RBAC, fallback models, Docker-ready.");

slide = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Conclusion" });
slide.addText("Demo Scenario (Hackathon)", { placeholder: "title" });
slide.addText([
  { text: "1. Citizen logs in → Submits Telugu complaint about damaged road", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "2. AI detects Telugu → Translates to English", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "3. Classification: Roads & Infrastructure, High Priority, Roads Dept", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "4. Duplicate detection finds 3 similar complaints in same ward", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "5. Routing engine assigns to Roads Department officer", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "6. Officer logs in → Views AI summary → Updates status → Uploads photo", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "7. Citizen tracks status via unique ID → Sees real-time updates", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "8. Super Admin views analytics → Sees dept performance & AI insights", options: { bullet: true, breakLine: true, fontSize: 15 } },
  { text: "9. Admin corrects routing error → System records correction for learning", options: { bullet: true, breakLine: true, fontSize: 15 } },
], { placeholder: "body" });
slide.addNotes("9-step demo: 1) Citizen submits Telugu road complaint. 2) AI detects Telugu, translates. 3) Classifies as Roads/High Priority. 4) Finds 3 duplicates in same ward. 5) Routes to Roads Dept. 6) Officer resolves with evidence. 7) Citizen tracks via ID. 8) Super Admin sees analytics. 9) Admin corrects routing, system learns.");

slide = pres.addSlide({ masterName: "TITLE_SLIDE", sectionTitle: "Conclusion" });
slide.addText("Thank You", { placeholder: "title" });
slide.addText("JanMitra AI — Empowering Citizens, Enabling Governance", { placeholder: "subtitle" });
slide.addText("Built with ❤️ for Hackathon 2024", { placeholder: "footer" });
slide.addNotes("Thank you for your attention. JanMitra AI empowers citizens with transparent grievance tracking and enables governance with AI-powered insights. Built with passion for Hackathon 2024.");

async function main() {
  await pres.writeFile({ fileName: "JanMitra_AI_Presentation.pptx" });
  console.log("Presentation created: JanMitra_AI_Presentation.pptx");
}

main().catch(console.error);