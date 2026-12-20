"""Initialize or reset the SQLite wedding database from schema.sql and seed.sql."""

from pathlib import Path
import hashlib
import os
import secrets
import sqlite3
import sys

DB_DIR = Path(__file__).resolve().parent
DB_PATH = DB_DIR / "wedding.db"
SCHEMA_PATH = DB_DIR / "schema.sql"
SEED_PATH = DB_DIR / "seed.sql"

DEFAULT_ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "wedding_host")
DEFAULT_ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Udaipur@2027")
DEFAULT_ADMIN_NAME = os.environ.get("ADMIN_DISPLAY_NAME", "Ananya & Rohan (Host)")
PBKDF2_ITERATIONS = 200_000


def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return salt.hex(), digest.hex()


def ensure_default_admin(conn: sqlite3.Connection) -> None:
    existing = conn.execute(
        "SELECT id FROM admin_users WHERE username = ?", (DEFAULT_ADMIN_USERNAME,)
    ).fetchone()
    if existing:
        return
    salt_hex, hash_hex = hash_password(DEFAULT_ADMIN_PASSWORD)
    conn.execute(
        """
        INSERT INTO admin_users (username, display_name, role, password_salt, password_hash)
        VALUES (?, ?, 'host', ?, ?)
        """,
        (DEFAULT_ADMIN_USERNAME, DEFAULT_ADMIN_NAME, salt_hex, hash_hex),
    )


def init_database(reset: bool = False) -> Path:
    if reset and DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        conn.executescript(SEED_PATH.read_text(encoding="utf-8"))
        ensure_default_admin(conn)
        conn.commit()
    finally:
        conn.close()
    return DB_PATH


def print_summary() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        guests = conn.execute("SELECT COUNT(*) AS c FROM guests").fetchone()["c"]
        attending = conn.execute(
            "SELECT COALESCE(SUM(guest_count), 0) AS c FROM guests WHERE attendance = 'yes'"
        ).fetchone()["c"]
        wishes = conn.execute("SELECT COUNT(*) AS c FROM guestbook_wishes").fetchone()["c"]
        admins = conn.execute("SELECT username FROM admin_users ORDER BY id").fetchall()
        print(f"Database ready: {DB_PATH}")
        print(f"  RSVP records : {guests}")
        print(f"  Total guests : {attending} attending")
        print(f"  Wishes       : {wishes}")
        print(f"  Admin users  : {', '.join(r['username'] for r in admins)}")
        print("\nEvent headcounts:")
        for row in conn.execute("SELECT title, guest_headcount, party_count FROM v_event_headcounts"):
            print(f"  - {row['title']}: {row['guest_headcount']} guests ({row['party_count']} parties)")
    finally:
        conn.close()


if __name__ == "__main__":
    do_reset = "--reset" in sys.argv
    init_database(reset=do_reset)
    print_summary()
