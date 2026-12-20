# Deployment Guide — Ananya & Rohan Wedding Site

## Project Folder Structure
```text
wedding_invitation/
├── frontend/
│   ├── index.html          # Guest wedding invitation
│   ├── assets/             # Bespoke editorial photography (6 PNGs)
│   └── js/                 # data.js, utils.js, audio.js, app.js
├── admin/
│   ├── index.html          # Host Admin Portal (login protected)
│   └── js/admin.js         # Admin dashboard & auth controller
├── backend/
│   ├── server.py           # Zero-dependency HTTP + SQLite REST API
│   └── database/           # schema.sql, seed.sql, init_db.py, wedding.db
├── package.json
├── package-lock.json
├── Dockerfile
├── Procfile
├── render.yaml
├── requirements.txt
└── DEPLOY.md
```

This project runs in **two modes**:
- **Full-Stack Mode (Recommended)**: Serves `frontend/`, `admin/`, and the live SQLite API (`backend/database/wedding.db`) using `backend/server.py` so RSVPs, `#hashtags`, guestbook wishes, and visitor activity persist across all guests.
- **Static Mode**: Hosts `frontend/` and `admin/` on Netlify, GitHub Pages, or Vercel (falls back automatically to browser `localStorage`).

## Option 1 — Deploy Full-Stack on Render (Free / Easiest)
1. Push the `wedding_invitation/` folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New → Web Service** (or **Blueprint** to auto-read `render.yaml`).
3. Settings (if configuring manually):
   - **Runtime**: Python
   - **Build Command**: `python backend/database/init_db.py`
   - **Start Command**: `python backend/server.py`
   - **Health Check Path**: `/api/health`
4. Open the generated URL:
   - Guest Invitation: `https://<your-app>.onrender.com/` (or `/frontend/index.html`)
   - Host Admin Portal: `https://<your-app>.onrender.com/admin` (or `/admin/index.html`)

> **Tip**: On Render's free tier, the filesystem resets on redeploy/spin-down. For permanent wedding RSVPs, attach a Render Persistent Disk mounted at `/opt/render/project/src/backend/database` (or upgrade to Railway / Fly.io volume).

## Option 2 — Deploy Full-Stack with Docker (Railway / Fly.io / Cloud Run)
Build and run locally or on any container host:
```bash
docker build -t ananya-rohan-wedding .
docker run -p 8080:8080 ananya-rohan-wedding
```

## Option 3 — Static Preview Deploy (Netlify / Vercel / GitHub Pages)
Upload or connect the `wedding_invitation/` folder with no build step:
- Open `/frontend/index.html` and `/admin/index.html` (works immediately with `localStorage` fallback).

## Run Locally Right Now
```bash
python wedding_invitation/backend/server.py
```
(Or inside `wedding_invitation/`: `npm start`)
Then open:
- `http://127.0.0.1:8080/index.html` (or `/`)
- `http://127.0.0.1:8080/admin.html` (or `/admin`)
- `http://127.0.0.1:8080/api/docs`

---

## REST API Reference

Base URL (local): `http://127.0.0.1:8080`
CORS is enabled for all origins (`Access-Control-Allow-Origin: *`). All JSON responses use `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

### Pages & Protected Paths
| Path | Description |
| :--- | :--- |
| `GET /` or `/index.html` | Guest wedding invitation page |
| `GET /admin` or `/admin.html` | Host Admin Portal |
| `/database/*`, `/__pycache__/*`, `/server.py`, `/DEPLOY.md`, config files | Blocked (`403 Forbidden`) |

### Admin Authentication & Credentials
The Host Admin Portal (`/admin`) and all sensitive database endpoints are protected with **PBKDF2-SHA256 hashed passwords** and **24-hour SQLite sessions** (`admin_users` & `admin_sessions` tables).

**Default Host Credentials (change before going live):**
- **Username**: `wedding_host`
- **Password**: `Udaipur@2027`

To set custom credentials via environment variables on Render, Railway, or locally:
```bash
ADMIN_USERNAME=your_host_name
ADMIN_PASSWORD=your_strong_password
```
You can also update the password directly inside the signed-in Admin Portal via **Password** in the top bar.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Verify credentials; returns session `token` and sets `HttpOnly` cookie |
| `GET` | `/api/auth/me` | Public | Verify active session |
| `POST` | `/api/auth/logout` | Public | Delete active session and clear cookie |
| `POST` | `/api/auth/change-password` | **Admin** | Update password in SQLite (`currentPassword`, `newPassword`) |

### System & Summary
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check (`ok`, `engine`, `db`, `time`) |
| `GET` | `/api/docs` | Machine-readable catalog of all endpoints |
| `GET` | `/api/summary` | **Admin** — Live KPIs plus SQLite views (`events`, `meals`, `needs`) |
| `POST` | `/api/reset` | **Admin** — Resets and re-seeds guest tables (preserves admin accounts) |

### Guests & `#Hashtags`
| Method | Endpoint | Query / Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/guests` | `?attendance=yes\|no`, `?tag=#VIP`, `?q=<text>` | List/filter all RSVP records |
| `GET` | `/api/guests/<code>` | — | Fetch a single guest by confirmation code |
| `POST` | `/api/guests` | Guest JSON body | Create or update (upsert) a guest RSVP |
| `PUT` | `/api/guests/<code>` | Guest JSON body | Replace/update a guest record by code |
| `PATCH` | `/api/guests/<code>` | Partial JSON fields | Partially update a guest (e.g. `meal`, `song`, `tags`) |
| `DELETE` | `/api/guests/<code>` | — | Delete a guest RSVP |
| `POST` | `/api/guests/<code>/tags` | `{"tags":["#VIP"],"replace":false}` | Replace or append `#hashtags` for a guest |
| `GET` | `/api/guests/export.csv` | — | Download full guest list as CSV |
| `GET` | `/api/tags` | — | List all `#hashtags` with guest counts |

**Sample Guest JSON (`POST /api/guests`):**
```json
{
  "code": "AR-2027-5001",
  "name": "Meera & Kabir Shah",
  "email": "meera.shah@example.com",
  "attendance": "yes",
  "guests": 2,
  "meal": "Jain",
  "events": ["mehendi", "sangeet", "ceremony"],
  "allergies": "Front-row seating requested",
  "song": "Kesariya",
  "tags": ["#Family", "#JainMeal"]
}
```

### Events, Calendar, Gallery & Registry
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/events` | List all 5 wedding events from SQLite |
| `GET` | `/api/ics/<event_id>` | Download a single event `.ics` calendar file (`mehendi`, `sangeet`, `haldi`, `ceremony`, `reception`) |
| `GET` | `/api/ics/all` | Download the full weekend `.ics` calendar (`all` or `weekend`) |
| `GET` | `/api/gallery` | List all local image files inside `assets/` |
| `GET` | `/api/registry` | Gift registry / wishing well details |

### Visitor Activity Log
| Method | Endpoint | Query / Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/visits` | `?limit=150` (max `500`) | List recent page visits and engagement actions |
| `POST` | `/api/visits` | `{"action":"page_visit","detail":"...","guestName":"..."}` | Record a visitor event |
| `DELETE` | `/api/visits` | — | Clear visitor log |

### Guestbook Wishes
| Method | Endpoint | Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/wishes` | — | List all guestbook wishes |
| `POST` | `/api/wishes` | `{"name":"...","rel":"...","msg":"..."}` | Post a new wish |
| `DELETE` | `/api/wishes/<id>` | — | Remove a wish |

### Quick Test Commands
```bash
# Health check
curl http://127.0.0.1:8080/api/health

# Confirmed VIP guests
curl "http://127.0.0.1:8080/api/guests?attendance=yes&tag=VIP"

# Partial update (add a song request)
curl -X PATCH http://127.0.0.1:8080/api/guests/AR-2027-4108 \
  -H "Content-Type: application/json" \
  -d '{"song":"Tum Hi Ho"}'

# Append hashtags
curl -X POST http://127.0.0.1:8080/api/guests/AR-2027-4108/tags \
  -H "Content-Type: application/json" \
  -d '{"tags":["#FrontRow","#ShuttleA"],"replace":false}'

# Download full weekend calendar & guest CSV
curl -O http://127.0.0.1:8080/api/ics/all
curl -O http://127.0.0.1:8080/api/guests/export.csv
```

### Error Format
All errors return JSON with an appropriate HTTP status (`400`, `403`, `404`):
```json
{ "error": "Guest not found" }
```
