"""Zero-dependency HTTP + SQLite REST API server with Admin Auth for the Wedding Invitation.

Run:
    python wedding_invitation/server.py
Then open:
    http://127.0.0.1:8080/             (Guest Invitation — public)
    http://127.0.0.1:8080/admin        (Host Admin Portal — login required)
    http://127.0.0.1:8080/api/docs     (Full API endpoint catalog)

Environment variables (optional):
    ADMIN_USERNAME      Default: wedding_host
    ADMIN_PASSWORD      Default: Udaipur@2027
    ADMIN_DISPLAY_NAME  Default: Ananya & Rohan (Host)
    HOST                Default: 127.0.0.1 (0.0.0.0 when PORT is set)
    PORT                Default: 8080
"""

from __future__ import annotations

import csv
import hmac
import io
import json
import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

try:
    from database.init_db import (
        DB_PATH,
        DEFAULT_ADMIN_USERNAME,
        ensure_default_admin,
        hash_password,
        init_database,
    )
except ImportError:
    from backend.database.init_db import (
        DB_PATH,
        DEFAULT_ADMIN_USERNAME,
        ensure_default_admin,
        hash_password,
        init_database,
    )

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
FRONTEND_DIR = ROOT_DIR / "frontend"
ADMIN_DIR = ROOT_DIR / "admin"
ASSETS_DIR = FRONTEND_DIR / "assets"
BASE_DIR = ROOT_DIR
PORT = int(os.environ.get("PORT", "8080"))
HOST = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")
SESSION_HOURS = 24
SESSION_COOKIE = "ar_admin_session"

BLOCKED_PREFIXES = ("/backend/", "/database/", "/__pycache__/", "/.git/")
BLOCKED_FILES = (
    "/server.py",
    "/render.yaml",
    "/Dockerfile",
    "/Procfile",
    "/requirements.txt",
    "/DEPLOY.md",
    "/.gitignore",
    "/package.json",
    "/package-lock.json",
)

REGISTRY_CATALOG = {
    "amalfi": {
        "eyebrow": "Honeymoon Fund",
        "title": "Honeymoon in Amalfi",
        "desc": "We are dreaming of a quiet autumn week along the cliffs of Ravello and Positano—sharing handmade pasta, lemon groves, and sunset swims.",
        "fields": [
            {"label": "UPI ID (India)", "value": "ananyaandrohan.amalfi@upi"},
            {"label": "Account Name", "value": "Ananya Mehta & Rohan Kapoor"},
            {"label": "Bank Reference (Placeholder)", "value": "HDFC 5010 0482 2027 · IFSC HDFC0000240"},
            {"label": "Suggested Note", "value": "Amalfi Sunset Toast"},
        ],
    },
    "home": {
        "eyebrow": "Home Registry",
        "title": "Building Our Home",
        "desc": "Your thoughtful contribution will go toward handloomed linens, artisan ceramics, and warm gathering pieces for our sunlit Mumbai flat.",
        "fields": [
            {"label": "UPI ID (India)", "value": "ananyaandrohan.home@upi"},
            {"label": "Account Name", "value": "Rohan Kapoor & Ananya Mehta"},
            {"label": "Bank Reference (Placeholder)", "value": "ICICI 0004 0192 2027 · IFSC ICIC0000004"},
            {"label": "Suggested Note", "value": "For the New Home"},
        ],
    },
    "charity": {
        "eyebrow": "Philanthropic Tribute",
        "title": "Girls' Education Charity",
        "desc": "In lieu of a traditional gift, we warmly welcome donations in our name to the Mewar Girls Scholarship Collective supporting secondary education across Udaipur.",
        "fields": [
            {"label": "Charity Beneficiary", "value": "Mewar Girls Scholarship Collective (Placeholder)"},
            {"label": "UPI ID", "value": "mewarscholars.gift@upi"},
            {"label": "Reference Memo", "value": "AR-2027 Wedding Tribute"},
            {"label": "Concierge Contact", "value": "concierge@ananyaandrohan.wedding"},
        ],
    },
}

API_DOCS = {
    "service": "Ananya & Rohan Wedding API",
    "version": "1.2.0",
    "engine": "sqlite3",
    "auth": "Bearer token (Authorization: Bearer <token>) or HttpOnly cookie (ar_admin_session)",
    "pages": {
        "/": "Guest wedding invitation (index.html)",
        "/index.html": "Guest wedding invitation",
        "/admin": "Host admin portal (admin.html — login required)",
        "/admin.html": "Host admin portal",
    },
    "publicEndpoints": {
        "GET /api/health": "Service and SQLite database health check",
        "GET /api/docs": "Complete API endpoint catalog",
        "GET /api/events": "All wedding weekend events from SQLite",
        "GET /api/registry": "Gift registry / wishing well catalog",
        "GET /api/gallery": "List all local gallery assets in assets/",
        "GET /api/ics/<event_id|all>": "Download RFC 5545 .ics calendar file",
        "POST /api/guests": "Public guest RSVP submission (upsert)",
        "POST /api/visits": "Public visitor activity log",
        "GET /api/wishes": "List public guestbook wishes",
        "POST /api/wishes": "Post a guestbook wish",
        "POST /api/auth/login": "Sign in as host admin (returns session token + cookie)",
        "POST /api/auth/logout": "Revoke active admin session",
        "GET /api/auth/me": "Check current authenticated admin session",
    },
    "adminProtectedEndpoints": {
        "POST /api/auth/change-password": "Update active admin password in SQLite",
        "GET /api/summary": "Live KPIs, event headcounts, meal totals, and guest needs",
        "GET /api/guests": "List/filter all RSVP records (?attendance=yes|no, ?tag=#VIP, ?q=search)",
        "GET /api/guests/<code>": "Fetch a single guest RSVP by confirmation code",
        "PUT /api/guests/<code>": "Replace/update a guest RSVP by code",
        "PATCH /api/guests/<code>": "Partially update a guest RSVP",
        "DELETE /api/guests/<code>": "Delete a guest RSVP by code",
        "POST /api/guests/<code>/tags": "Set or append #hashtags for a guest",
        "GET /api/guests/export.csv": "Download full guest list CSV from SQLite",
        "GET /api/tags": "List all #hashtags with guest counts",
        "GET /api/visits": "List recent visitor activity logs (?limit=150)",
        "DELETE /api/visits": "Clear visitor activity logs",
        "DELETE /api/wishes/<id>": "Delete a guestbook wish",
        "POST /api/reset": "Reset and re-seed wedding.db (preserves admin tables)",
    },
}


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now_utc().strftime("%Y-%m-%dT%H:%M:%SZ")


def connect_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def verify_password(password: str, salt_hex: str, expected_hash_hex: str) -> bool:
    _, computed = hash_password(password, salt_hex=salt_hex)
    return hmac.compare_digest(computed, expected_hash_hex)


def create_session(conn: sqlite3.Connection, admin_id: int) -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    expires_at = (now_utc() + timedelta(hours=SESSION_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn.execute(
        "INSERT INTO admin_sessions (token, admin_id, expires_at) VALUES (?, ?, ?)",
        (token, admin_id, expires_at),
    )
    conn.execute("DELETE FROM admin_sessions WHERE expires_at <= ?", (now_iso(),))
    return token, expires_at


def normalize_tags(raw_tags) -> list[str]:
    items = raw_tags.split(",") if isinstance(raw_tags, str) else (raw_tags or [])
    result: list[str] = []
    seen: set[str] = set()
    for t in items:
        clean = str(t).strip().lstrip("#")
        if clean:
            formatted = f"#{clean}"
            if formatted not in seen:
                seen.add(formatted)
                result.append(formatted)
    return result


def escape_ics(value: str) -> str:
    return (
        str(value)
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def build_ics(events: list[sqlite3.Row]) -> str:
    stamp = now_utc().strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Ananya & Rohan Wedding//Udaipur 2027//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
    ]
    for ev in events:
        lines.extend([
            "BEGIN:VEVENT",
            f"UID:{ev['id']}-ananya-rohan-2027@ananyaandrohan.wedding",
            f"DTSTAMP:{stamp}",
            f"DTSTART:{ev['start_utc']}",
            f"DTEND:{ev['end_utc']}",
            f"SUMMARY:{escape_ics(ev['title'])}",
            f"LOCATION:{escape_ics(ev['location'])}",
            f"DESCRIPTION:{escape_ics('Ananya & Rohan Wedding Weekend — ' + ev['title'])}",
            "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def serialize_guest(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    code = row["code"]
    events = [
        r["event_id"]
        for r in conn.execute("SELECT event_id FROM guest_events WHERE guest_code = ? ORDER BY event_id", (code,))
    ]
    tags = [
        r["tag"]
        for r in conn.execute("SELECT tag FROM guest_tags WHERE guest_code = ? ORDER BY tag", (code,))
    ]
    return {
        "code": code,
        "name": row["name"],
        "email": row["email"],
        "attendance": row["attendance"],
        "guests": row["guest_count"],
        "meal": row["meal_preference"],
        "events": events,
        "allergies": row["allergies_notes"],
        "song": row["song_request"],
        "tags": tags,
        "source": row["source"],
        "isSeed": bool(row["is_seed"]),
        "updatedAt": row["updated_at"],
    }


def fetch_guest_by_code(conn: sqlite3.Connection, code: str) -> dict | None:
    row = conn.execute("SELECT * FROM guests WHERE code = ?", (code,)).fetchone()
    return serialize_guest(conn, row) if row else None


def upsert_guest(data: dict, code_override: str | None = None) -> dict:
    code = str(code_override or data.get("code") or "").strip()
    if not code:
        raise ValueError("Missing confirmation code")
    name = str(data.get("name") or "").strip()
    email = str(data.get("email") or "").strip()
    if not name or not email:
        raise ValueError("Name and email are required")

    attendance = "yes" if data.get("attendance") == "yes" else "no"
    try:
        guest_count = max(0, int(data.get("guests") or 0)) if attendance == "yes" else 0
    except (TypeError, ValueError):
        guest_count = 1 if attendance == "yes" else 0

    meal = str(data.get("meal") or "Vegetarian").strip() or "Vegetarian"
    allergies = str(data.get("allergies") or "").strip()
    song = str(data.get("song") or "").strip()
    source = str(data.get("source") or "Invitation Page").strip() or "Invitation Page"
    is_seed = 1 if data.get("isSeed") else 0
    updated_at = now_iso()

    events = [str(e).strip() for e in (data.get("events") or []) if str(e).strip()]
    tags = normalize_tags(data.get("tags") or [])

    conn = connect_db()
    try:
        conn.execute(
            """
            INSERT INTO guests (
                code, name, email, attendance, guest_count, meal_preference,
                allergies_notes, song_request, source, is_seed, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(code) DO UPDATE SET
                name = excluded.name,
                email = excluded.email,
                attendance = excluded.attendance,
                guest_count = excluded.guest_count,
                meal_preference = excluded.meal_preference,
                allergies_notes = excluded.allergies_notes,
                song_request = excluded.song_request,
                source = excluded.source,
                is_seed = excluded.is_seed,
                updated_at = excluded.updated_at
            """,
            (code, name, email, attendance, guest_count, meal, allergies, song, source, is_seed, updated_at, updated_at),
        )
        conn.execute("DELETE FROM guest_events WHERE guest_code = ?", (code,))
        for ev in events:
            conn.execute("INSERT OR IGNORE INTO guest_events (guest_code, event_id) VALUES (?, ?)", (code, ev))

        conn.execute("DELETE FROM guest_tags WHERE guest_code = ?", (code,))
        for tg in tags:
            conn.execute("INSERT OR IGNORE INTO guest_tags (guest_code, tag) VALUES (?, ?)", (code, tg))

        conn.commit()
        row = conn.execute("SELECT * FROM guests WHERE code = ?", (code,)).fetchone()
        return serialize_guest(conn, row)
    finally:
        conn.close()


class WeddingHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:
        print(f"[{self.log_date_time_string()}] {format % args}")

    def add_cors_headers(self) -> None:
        origin = self.headers.get("Origin")
        self.send_header("Access-Control-Allow-Origin", origin if origin else "*")
        if origin:
            self.send_header("Access-Control-Allow-Credentials", "true")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization")

    def send_bytes(
        self,
        body: bytes,
        content_type: str,
        status: int = 200,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.add_cors_headers()
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, payload, status: int = 200, extra_headers: dict[str, str] | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_bytes(body, "application/json; charset=utf-8", status, extra_headers)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def extract_token(self) -> str | None:
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            token = auth[7:].strip()
            if token:
                return token
        cookie_header = self.headers.get("Cookie") or ""
        if cookie_header:
            cookie = SimpleCookie()
            try:
                cookie.load(cookie_header)
                if SESSION_COOKIE in cookie:
                    return cookie[SESSION_COOKIE].value
            except Exception:
                return None
        return None

    def get_current_admin(self) -> dict | None:
        token = self.extract_token()
        if not token:
            return None
        conn = connect_db()
        try:
            row = conn.execute(
                """
                SELECT u.id, u.username, u.display_name, u.role, s.token, s.expires_at
                FROM admin_sessions s
                JOIN admin_users u ON u.id = s.admin_id
                WHERE s.token = ? AND s.expires_at > ?
                """,
                (token, now_iso()),
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    def require_admin(self) -> dict | None:
        admin = self.get_current_admin()
        if not admin:
            self.send_json({"error": "Admin authentication required"}, 401)
            return None
        return admin

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.add_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)

        if path in ("/", "", "/index.html"):
            self.path = "/frontend/index.html"
            super().do_GET()
            return
        if path in ("/admin", "/admin/", "/admin.html"):
            self.path = "/admin/index.html"
            super().do_GET()
            return
        if path.startswith("/assets/"):
            self.path = "/frontend" + path
            super().do_GET()
            return
        if path.startswith("/js/"):
            self.path = "/frontend" + path
            super().do_GET()
            return

        # ---- Public endpoints ----
        if path == "/api/health":
            self.send_json({"ok": True, "engine": "sqlite3", "db": DB_PATH.name, "authEnabled": True, "time": now_iso()})
            return

        if path == "/api/docs":
            self.send_json(API_DOCS)
            return

        if path == "/api/auth/me":
            admin = self.get_current_admin()
            if not admin:
                self.send_json({"authenticated": False}, 401)
                return
            self.send_json({
                "authenticated": True,
                "user": {
                    "id": admin["id"],
                    "username": admin["username"],
                    "displayName": admin["display_name"],
                    "role": admin["role"],
                },
                "expiresAt": admin["expires_at"],
            })
            return

        if path == "/api/events":
            conn = connect_db()
            try:
                rows = conn.execute("SELECT * FROM events ORDER BY start_utc").fetchall()
                self.send_json([dict(r) for r in rows])
            finally:
                conn.close()
            return

        if path == "/api/registry":
            self.send_json(REGISTRY_CATALOG)
            return

        if path == "/api/gallery":
            allowed = {".png", ".jpg", ".jpeg", ".webp"}
            files = []
            if ASSETS_DIR.exists():
                for p in sorted(ASSETS_DIR.iterdir()):
                    if p.is_file() and p.suffix.lower() in allowed:
                        files.append({
                            "filename": p.name,
                            "url": f"/assets/{p.name}",
                            "sizeBytes": p.stat().st_size,
                        })
            self.send_json(files)
            return

        if path == "/api/wishes":
            conn = connect_db()
            try:
                rows = conn.execute("SELECT * FROM guestbook_wishes ORDER BY created_at DESC").fetchall()
                self.send_json([
                    {
                        "id": r["id"],
                        "name": r["name"],
                        "rel": r["relationship"],
                        "msg": r["message"],
                        "createdAt": r["created_at"],
                    }
                    for r in rows
                ])
            finally:
                conn.close()
            return

        if path.startswith("/api/ics/"):
            target = unquote(path[len("/api/ics/"):]).strip()
            conn = connect_db()
            try:
                if target in ("all", "weekend"):
                    rows = conn.execute("SELECT * FROM events ORDER BY start_utc").fetchall()
                    filename = "ananya-rohan-wedding-weekend.ics"
                else:
                    rows = conn.execute("SELECT * FROM events WHERE id = ?", (target,)).fetchall()
                    filename = f"ananya-rohan-{target}.ics"
                if not rows:
                    self.send_json({"error": "Event not found"}, 404)
                    return
                self.send_bytes(
                    build_ics(rows).encode("utf-8"),
                    "text/calendar; charset=utf-8",
                    200,
                    {"Content-Disposition": f'attachment; filename="{filename}"'},
                )
            finally:
                conn.close()
            return

        # ---- Admin-protected GET endpoints ----
        if path == "/api/tags":
            if not self.require_admin():
                return
            conn = connect_db()
            try:
                rows = conn.execute(
                    "SELECT tag, COUNT(*) AS count FROM guest_tags GROUP BY tag ORDER BY count DESC, tag ASC"
                ).fetchall()
                self.send_json([dict(r) for r in rows])
            finally:
                conn.close()
            return

        if path == "/api/guests/export.csv":
            if not self.require_admin():
                return
            conn = connect_db()
            try:
                rows = conn.execute("SELECT * FROM guests ORDER BY updated_at DESC").fetchall()
                guests = [serialize_guest(conn, r) for r in rows]
                buf = io.StringIO()
                writer = csv.writer(buf)
                writer.writerow(["Code", "Name", "Email", "Status", "Guests", "Meal", "Events", "Needs / Allergies", "Song Request", "Hashtags", "Source", "Updated"])
                for g in guests:
                    writer.writerow([
                        g["code"],
                        g["name"],
                        g["email"],
                        "Confirmed" if g["attendance"] == "yes" else "Declined",
                        g["guests"],
                        g["meal"],
                        " | ".join(g["events"]),
                        g["allergies"],
                        g["song"],
                        " ".join(g["tags"]),
                        g["source"],
                        g["updatedAt"],
                    ])
                self.send_bytes(
                    buf.getvalue().encode("utf-8"),
                    "text/csv; charset=utf-8",
                    200,
                    {"Content-Disposition": 'attachment; filename="ananya-rohan-guests-export.csv"'},
                )
            finally:
                conn.close()
            return

        if path == "/api/guests":
            if not self.require_admin():
                return
            attendance_filter = (query.get("attendance") or [None])[0]
            tag_filter = (query.get("tag") or [None])[0]
            search = ((query.get("q") or [""])[0]).strip().lower()

            conn = connect_db()
            try:
                rows = conn.execute("SELECT * FROM guests ORDER BY updated_at DESC").fetchall()
                guests = [serialize_guest(conn, r) for r in rows]
                if attendance_filter in ("yes", "no"):
                    guests = [g for g in guests if g["attendance"] == attendance_filter]
                if tag_filter:
                    norm = "#" + tag_filter.lstrip("#")
                    guests = [g for g in guests if norm in g["tags"]]
                if search:
                    guests = [
                        g for g in guests
                        if search in " ".join([
                            g["code"], g["name"], g["email"], g["meal"], g["allergies"], g["song"], *g["tags"]
                        ]).lower()
                    ]
                self.send_json(guests)
            finally:
                conn.close()
            return

        if path.startswith("/api/guests/"):
            if not self.require_admin():
                return
            code = unquote(path[len("/api/guests/"):])
            conn = connect_db()
            try:
                guest = fetch_guest_by_code(conn, code)
                if not guest:
                    self.send_json({"error": "Guest not found"}, 404)
                else:
                    self.send_json(guest)
            finally:
                conn.close()
            return

        if path == "/api/visits":
            if not self.require_admin():
                return
            try:
                limit = max(1, min(500, int((query.get("limit") or ["150"])[0])))
            except ValueError:
                limit = 150
            conn = connect_db()
            try:
                rows = conn.execute(
                    "SELECT * FROM visitor_logs ORDER BY visited_at DESC LIMIT ?", (limit,)
                ).fetchall()
                self.send_json([
                    {
                        "id": r["id"],
                        "action": r["action"],
                        "detail": r["detail"],
                        "guestName": r["guest_name"],
                        "timestamp": r["visited_at"],
                    }
                    for r in rows
                ])
            finally:
                conn.close()
            return

        if path == "/api/summary":
            if not self.require_admin():
                return
            conn = connect_db()
            try:
                ev_rows = conn.execute("SELECT * FROM v_event_headcounts").fetchall()
                meal_rows = conn.execute("SELECT * FROM v_meal_totals").fetchall()
                needs_rows = conn.execute("SELECT * FROM v_guest_needs").fetchall()
                counts = conn.execute(
                    """
                    SELECT
                        COUNT(*) AS total_rsvps,
                        SUM(CASE WHEN attendance = 'yes' THEN 1 ELSE 0 END) AS confirmed_parties,
                        SUM(CASE WHEN attendance = 'no' THEN 1 ELSE 0 END) AS declined_parties,
                        COALESCE(SUM(CASE WHEN attendance = 'yes' THEN guest_count ELSE 0 END), 0) AS headcount
                    FROM guests
                    """
                ).fetchone()
                visits_count = conn.execute("SELECT COUNT(*) AS c FROM visitor_logs").fetchone()["c"]
                wishes_count = conn.execute("SELECT COUNT(*) AS c FROM guestbook_wishes").fetchone()["c"]
                self.send_json({
                    "kpis": {
                        "totalRsvps": counts["total_rsvps"],
                        "confirmedParties": counts["confirmed_parties"] or 0,
                        "declinedParties": counts["declined_parties"] or 0,
                        "headcount": counts["headcount"] or 0,
                        "visits": visits_count,
                        "wishes": wishes_count,
                    },
                    "events": [dict(r) for r in ev_rows],
                    "meals": [dict(r) for r in meal_rows],
                    "needs": [dict(r) for r in needs_rows],
                })
            finally:
                conn.close()
            return

        if path.startswith("/api/"):
            self.send_json({"error": "API endpoint not found"}, 404)
            return

        if path.startswith(BLOCKED_PREFIXES) or path in BLOCKED_FILES:
            self.send_json({"error": "Forbidden"}, 403)
            return

        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        try:
            data = self.read_json()
        except Exception:
            self.send_json({"error": "Invalid JSON body"}, 400)
            return

        # ---- Auth endpoints ----
        if path == "/api/auth/login":
            username = str(data.get("username") or "").strip()
            password = str(data.get("password") or "")
            if not username or not password:
                self.send_json({"error": "Username and password are required"}, 400)
                return

            conn = connect_db()
            try:
                user = conn.execute(
                    "SELECT * FROM admin_users WHERE username = ?", (username,)
                ).fetchone()
                if not user or not verify_password(password, user["password_salt"], user["password_hash"]):
                    self.send_json({"error": "Invalid username or password"}, 401)
                    return

                token, expires_at = create_session(conn, user["id"])
                conn.commit()
                cookie_val = f"{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_HOURS * 3600}"
                self.send_json(
                    {
                        "token": token,
                        "expiresAt": expires_at,
                        "user": {
                            "id": user["id"],
                            "username": user["username"],
                            "displayName": user["display_name"],
                            "role": user["role"],
                        },
                    },
                    200,
                    {"Set-Cookie": cookie_val},
                )
            finally:
                conn.close()
            return

        if path == "/api/auth/logout":
            token = self.extract_token()
            if token:
                conn = connect_db()
                try:
                    conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
                    conn.commit()
                finally:
                    conn.close()
            clear_cookie = f"{SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
            self.send_json({"ok": True}, 200, {"Set-Cookie": clear_cookie})
            return

        if path == "/api/auth/change-password":
            admin = self.require_admin()
            if not admin:
                return
            current_pw = str(data.get("currentPassword") or "")
            new_pw = str(data.get("newPassword") or "")
            if len(new_pw) < 8:
                self.send_json({"error": "New password must be at least 8 characters"}, 400)
                return

            conn = connect_db()
            try:
                user = conn.execute("SELECT * FROM admin_users WHERE id = ?", (admin["id"],)).fetchone()
                if not user or not verify_password(current_pw, user["password_salt"], user["password_hash"]):
                    self.send_json({"error": "Current password is incorrect"}, 401)
                    return
                salt_hex, hash_hex = hash_password(new_pw)
                conn.execute(
                    "UPDATE admin_users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?",
                    (salt_hex, hash_hex, now_iso(), admin["id"]),
                )
                conn.commit()
                self.send_json({"ok": True, "message": "Password updated"})
            finally:
                conn.close()
            return

        # ---- Public write endpoints (used by guest invitation page) ----
        if path == "/api/guests":
            try:
                saved = upsert_guest(data)
                self.send_json(saved, 201)
            except ValueError as exc:
                self.send_json({"error": str(exc)}, 400)
            return

        if path == "/api/visits":
            conn = connect_db()
            try:
                vid = str(data.get("id") or f"v-{int(datetime.now().timestamp() * 1000)}")
                action = str(data.get("action") or "page_visit")
                detail = str(data.get("detail") or "")
                guest_name = str(data.get("guestName") or "Guest Visitor")
                ts = str(data.get("timestamp") or now_iso())
                conn.execute(
                    "INSERT OR REPLACE INTO visitor_logs (id, action, detail, guest_name, visited_at) VALUES (?, ?, ?, ?, ?)",
                    (vid, action, detail, guest_name, ts),
                )
                conn.commit()
                self.send_json({"ok": True, "id": vid}, 201)
            finally:
                conn.close()
            return

        if path == "/api/wishes":
            name = str(data.get("name") or "").strip()
            msg = str(data.get("msg") or "").strip()
            if not name or not msg:
                self.send_json({"error": "Name and message are required"}, 400)
                return
            rel = str(data.get("rel") or "Dear Friend").strip() or "Dear Friend"
            wid = str(data.get("id") or f"w-{int(datetime.now().timestamp() * 1000)}")
            ts = now_iso()
            conn = connect_db()
            try:
                conn.execute(
                    "INSERT OR REPLACE INTO guestbook_wishes (id, name, relationship, message, created_at) VALUES (?, ?, ?, ?, ?)",
                    (wid, name, rel, msg, ts),
                )
                conn.commit()
                self.send_json({"id": wid, "name": name, "rel": rel, "msg": msg, "createdAt": ts}, 201)
            finally:
                conn.close()
            return

        # ---- Admin-protected POST endpoints ----
        if path.startswith("/api/guests/") and path.endswith("/tags"):
            if not self.require_admin():
                return
            code = unquote(path[len("/api/guests/"):-len("/tags")])
            tags = normalize_tags(data.get("tags") or [])
            replace = bool(data.get("replace", True))
            conn = connect_db()
            try:
                if not conn.execute("SELECT 1 FROM guests WHERE code = ?", (code,)).fetchone():
                    self.send_json({"error": "Guest not found"}, 404)
                    return
                if replace:
                    conn.execute("DELETE FROM guest_tags WHERE guest_code = ?", (code,))
                for tg in tags:
                    conn.execute("INSERT OR IGNORE INTO guest_tags (guest_code, tag) VALUES (?, ?)", (code, tg))
                conn.commit()
                self.send_json(fetch_guest_by_code(conn, code))
            finally:
                conn.close()
            return

        if path == "/api/reset":
            if not self.require_admin():
                return
            conn = connect_db()
            try:
                conn.execute("DELETE FROM guest_events")
                conn.execute("DELETE FROM guest_tags")
                conn.execute("DELETE FROM guests")
                conn.execute("DELETE FROM guestbook_wishes")
                seed_sql = (BACKEND_DIR / "database" / "seed.sql").read_text(encoding="utf-8")
                conn.executescript(seed_sql)
                ensure_default_admin(conn)
                conn.commit()
            finally:
                conn.close()
            self.send_json({"ok": True})
            return

        self.send_json({"error": "API endpoint not found"}, 404)

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/guests/"):
            if not self.require_admin():
                return
            code = unquote(path[len("/api/guests/"):])
            try:
                data = self.read_json()
                saved = upsert_guest(data, code_override=code)
                self.send_json(saved, 200)
            except ValueError as exc:
                self.send_json({"error": str(exc)}, 400)
            except Exception:
                self.send_json({"error": "Invalid JSON body"}, 400)
            return

        self.send_json({"error": "API endpoint not found"}, 404)

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/guests/"):
            if not self.require_admin():
                return
            code = unquote(path[len("/api/guests/"):])
            try:
                patch = self.read_json()
            except Exception:
                self.send_json({"error": "Invalid JSON body"}, 400)
                return

            conn = connect_db()
            try:
                existing = fetch_guest_by_code(conn, code)
            finally:
                conn.close()

            if not existing:
                self.send_json({"error": "Guest not found"}, 404)
                return

            merged = {**existing, **patch, "code": code}
            try:
                saved = upsert_guest(merged, code_override=code)
                self.send_json(saved, 200)
            except ValueError as exc:
                self.send_json({"error": str(exc)}, 400)
            return

        self.send_json({"error": "API endpoint not found"}, 404)

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/guests/"):
            if not self.require_admin():
                return
            code = unquote(path[len("/api/guests/"):])
            conn = connect_db()
            try:
                conn.execute("DELETE FROM guests WHERE code = ?", (code,))
                conn.commit()
                self.send_json({"ok": True})
            finally:
                conn.close()
            return

        if path.startswith("/api/wishes/"):
            if not self.require_admin():
                return
            wid = unquote(path[len("/api/wishes/"):])
            conn = connect_db()
            try:
                conn.execute("DELETE FROM guestbook_wishes WHERE id = ?", (wid,))
                conn.commit()
                self.send_json({"ok": True})
            finally:
                conn.close()
            return

        if path == "/api/visits":
            if not self.require_admin():
                return
            conn = connect_db()
            try:
                conn.execute("DELETE FROM visitor_logs")
                conn.commit()
                self.send_json({"ok": True})
            finally:
                conn.close()
            return

        self.send_json({"error": "API endpoint not found"}, 404)


class ReusableHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    init_database(reset=False)
    server = ReusableHTTPServer((HOST, PORT), WeddingHandler)
    print(f"Wedding server running at http://{HOST}:{PORT}")
    print(f"  Guest Invitation : http://{HOST}:{PORT}/")
    print(f"  Admin Portal     : http://{HOST}:{PORT}/admin")
    print(f"  Admin Username   : {DEFAULT_ADMIN_USERNAME}")
    print(f"  API Docs         : http://{HOST}:{PORT}/api/docs")
    print(f"  SQLite Database  : {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
        server.server_close()


if __name__ == "__main__":
    main()
