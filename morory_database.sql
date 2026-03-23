-- ═══════════════════════════════════════════════════
--  Morory مروري — Database Schema
--  PostgreSQL — Smart Accident Management (Egypt)
-- ═══════════════════════════════════════════════════

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────────────
-- 1. USERS
-- ─────────────────────────────────────────────────────
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name       VARCHAR(150)  NOT NULL,
    email           VARCHAR(255)  UNIQUE NOT NULL,
    phone           VARCHAR(20)   UNIQUE NOT NULL,
    password_hash   TEXT          NOT NULL,
    national_id     VARCHAR(14)   UNIQUE,
    avatar_url      TEXT,
    lang            VARCHAR(5)    DEFAULT 'ar',   -- 'ar' or 'en'
    is_verified     BOOLEAN       DEFAULT FALSE,
    is_active       BOOLEAN       DEFAULT TRUE,
    created_at      TIMESTAMPTZ   DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────
-- 2. VEHICLES (سيارات و رخص)
-- ─────────────────────────────────────────────────────
CREATE TABLE vehicles (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plate_number    VARCHAR(20)   NOT NULL,
    plate_type      VARCHAR(30),                  -- e.g. 'private', 'taxi', 'commercial'
    make            VARCHAR(80)   NOT NULL,        -- Toyota, Hyundai...
    model           VARCHAR(80)   NOT NULL,
    year            SMALLINT      NOT NULL,
    color           VARCHAR(40),
    vin             VARCHAR(17)   UNIQUE,
    license_url     TEXT,                          -- رخصة القيادة
    license_expiry  DATE,
    is_primary      BOOLEAN       DEFAULT FALSE,
    created_at      TIMESTAMPTZ   DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   DEFAULT NOW(),
    UNIQUE (user_id, plate_number)
);

-- ─────────────────────────────────────────────────────
-- 3. ACCIDENTS (حوادث و تقارير)
-- ─────────────────────────────────────────────────────
CREATE TYPE accident_status AS ENUM (
    'draft',
    'submitted',
    'under_review',
    'under_investigation',
    'resolved',
    'closed'
);

CREATE TABLE accidents (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID          NOT NULL REFERENCES users(id),
    vehicle_id      UUID          NOT NULL REFERENCES vehicles(id),
    ref_number      VARCHAR(30)   UNIQUE NOT NULL,  -- e.g. RPT-847291
    status          accident_status DEFAULT 'draft',
    latitude        DECIMAL(10,7),
    longitude       DECIMAL(10,7),
    location_desc   TEXT,
    description     TEXT,
    fault_percent   SMALLINT      CHECK (fault_percent BETWEEN 0 AND 100),
    damage_amount   DECIMAL(12,2),
    other_party_plate VARCHAR(20),
    police_report_no  VARCHAR(50),
    accident_at     TIMESTAMPTZ,
    ai_fault_score  SMALLINT,                       -- AI assessment result
    ai_damage_est   DECIMAL(12,2),
    created_at      TIMESTAMPTZ   DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────
-- 4. ACCIDENT PHOTOS (صور و ملفات)
-- ─────────────────────────────────────────────────────
CREATE TYPE photo_type AS ENUM (
    'front_damage',
    'rear_damage',
    'side_damage',
    'overview',
    'license_plate',
    'police_report',
    'other'
);

CREATE TABLE accident_photos (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    accident_id     UUID          NOT NULL REFERENCES accidents(id) ON DELETE CASCADE,
    url             TEXT          NOT NULL,
    storage_key     TEXT,
    type            photo_type    DEFAULT 'other',
    file_size_kb    INT,
    mime_type       VARCHAR(60),
    uploaded_at     TIMESTAMPTZ   DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────
-- 5. INSURANCE CLAIMS (تأمين و مطالبات)
-- ─────────────────────────────────────────────────────
CREATE TYPE claim_status AS ENUM (
    'draft',
    'submitted',
    'under_review',
    'approved',
    'partially_approved',
    'rejected',
    'paid'
);

CREATE TABLE insurance_claims (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    accident_id       UUID          NOT NULL REFERENCES accidents(id),
    user_id           UUID          NOT NULL REFERENCES users(id),
    claim_ref         VARCHAR(40)   UNIQUE NOT NULL,
    insurer_name      VARCHAR(150),
    policy_number     VARCHAR(60),
    status            claim_status  DEFAULT 'draft',
    claimed_amount    DECIMAL(12,2),
    approved_amount   DECIMAL(12,2),
    rejection_reason  TEXT,
    submitted_at      TIMESTAMPTZ,
    resolved_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ   DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────
-- 6. NOTIFICATIONS (إشعارات)
-- ─────────────────────────────────────────────────────
CREATE TYPE notif_type AS ENUM (
    'accident_update',
    'claim_update',
    'reminder',
    'ai_result',
    'system'
);

CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(200)  NOT NULL,
    body            TEXT          NOT NULL,
    type            notif_type    DEFAULT 'system',
    related_id      UUID,                           -- accident_id or claim_id
    is_read         BOOLEAN       DEFAULT FALSE,
    sent_at         TIMESTAMPTZ   DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────
-- INDEXES (لتسريع الاستعلامات)
-- ─────────────────────────────────────────────────────
CREATE INDEX idx_vehicles_user        ON vehicles(user_id);
CREATE INDEX idx_accidents_user       ON accidents(user_id);
CREATE INDEX idx_accidents_vehicle    ON accidents(vehicle_id);
CREATE INDEX idx_accidents_status     ON accidents(status);
CREATE INDEX idx_photos_accident      ON accident_photos(accident_id);
CREATE INDEX idx_claims_accident      ON insurance_claims(accident_id);
CREATE INDEX idx_claims_user          ON insurance_claims(user_id);
CREATE INDEX idx_notifs_user_unread   ON notifications(user_id) WHERE is_read = FALSE;

-- ─────────────────────────────────────────────────────
-- AUTO updated_at TRIGGER
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated    BEFORE UPDATE ON users            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_vehicles_updated BEFORE UPDATE ON vehicles         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_accidents_updated BEFORE UPDATE ON accidents       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_claims_updated   BEFORE UPDATE ON insurance_claims FOR EACH ROW EXECUTE FUNCTION set_updated_at();
