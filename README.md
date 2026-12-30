# GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center

**Program Baseline:** `Project Meridian — Global Transaction Banking GCC Ramp` (Toronto HQ / London Ops → Hyderabad & Bengaluru GCC · 40 planned / 37 onboarded FTEs · 3 SAFe ARTs · `PI-2026-Q4` · \$4.8M quarterly budget)

GCC-OS is a bank-grade, local-runnable control plane combining a **Deterministic Python Policy Spine** with **4 Specialized Collaborating Agents**, **SQLite WAL persistence** (with SHA-256 hash-chained append-only audit triggers), and an institutional **Next.js 15 Dark/Light Executive UI**.

---

## 1. Architecture & Non-Negotiable Governance Invariants

```text
[Next.js 15 UI :3000]  Error Boundary · Dark/Light · Role Switcher · 5 Tabs · 2 Modals
         │ REST / JSON
         ▼
[FastAPI Control Plane :8000]  Pydantic v2 · CORS · Four-Eyes · Kill Switch · Shadow Mode
   ├── Deterministic Spine (backend/app/engine/deterministic.py)
   │     • Readiness: round(0.35*Runbook + 0.30*ReverseKT + 0.20*ShadowRes + 0.15*Env, 1)
   │     • Hard Phase-Gate Policy Matrix (BLOCKED_BY_POLICY on any unmet rule)
   │     • Four-Eyes Maker != Checker enforcement (HTTP 400 + audit record)
   │     • SAFe 6.0 ART Predictability (committed PI objectives only)
   │     • In-Memory What-If Shock Simulator (deep-copy isolation; never mutates SQLite)
   │
   └── 4-Agent Stateful Supervisor (backend/app/engine/agents.py + orchestrator.py)
         • Agent 1: KT & Runbook Builder (5-section checklist, 5 Reverse-KT Qs, gaps)
         • Agent 2: SAFe 6.0 Capacity & Dependency Planner (Iter 1–5 + IP, bottlenecks, ROAM)
         • Agent 3: Adversarial SLA, DORA & Risk Critic (Watermelon Detector, 4-hr DORA check)
         • Agent 4: C-Suite Brief Synthesizer (CTO / CFO / VP Ops with 100% Evidence Citations)
         │
         ▼
[SQLite WAL Store (backend/app/db/store.py)] + [SteerCo Exporter (JSON / Markdown)]
```

---

## 2. Quick-Start (Two PowerShell Terminals on Windows)

### Prerequisites
- **Python 3.12+** (`backend/.venv` pre-configured)
- **Node.js 20+** & **npm** (`frontend/node_modules` pre-installed)

### Terminal 1 — FastAPI Backend (`http://localhost:8000`)
```powershell
cd D:\gcc-os-command-center\backend
.\.venv\Scripts\Activate.ps1
$env:MOCK_LLM = "true"
uvicorn app.main:app --reload --port 8000
```

### Terminal 2 — Next.js 15 Frontend (`http://localhost:3000`)
```powershell
cd D:\gcc-os-command-center\frontend
npm run dev -- --port 3000
```
> **Build Isolation Note:** `frontend/next.config.ts` uses `PHASE_DEVELOPMENT_SERVER` to route dev builds into `.next-dev/` and production builds into `.next/`, so running `npm run build` never corrupts a live dev server.

Open **`http://localhost:3000`** in your browser.

### Optional Live LLM Adapter
By default, `MOCK_LLM=true` runs 100% deterministically offline. To enable optional live headline polishing (guarded by `numeric_fidelity_ok` so no new/altered numbers can ever pass):
```powershell
$env:MOCK_LLM = "false"
$env:LLM_PROVIDER = "openai" # or "gemini"
$env:OPENAI_API_KEY = "sk-..." # or $env:GEMINI_API_KEY = "..."
```

---

## 3. Seeded Golden Demo Scenario (`Project Meridian`)

| Squad | Name & Site | Stage | Self / Gov RAG | Readiness | Demo Highlight |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SQD-01` | Trade LC Core (Hyderabad) | `REVERSE_SHADOW` | `GREEN` / `GREEN` | `89.0%` | Passes all 4 `STEADY_STATE_AUTONOMOUS` invariants (`Reverse-KT 92%`, `P1=0`, `DORA DR=PASS`) — ready for Maker-Checker promotion |
| `SQD-02` | ISO 20022 Clearing (Hyderabad) | `REVERSE_SHADOW` | `GREEN` / `RED` | `68.0%` | **Watermelon Trap:** `Reverse-KT 62%`, `Load 114%`, `+14d` InfoSec sandbox slip — hard-blocked (`BLOCKED_BY_POLICY`) |
| `SQD-03` | Sanctions & AML Screening (Bengaluru) | `SHADOW` | `AMBER` / `AMBER` | `74.0%` | Eligible for `REVERSE_SHADOW`; open DORA 4-hr classification drill remediation (`290 min > 240 min`) |
| `SQD-04` | Commercial Onboarding API (Hyderabad) | `STEADY_STATE_AUTONOMOUS` | `GREEN` / `GREEN` | `94.0%` | Benchmark autonomous squad (`99.7%` SLA, `91.0%` PI predictability) |
| `SQD-05` | Treasury Liquidity Engine (Bengaluru) | `SHADOW` | `AMBER` / `RED` | `61.0%` | 2 unfilled senior quant roles + `+14d` Toronto DB2 mainframe schema slip |
| `SQD-06` | Shared InfoSec & DevSecOps (Toronto/Hyd) | `STEADY_STATE_AUTONOMOUS` | `AMBER` / `AMBER` | `88.0%` | Cross-ART bottleneck blocking 3 downstream Trade & Payments deliverables in Iteration 3 |

---

## 4. Automated Verification Commands

### Backend Test Suite (`TC-01` through `TC-10`)
```powershell
cd D:\gcc-os-command-center\backend
.\.venv\Scripts\python.exe -m pytest -v
```
Covers:
- **TC-01:** Exact weighted Transition Readiness math & rounding (`SQD-01` = `89.0%`, `SQD-02` = `68.0%`, etc.)
- **TC-02:** Hard Phase-Gate blocks (`BLOCKED_BY_POLICY` with exact failed rules) across `ONBOARDING -> SHADOW -> REVERSE_SHADOW -> STEADY_STATE_AUTONOMOUS`
- **TC-03:** Four-Eyes Maker-Checker (`maker_id == checker_id` rejected with `HTTP 400` + `PHASE_GATE_SELF_APPROVAL_BLOCKED`; independent checker promotes `SQD-01`)
- **TC-04:** SAFe 6.0 ART Predictability excluding uncommitted (`committed=False`) PI objectives
- **TC-05:** Agent 3 Watermelon detection on `SQD-02` (`GREEN` → `RED`) & DORA 4-hr audit
- **TC-06:** What-If Shock Simulator state isolation (`persisted: false`, zero SQLite baseline mutation)
- **TC-07:** Global Kill Switch server enforcement (`DETERMINISTIC_ONLY`)
- **TC-08:** Shadow Mode non-mutation of persisted squad RAG statuses
- **TC-09:** Live KT Shadowing Notes & operational update ingestion (`SQD-03`, `SQD-05`)
- **TC-10:** SteerCo Pack JSON & Markdown export + `/api/demo/reset` baseline restoration

### Frontend TypeScript, ESLint & Production Build
```powershell
cd D:\gcc-os-command-center\frontend
npm run build
```

---

## 5. REST API Endpoints (`http://localhost:8000`)

| Method & Path | Description |
| :--- | :--- |
| `GET /api/overview` | Program metadata, 4 executive KPIs, budget/cost-of-delay, controls, squad summaries |
| `GET /api/squads` | Full deterministic squad telemetry, readiness breakdown, Agent 1 KT artifacts, phase gates |
| `POST /api/squads/{squad_id}/kt-ingest` | Ingest shadowing notes (`KT_NOTES`), `DEPENDENCY_SLIP`, or `P1_INCIDENT` |
| `POST /api/squads/{squad_id}/phase-gate/submit` | Maker phase-gate submission (`PENDING_CHECKER` or `BLOCKED_BY_POLICY`) |
| `POST /api/phase-gates/{gate_id}/decide` | Four-Eyes Checker approval/rejection (`HTTP 400` if `checker_id == maker_id`) |
| `GET /api/safe/board` | Iterations `I1`–`I5` + `IP` board, Capacity vs. Load, ART Predictability, dependencies, ROAM |
| `PATCH /api/safe/risks/{risk_id}` | Update ROAM status (`RESOLVED`, `OWNED`, `ACCEPTED`, `MITIGATED`) & audit history |
| `POST /api/orchestrator/run` | Execute 4-Agent Stateful Supervisor (honors Kill Switch & Shadow Mode) |
| `POST /api/simulator/shock` | Counterfactual What-If Shock Simulator (Attrition, Shared-Service Delay, P1 Incident) |
| `GET /api/briefs/latest` | Latest CTO, CFO, and VP Operations briefs with machine-readable citation tags |
| `GET\|POST /api/controls` | Read or toggle server-persisted `kill_switch` and `shadow_mode` |
| `GET /api/audit` | Chronological append-only audit ledger + SHA-256 hash-chain verification |
| `GET /api/export/steerco?format=json\|md` | Download complete SteerCo governance pack in JSON or Markdown |
| `POST /api/demo/reset` | Reset SQLite database back to the golden `Project Meridian` seed baseline |
