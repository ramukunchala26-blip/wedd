-- ============================================================
-- Wedding Database Schema — Ananya & Rohan (Udaipur 2027)
-- Engine: SQLite 3 (compatible with standard SQL tools)
-- ============================================================

PRAGMA foreign_keys = ON;

-- 1. Wedding Events Catalog
CREATE TABLE IF NOT EXISTS events (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    short_label TEXT NOT NULL,
    event_date  TEXT NOT NULL,
    start_utc   TEXT NOT NULL,
    end_utc     TEXT NOT NULL,
    location    TEXT NOT NULL
);

-- 2. Guests / RSVPs (Who is joining or declining)
CREATE TABLE IF NOT EXISTS guests (
    code             TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    email            TEXT NOT NULL,
    attendance       TEXT NOT NULL CHECK (attendance IN ('yes', 'no')),
    guest_count      INTEGER NOT NULL DEFAULT 1 CHECK (guest_count >= 0),
    meal_preference  TEXT NOT NULL DEFAULT 'Vegetarian',
    allergies_notes  TEXT NOT NULL DEFAULT '',
    song_request     TEXT NOT NULL DEFAULT '',
    source           TEXT NOT NULL DEFAULT 'Invitation Page',
    is_seed          INTEGER NOT NULL DEFAULT 0 CHECK (is_seed IN (0, 1)),
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_guests_email ON guests(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_guests_attendance ON guests(attendance);

-- 3. Guest <-> Event Attendance (Many-to-Many)
CREATE TABLE IF NOT EXISTS guest_events (
    guest_code TEXT NOT NULL,
    event_id   TEXT NOT NULL,
    PRIMARY KEY (guest_code, event_id),
    FOREIGN KEY (guest_code) REFERENCES guests(code) ON DELETE CASCADE,
    FOREIGN KEY (event_id)   REFERENCES events(id)   ON DELETE CASCADE
);

-- 4. Guest Hashtags / Concierge Labels (#VIP, #AirportPickup, etc.)
CREATE TABLE IF NOT EXISTS guest_tags (
    guest_code TEXT NOT NULL,
    tag        TEXT NOT NULL,
    PRIMARY KEY (guest_code, tag),
    FOREIGN KEY (guest_code) REFERENCES guests(code) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_guest_tags_tag ON guest_tags(tag);

-- 5. Visitor Activity & Engagement Log
CREATE TABLE IF NOT EXISTS visitor_logs (
    id          TEXT PRIMARY KEY,
    action      TEXT NOT NULL,
    detail      TEXT NOT NULL,
    guest_name  TEXT NOT NULL DEFAULT 'Guest Visitor',
    visited_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_visitor_logs_time ON visitor_logs(visited_at DESC);

-- 6. Guestbook Wishes & Blessings
CREATE TABLE IF NOT EXISTS guestbook_wishes (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    relationship TEXT NOT NULL DEFAULT 'Honoured Guest',
    message      TEXT NOT NULL,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- 7. Host Admin Accounts (PBKDF2-HMAC-SHA256 hashed passwords)
CREATE TABLE IF NOT EXISTS admin_users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    display_name  TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'host',
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- 8. Admin Login Sessions
CREATE TABLE IF NOT EXISTS admin_sessions (
    token      TEXT PRIMARY KEY,
    admin_id   INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    expires_at TEXT NOT NULL,
    FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin ON admin_sessions(admin_id);

-- ============================================================
-- Helpful Reporting Views
-- ============================================================

-- Confirmed guests who are joining the wedding
CREATE VIEW IF NOT EXISTS v_attending_guests AS
SELECT
    g.code,
    g.name,
    g.email,
    g.guest_count,
    g.meal_preference,
    g.allergies_notes,
    g.song_request,
    g.source,
    COALESCE((SELECT GROUP_CONCAT(ge.event_id, ', ') FROM guest_events ge WHERE ge.guest_code = g.code), '') AS events,
    COALESCE((SELECT GROUP_CONCAT(gt.tag, ' ') FROM guest_tags gt WHERE gt.guest_code = g.code), '') AS hashtags,
    g.updated_at
FROM guests g
WHERE g.attendance = 'yes'
ORDER BY g.updated_at DESC;

-- Headcount per wedding event
CREATE VIEW IF NOT EXISTS v_event_headcounts AS
SELECT
    e.id,
    e.title,
    e.event_date,
    COALESCE(SUM(CASE WHEN g.attendance = 'yes' THEN g.guest_count ELSE 0 END), 0) AS guest_headcount,
    COUNT(DISTINCT CASE WHEN g.attendance = 'yes' THEN g.code END) AS party_count
FROM events e
LEFT JOIN guest_events ge ON ge.event_id = e.id
LEFT JOIN guests g ON g.code = ge.guest_code
GROUP BY e.id, e.title, e.event_date
ORDER BY e.start_utc;

-- Kitchen / catering meal totals
CREATE VIEW IF NOT EXISTS v_meal_totals AS
SELECT
    g.meal_preference,
    SUM(g.guest_count) AS total_guests,
    COUNT(*) AS total_parties
FROM guests g
WHERE g.attendance = 'yes'
GROUP BY g.meal_preference
ORDER BY total_guests DESC;

-- Special needs, allergies, seating & transfer checklist
CREATE VIEW IF NOT EXISTS v_guest_needs AS
SELECT
    g.code,
    g.name,
    g.email,
    g.attendance,
    g.guest_count,
    g.meal_preference,
    g.allergies_notes,
    COALESCE((SELECT GROUP_CONCAT(gt.tag, ' ') FROM guest_tags gt WHERE gt.guest_code = g.code), '') AS hashtags
FROM guests g
WHERE TRIM(g.allergies_notes) <> ''
ORDER BY g.attendance DESC, g.name ASC;
