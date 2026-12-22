-- =============================================================================
-- JanMitra AI - Complete PostgreSQL + pgvector Schema (Supabase Compatible)
-- Clearly fictional demonstration platform schema with 12 normalized tables.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. departments
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    head_officer_id UUID,
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(20),
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_departments_code ON departments(code);
CREATE INDEX IF NOT EXISTS ix_departments_is_active ON departments(is_active);

-- 2. users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL UNIQUE,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'officer', 'department_admin', 'super_admin')),
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    phone VARCHAR(20),
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_users_email ON users(email);
CREATE INDEX IF NOT EXISTS ix_users_role ON users(role);
CREATE INDEX IF NOT EXISTS ix_users_department_id ON users(department_id);

ALTER TABLE departments
    ADD CONSTRAINT fk_departments_head_officer
    FOREIGN KEY (head_officer_id) REFERENCES users(id) ON DELETE SET NULL;

-- 3. complaint_categories
CREATE TABLE IF NOT EXISTS complaint_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    keywords TEXT[] NOT NULL DEFAULT '{}',
    sla_hours INTEGER NOT NULL DEFAULT 72 CHECK (sla_hours >= 1),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_complaint_categories_code ON complaint_categories(code);
CREATE INDEX IF NOT EXISTS ix_complaint_categories_department_id ON complaint_categories(department_id);

-- 4. complaint_clusters
CREATE TABLE IF NOT EXISTS complaint_clusters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    representative_complaint_id UUID,
    category_id UUID NOT NULL REFERENCES complaint_categories(id) ON DELETE RESTRICT,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    complaint_count INTEGER NOT NULL DEFAULT 1,
    location_cluster VARCHAR(255),
    summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_complaint_clusters_category_id ON complaint_clusters(category_id);
CREATE INDEX IF NOT EXISTS ix_complaint_clusters_department_id ON complaint_clusters(department_id);

-- 5. complaints (with pgvector 384-d semantic embedding!)
CREATE TABLE IF NOT EXISTS complaints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tracking_id VARCHAR(50) NOT NULL UNIQUE,
    citizen_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES complaint_categories(id) ON DELETE RESTRICT,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    original_description TEXT NOT NULL,
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    translated_description TEXT,
    location_address TEXT,
    latitude DOUBLE PRECISION CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION CHECK (longitude BETWEEN -180 AND 180),
    ward VARCHAR(100),
    zone VARCHAR(100),
    image_urls TEXT[] NOT NULL DEFAULT '{}',
    priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    status VARCHAR(32) NOT NULL DEFAULT 'submitted' CHECK (
        status IN ('submitted', 'ai_processing', 'classified', 'assigned', 'acknowledged',
                   'in_progress', 'resolved', 'citizen_feedback', 'rejected', 'reassigned', 'reopened')
    ),
    ai_classification JSONB,
    embedding VECTOR(384),
    duplicate_of UUID REFERENCES complaints(id) ON DELETE SET NULL,
    duplicate_confirmed BOOLEAN,
    cluster_id UUID REFERENCES complaint_clusters(id) ON DELETE SET NULL,
    similarity_score DOUBLE PRECISION,
    assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reassignment_requested BOOLEAN NOT NULL DEFAULT FALSE,
    reassignment_reason TEXT,
    routing_confidence DOUBLE PRECISION,
    original_predicted_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    routing_corrected_by UUID REFERENCES users(id) ON DELETE SET NULL,
    routing_correction_reason TEXT,
    routing_corrected_at TIMESTAMPTZ,
    rejection_reason TEXT,
    reopen_reason TEXT,
    sla_deadline TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_complaints_tracking_id ON complaints(tracking_id);
CREATE INDEX IF NOT EXISTS ix_complaints_citizen_id ON complaints(citizen_id);
CREATE INDEX IF NOT EXISTS ix_complaints_department_id ON complaints(department_id);
CREATE INDEX IF NOT EXISTS ix_complaints_category_id ON complaints(category_id);
CREATE INDEX IF NOT EXISTS ix_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS ix_complaints_priority ON complaints(priority);
CREATE INDEX IF NOT EXISTS ix_complaints_ward ON complaints(ward);
CREATE INDEX IF NOT EXISTS ix_complaints_created_at ON complaints(created_at DESC);
-- IVFFlat vector index for fast cosine similarity search in production
CREATE INDEX IF NOT EXISTS ix_complaints_embedding_cosine
    ON complaints USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

ALTER TABLE complaint_clusters
    ADD CONSTRAINT fk_clusters_representative_complaint
    FOREIGN KEY (representative_complaint_id) REFERENCES complaints(id) ON DELETE SET NULL;

-- 6. assignments
CREATE TABLE IF NOT EXISTS assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    officer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    notes TEXT,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_assignments_complaint_id ON assignments(complaint_id);
CREATE INDEX IF NOT EXISTS ix_assignments_officer_id ON assignments(officer_id);

-- 7. complaint_history
CREATE TABLE IF NOT EXISTS complaint_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    changed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    field_changed VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    action VARCHAR(100) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_complaint_history_complaint_id ON complaint_history(complaint_id);
CREATE INDEX IF NOT EXISTS ix_complaint_history_created_at ON complaint_history(created_at);

-- 8. resolution_evidence
CREATE TABLE IF NOT EXISTS resolution_evidence (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    file_url VARCHAR(500) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_resolution_evidence_complaint_id ON resolution_evidence(complaint_id);

-- 9. feedback
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
    citizen_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_feedback_complaint_id ON feedback(complaint_id);

-- 10. notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
    related_complaint_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS ix_notifications_is_read ON notifications(is_read);

-- 11. routing_rules
CREATE TABLE IF NOT EXISTS routing_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL REFERENCES complaint_categories(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    priority INTEGER NOT NULL DEFAULT 0,
    conditions JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_routing_rules_category_id ON routing_rules(category_id);

-- 12. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(100) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS ix_audit_logs_resource_type ON audit_logs(resource_type);
CREATE INDEX IF NOT EXISTS ix_audit_logs_created_at ON audit_logs(created_at DESC);
