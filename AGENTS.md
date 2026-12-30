# 1. Check if ports 8000 or 3000 are currently occupied
Get-NetTCPConnection -LocalPort 8000,3000 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess

# 2. Create workspace directory
New-Item -ItemType Directory -Force -Path D:\gcc-os-command-center | Out-Null
cd D:\gcc-os-command-center

# 3. Write workspace rules for Antigravity
$agentsRules = @'
# GCC-OS Workspace Engineering Rules

## Architecture Invariants (Non-Negotiable)
- Deterministic Python (`backend/app/engine/deterministic.py`) owns all readiness math, SAFe 6.0 predictability math, phase-gate blocks, and Maker != Checker validation. Never delegate binding gates or score math to an LLM.
- What-If Shock Simulator (`POST /api/simulator/shock`) must operate strictly on an in-memory deep copy and never mutate persisted SQLite baseline tables.
- Default execution mode is `MOCK_LLM=true` (offline-ready, repeatable) with a pluggable live LLM adapter.
- Never commit `.venv/`, `node_modules/`, `.next/`, `.next-dev/`, `.env*`, or `*.db`/`*.sqlite3`.

## Frontend Rules (`frontend/`)
- Next.js 15 App Router + TypeScript + Tailwind CSS.
- Isolate dev build artifacts in `.next-dev` (via `PHASE_DEVELOPMENT_SERVER` in `next.config.ts`) so `npm run build` never disrupts a running dev server.
- Support Dark (default) and Light themes persisted in `localStorage` (`gcc-os-theme`) with zero hydration warnings (`suppressHydrationWarning` + pre-paint init script).
- Wrap the root workbench in a client Error Boundary.

## Mandatory Verification Loops
- Backend: Run `backend\.venv\Scripts\python.exe -m pytest -q` after every backend change; all 10 mandatory test cases (TC-01..TC-10) must pass.
- Frontend: Run `npm run build` inside `frontend/` (must pass TypeScript and ESLint with zero errors).
- Browser Check: Verify `http://localhost:3000` renders all 5 tabs in both Dark and Light themes with zero console or hydration errors.
'@

$agentsRules | Out-File -FilePath .\AGENTS.md -Encoding utf8