# Ananya & Rohan — Wedding Invitation & Host Admin Portal

Full-stack editorial wedding invitation site with a protected Host Admin Portal, REST API, and SQLite database.

## Folder Structure
```text
.
├── .github/workflows/ci.yml   # Automated syntax & SQLite checks on push/PR
├── .vscode/launch.json        # VS Code browser launch presets
├── push-to-github.ps1         # One-command check + commit + push script
└── wedding_invitation/
    ├── frontend/              # Guest wedding invitation (HTML, JS, 6 bespoke PNGs)
    ├── admin/                 # Login-protected Host Admin Portal
    ├── backend/               # Zero-dependency Python HTTP + SQLite API server
    ├── package.json           # Scripts for start, DB init/reset, and checks
    ├── Dockerfile / Procfile / render.yaml
    └── DEPLOY.md              # Full deployment & REST API reference
```

## Quick Start
```powershell
cd wedding_invitation
npm start
```
Then open:
- Guest Invitation: `http://127.0.0.1:8080/`
- Host Admin Portal: `http://127.0.0.1:8080/admin`
- API Catalog: `http://127.0.0.1:8080/api/docs`

> See [wedding_invitation/DEPLOY.md](wedding_invitation/DEPLOY.md) for deployment steps, default host credentials (change before going live), and the full REST API reference.

## Automated Push to GitHub
Run from the repo root whenever you update files:
```powershell
.\push-to-github.ps1 "Your commit message"
```
(Runs JS/Python checks, stages all changes while ignoring `wedding.db` / `__pycache__` / `.env`, commits, and pushes to `origin main`.)
