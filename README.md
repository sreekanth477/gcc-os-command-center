# GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center

**Governed Hybrid Multi-Agent Control Plane for Banking Global Capability Center (GCC) Transitions, Knowledge Transfer (KT) Exit Gates, Cross-Continent SAFe 6.0 Delivery, and EU DORA Operational Resilience.**

GCC-OS unifies onshore-to-offshore capability transitions and multi-continent Agile Release Train (ART) governance inside a single bank-grade control plane. It pairs a **100% deterministic Python policy spine** (`Decimal` readiness math, hard transition phase gates, four-eyes Maker-Checker separation, SAFe 6.0 committed-only predictability, and a SHA-256 hash-chained SQLite WAL audit ledger) with **four specialized collaborating AI agents** that structure shadowing notes into runbooks, rebalance cross-ART bottlenecks, red-team optimistic "watermelon" statuses, and synthesize 100% evidence-cited executive briefs for the **CTO**, **CFO**, and **VP of Operations**.

> **Local-Runnable Executive Portfolio Showcase (`MOCK_LLM=true` Default):** GCC-OS runs 100% offline out of the box with deterministic, repeatable agent outputs—zero external API keys or cloud accounts required. Set `MOCK_LLM=false` with `OPENAI_API_KEY` or `GEMINI_API_KEY` to activate live LLM headline polishing guarded by `numeric_fidelity_ok` (which rejects any candidate text that alters or invents a number). Full specifications live in [`PRD.md`](./PRD.md) and [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## 1. Problem Statement & 2026–2027 Regulatory Drivers

Global banks transitioning Transaction Banking, ISO 20022 Payments, Sanctions/AML, and Treasury platforms from North America and Europe headquarters to India GCCs routinely stall across four structural control gaps:

1. **HQ–GCC Metric Disconnect:** Headquarters sponsors govern dual-running cost-of-delay, SLA attainment, and regulatory resilience, while local squads report story-point velocity and self-reported green status cards.
2. **Unmeasured Knowledge Transfer (KT) Risk:** Batch cut-offs, payment repair queues, and mainframe extracts transfer over ad-hoc shadowing calls without objective runbook coverage, reverse-KT certification thresholds, or enforceable cutover blocks.
3. **Cross-Continent SAFe 6.0 Dependency Blind Spots:** Shared-service bottlenecks (InfoSec sandbox approvals, CyberArk PAM onboarding, HQ DB2 schema extracts) stay hidden across time zones until they break Iteration commitments.
4. **Manual, Lagging Steering Committee Prep:** Program directors and Release Train Engineers (RTEs) spend 8–12 hours every week reconciling spreadsheets into static SteerCo decks with inconsistent numbers across CTO, CFO, and Operations views.

### 2026–2027 Regulatory & Delivery Mandates
- **EU DORA (Digital Operational Resilience Act):** Mandates live ICT dependency mapping, tested exit/portability readiness for intragroup service hubs, disaster-recovery drill verification, and strict major-incident classification and reporting timelines (**4-hour** initial classification/notification window, **72-hour** intermediate update, and **1-month** final root-cause report).
- **SAFe 6.0 Outcome Governance:** Replaces vanity sprint velocity with the **ART Predictability Measure** (strictly over committed PI objectives), **SAFe Flow Metrics** (Flow Velocity, Flow Time, Flow Load, Flow Efficiency), cross-ART dependency tracking, and active **ROAM** (`RESOLVED`, `OWNED`, `ACCEPTED`, `MITIGATED`) risk accountability.

---

## 2. Architectural Philosophy & Trust Boundaries

Banking control planes cannot delegate compliance math or production cutover gates to probabilistic prompts. GCC-OS enforces **selective autonomy** across three hard trust boundaries:

| Trust Boundary | Code Owner | Permitted Authority | Hard Prohibition |
| :--- | :--- | :--- | :--- |
| **Deterministic Governance Spine** | `backend/app/engine/deterministic.py` & `backend/app/db/store.py` | Computes exact `Decimal` readiness & SAFe 6.0 predictability, evaluates hard phase gates, enforces `maker_id != checker_id`, enforces Kill Switch & Shadow Mode, writes append-only hash-chained SQLite records | Never delegates phase-gate verdicts, RAG math, or compliance thresholds to an LLM |
| **4-Agent Reasoning Plane** | `backend/app/engine/orchestrator.py` & `backend/app/engine/agents.py` | Parses shadowing notes into 5-section runbooks, detects cross-ART bottlenecks, challenges `GREEN` watermelons, drafts cited CTO/CFO/VP Ops briefs | Cannot mutate `squad.stage`, override `BLOCKED_BY_POLICY`, or emit uncited metrics |
| **Ephemeral Shock Sandbox** | `POST /api/simulator/shock` (`deterministic.simulate`) | Clones SQLite state via `copy.deepcopy`, applies multi-vector shocks in memory (`persisted: false`), computes Baseline vs. Post-Shock deltas & recovery actions | Zero write access to operational SQLite entity tables (appends 1 `WHAT_IF_SIMULATED` audit event only) |

### System Architecture (`mermaid`)

```mermaid
flowchart TB
    subgraph UI["Next.js 15 Executive Command Center (:3000)"]
        EB["Client Error Boundary + Zero-Hydration Dark/Light Theme"]
        BAR["Top Governance Bar: 4 KPIs | Role Switcher | Kill Switch | Shadow Mode | Reset"]
        TABS["5 Tabs: 1. KT & Gates | 2. SAFe 6.0 & ROAM | 3. Risk Critic & Trace | 4. C-Suite Briefs | 5. Audit Ledger"]
        MODS["Interactive Modals: What-If Shock Simulator + Live Operational Update Ingest"]
        EB --> BAR --> TABS --> MODS
    end

    subgraph API["FastAPI Control Plane (:8000, Pydantic v2, RBAC Guard)"]
        ROUTES["15 REST Endpoints + CORS + Read-Only Auditor Guard (HTTP 403)"]
        SPINE["Deterministic Policy Spine (deterministic.py)\n• Decimal Readiness & Hard Phase Gates\n• Four-Eyes Maker != Checker (HTTP 400)\n• SAFe 6.0 Predictability & Flow Metrics\n• Telemetry RAG, Watermelon & DORA Rules"]
        SIM["In-Memory Shock Sandbox\ncopy.deepcopy() -> persisted=false"]
    end

    subgraph ORCH["4-Agent Stateful Supervisor (orchestrator.py + agents.py)"]
        A1["Agent 1: KT & Runbook Builder\n5-Section Checklist + 5 Reverse-KT Qs + Gaps"]
        A2["Agent 2: SAFe 6.0 Capacity & Dependency Planner\nIter 1-5 + IP Load, Bottlenecks & ROAM"]
        A3["Agent 3: Adversarial SLA, DORA & Risk Critic\nWatermelon Detector + 4-hr DORA Check + Proposal Challenge"]
        A4["Agent 4: C-Suite Brief Synthesizer\nCTO / CFO / VP Ops + 100% Citation Tags"]
        LLM["Pluggable LLM Adapter\nMOCK_LLM=true (default) | OpenAI | Gemini + numeric_fidelity_ok"]
        A1 --> A3
        A2 --> A3
        A3 --> A4
        LLM -.-> A4
    end

    subgraph DATA["SQLite WAL Persistence & Governance Pack (store.py + exporter.py)"]
        DB[("SQLite WAL Store (gcc_os.db)\nentities | controls | phase_gates | runs | briefs | kt_artifacts")]
        AUD[("Append-Only audit_events\nBEFORE UPDATE/DELETE Triggers + SHA-256 Chain")]
        EXP["SteerCo Exporter\nJSON & Markdown Packs"]
    end

    UI <-->|"REST / JSON"| ROUTES
    ROUTES --> SPINE
    ROUTES --> SIM
    ROUTES --> ORCH
    SPINE --> DB
    ORCH -->|"Blocked when Shadow Mode ON"| DB
    ROUTES --> AUD
    ORCH --> AUD
    DB --> EXP
    AUD --> EXP
```

---

## 3. Deterministic Governance Invariants

Every KPI pill, gate block, risk ticket, and executive bullet is derived from verified rules in `backend/app/engine/deterministic.py` and `backend/app/db/store.py`:

1. **Exact `Decimal` Transition Readiness Formula (`compute_readiness`):**
   $$R = \text{round}_{\text{HALF\_UP}}\!\left(0.35 \cdot C_{\text{runbook}} + 0.30 \cdot P_{\text{reverse\_kt}} + 0.20 \cdot S_{\text{shadow\_res}} + 0.15 \cdot E_{\text{env}},\; 1\right)$$
2. **Hard Phase-Gate Policy Matrix (`evaluate_gate`):**
   - `ONBOARDING -> SHADOW`: `env_readiness_pct >= 70.0` **AND** `fte_onboarded > 0`
   - `SHADOW -> REVERSE_SHADOW`: `readiness_score >= 70.0` **AND** `runbook_coverage_pct >= 75.0`
   - `REVERSE_SHADOW -> STEADY_STATE_AUTONOMOUS`: `readiness_score >= 85.0`, `reverse_kt_pass_pct >= 90.0`, `open_p1_blockers == 0`, **AND** `dora_dr_drill_passed is True`
   - Unmet rules return `status = "BLOCKED_BY_POLICY"` with exact failed criteria; stage-skipping returns `INVALID_TRANSITION` (`HTTP 400`). Policy is re-evaluated again at Checker decision time (`HTTP 409` if telemetry degraded after Maker submission).
3. **Four-Eyes Maker-Checker Enforcement (`check_four_eyes`):**
   - Maker roles (`SITE_HEAD`, `RTE`) submit promotions; Checker role (`CSUITE_SPONSOR`) decides pending gates; Auditor role (`RISK_AUDIT`) is strictly read-only (`HTTP 403` + `ACCESS_DENIED_READ_ONLY`).
   - Case-insensitive `maker_id == checker_id` is rejected with **`HTTP 400`** (`"Four-eyes violation: checker_id must differ from maker_id"`) and permanently logged as `PHASE_GATE_SELF_APPROVAL_BLOCKED`.
4. **SAFe 6.0 ART Predictability Measure (`art_predictability`):**
   - Strictly excludes uncommitted objectives (`committed == False`). Computes per-squad achievement $\min\!\left(100.0,\; \text{round}\!\left(\frac{\sum \text{actual\_bv}}{\sum \text{planned\_bv}} \times 100,\; 1\right)\right)$ and takes the simple average across squads in each ART (`80.3%` baseline across 12 committed objectives; 3 uncommitted objectives excluded).
5. **Telemetry-Governed RAG & Watermelon Detector (`governed_rag`, `classify_rag_gap`):**
   - Derives governed RAG strictly from raw telemetry (readiness `<70%` RED / `<80%` AMBER, capacity load `>110%` RED / `>100%` AMBER, SLA breach `>0.3pt` RED, open P1 blockers, `>=2` unfilled senior roles, reverse-KT `<65%` past `SHADOW`, inbound dependency slip `>=14d` RED / `>=7d` AMBER, DORA 4-hr `>240 min` or unpassed drill, shared-service bottleneck `>=3` open downstream dependencies in an iteration).
   - Flags `watermelon_flagged = True` whenever `self_rag == "GREEN"` while governed RAG is `RED` or telemetry breaches readiness `<70%`, load `>100%`, `open_p1_blockers > 0`, or inbound `slip_days >= 7`.
6. **Tamper-Evident Append-Only Audit Ledger (`Store`):**
   - Runs SQLite in `WAL` mode (`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;`) with `BEFORE UPDATE` (`audit_no_update`) and `BEFORE DELETE` (`audit_no_delete`) triggers that abort any mutation on `audit_events`, plus SHA-256 hash chaining (`prev_hash -> hash` from `0000...0000`) verified on every `/api/audit` and SteerCo export call.
7. **Server-Persisted Global Kill Switch & Shadow Mode:**
   - **Kill Switch (`ON`):** Persisted in SQLite `controls`; forces `mode = "DETERMINISTIC_ONLY"`, skips all 4 agents (`SKIPPED_KILL_SWITCH`), and blocks Agent 1 synthesis during KT ingest.
   - **Shadow Mode (`ON`):** Persisted in SQLite `controls`; executes the full 4-agent trace (`SHADOW_NO_MUTATION`) while preventing any write to persisted squad RAG statuses or ROAM risks (`mutations_applied = False`).

---

## 4. Four-Agent Roster & What-If Shock Simulator

| Agent | Domain Responsibility | Structured Outputs & Inter-Agent Collaboration |
| :--- | :--- | :--- |
| **Agent 1 · KT & Runbook Builder** | Parses raw shadowing notes and SOP updates | 5-section Runbook Checklist (`ACCESS_ENV`, `DAILY_OPS`, `INCIDENT`, `CONTROLS`, `CHANGE`), 5 Reverse-KT certification questions with pass criteria, `HIGH`/`MEDIUM` knowledge gaps, and deterministic metric deltas (`+1.5pt` runbook coverage per captured step up to `+10pt`; `-2.0pt` shadow resolution per `HIGH` gap up to `-8pt`) |
| **Agent 2 · SAFe 6.0 Capacity & Dependency Planner** | Evaluates Iterations `I1`–`I5` + `IP` across 3 ARTs | Flags overloaded squads (`>100%`) and shared-service bottlenecks (`SQD-06`), generates feature transfer (`TRANSFER`) and WSJF cost-of-delay sequencing (`SEQUENCE`) proposals, and proposes new `OWNED` ROAM risks |
| **Agent 3 · Adversarial SLA, DORA & Go-Live Risk Critic** | Red-teams optimistic reporting & planner transfers | Flags `SQD-02` Watermelon (`GREEN -> RED`), audits DORA 4-hr (`<= 240 min`) incident classification readiness, **challenges** Agent 2 transfers that push receiving squads `>100%` load (`PRP-SQD-02` challenged with next-PI deferral counter-proposal), and issues `SEV-1`/`SEV-2` escalations with cutover breach runway (days) |
| **Agent 4 · C-Suite Executive Brief Synthesizer** | Synthesizes persona-specific SteerCo narratives | Produces **CTO**, **CFO**, and **VP of Operations** briefs from the same snapshot hash with 100% machine-readable Evidence Citation Tags (e.g., `[SQD-02 \| Readiness: 68% \| Load: 114%]`) |

### Ephemeral What-If Shock Simulator (`POST /api/simulator/shock`)
Stress-tests single or combined shocks on an isolated `copy.deepcopy` snapshot (`persisted: false`):
- **GCC Attrition (`-1..-6` FTEs):** Scales down squad capacity and certified Reverse-KT pool proportionally, increments unfilled senior roles, erodes committed BV delivery when overloaded, and recalculates RAG/gate blocks.
- **Shared-Service Delay (`+7..21` days):** Cascades slip days onto every open downstream dependency from the provider squad (e.g., `SQD-06`), shifts planned iterations, erodes consumer committed BV (`1%` per slip day), and computes incremental dual-running Cost of Delay (`$ USD`).
- **P1 DORA Major Incident:** Adds `+1` open P1 blocker, increments 30-day incident count, degrades SLA by `-0.4pt`, opens the DORA classification action clock (`OPEN_ACTION`), and immediately flips eligible gates (e.g., `SQD-01`) from `ELIGIBLE` to `BLOCKED_BY_POLICY`.

---

## 5. Executive Command Center UI Showcase

### Tab 1 — KT & Phase Gates (`SQD-02` Watermelon Alert, Policy Matrix & Four-Eyes Footer — Dark Theme)
![KT & Phase Gates Dark Theme](./docs/screenshots/01-kt-phase-gates-dark.png)

### Tab 2 — Multi-Continent SAFe 6.0 Iteration Planning Board, Bottlenecks & ROAM (Dark Theme)
![SAFe 6.0 ART & ROAM Board Dark Theme](./docs/screenshots/02-safe-art-roam-dark.png)

### What-If Operational Shock Simulator — Baseline vs. Post-Shock Deltas (`persisted=false`)
![What-If Shock Simulator Delta Cards](./docs/screenshots/03-shock-simulator-delta.png)

### Tab 4 — Evidence-Cited C-Suite Briefs & One-Click SteerCo Pack Exporter (Light Theme)
![C-Suite Executive Briefs Light Theme](./docs/screenshots/04-csuite-briefs-light.png)

---

## 6. Seeded Golden Scenario: `Project Meridian`

Pre-seeded from [`backend/data/seed_meridian.json`](./backend/data/seed_meridian.json) (and restorable anytime via **Reset Demo** or `POST /api/demo/reset`):
- **Footprint:** Toronto HQ & London Ops Hub ramping **Hyderabad & Bengaluru GCC** (**40 planned / 37 onboarded FTEs**)
- **SAFe 6.0 Portfolio:** **3 ARTs** (`ART-TP` Trade & Payments, `ART-FC` Financial Crime & Compliance, `ART-CT` Corporate & Treasury) · **`PI-2026-Q4`** (Active Iteration `I3`)
- **Financials:** **\$4.80M** quarterly budget · **\$3.41M** spent (`71.0%` at `69.2%` quarter elapsed) · **\$26.0K/day** active dual-running exposure · **\$198.8K** baseline cost of delay
- **Baseline Rollups:** GCC Maturity **`L3 Scale (69.3)`** · ART Predictability **`80.3%`** · Avg KT Readiness **`79.0%`** · **`2 RED · 1 Watermelon`**

| Squad ID | Squad Name | ART | Site (HQ Counterpart) | Stage | Self / Gov RAG | Readiness | Load % | Key Seeded Governance Scenario |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **`SQD-01`** | Trade LC Core | `ART-TP` | Hyderabad (Toronto) | `REVERSE_SHADOW` | `GREEN` / `GREEN` | **89.0%** | `92.0%` | **Gate-Eligible:** `Reverse-KT 92%`, `P1=0`, `DORA DR=PASS` (`95m` classify) — ready for Four-Eyes Maker-Checker promotion to `STEADY_STATE_AUTONOMOUS` |
| **`SQD-02`** | ISO 20022 Clearing | `ART-TP` | Hyderabad (London) | `REVERSE_SHADOW` | `GREEN` / `RED` | **68.0%** | `114.0%` | **Watermelon Trap:** `Reverse-KT 62%`, SLA `99.1% < 99.5%`, `+14d` InfoSec sandbox slip (`DEP-02`) — hard-blocked (`BLOCKED_BY_POLICY`) |
| **`SQD-03`** | Sanctions & AML Screening | `ART-FC` | Bengaluru (London) | `SHADOW` | `AMBER` / `AMBER` | **74.0%** | `96.0%` | **Eligible for `REVERSE_SHADOW`:** `Runbook 78% >= 75%`, carries open DORA 4-hr drill action (`290m > 240m`) |
| **`SQD-04`** | Commercial Onboarding API | `ART-CT` | Hyderabad (Toronto) | `STEADY_STATE_AUTONOMOUS` | `GREEN` / `GREEN` | **94.0%** | `88.0%` | **Autonomous Benchmark:** `$0/day` dual-run, `99.7%` SLA, `91.0%` committed PI predictability (`80m` DORA classify) |
| **`SQD-05`** | Treasury Liquidity Engine | `ART-CT` | Bengaluru (Toronto) | `SHADOW` | `AMBER` / `RED` | **61.0%** | `95.0%` | **Optimism Gap & Blocked:** 2 unfilled senior quant roles (`5/7 FTE`), `+14d` Toronto DB2 mainframe schema slip (`DEP-04`), DORA drill `NOT_RUN` |
| **`SQD-06`** | Shared InfoSec & DevSecOps | `ART-FC` | Toronto / Hyderabad (Toronto) | `STEADY_STATE_AUTONOMOUS` | `AMBER` / `AMBER` | **88.0%** | `104.0%` | **Shared-Service Bottleneck:** Over-allocated at `104%` and blocking 3 Iteration `I3` Trade & Payments dependencies (`DEP-01`, `DEP-02`, `DEP-03`) |

---

## 7. Verified REST API Contract & Repository Tree

Interactive OpenAPI / Swagger UI is served at `http://localhost:8000/docs`.

| Method | Route Path | Purpose & Governance Enforcement |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness probe returning active `llm_adapter` and `mock_llm` status |
| `GET` | `/api/overview` | Program metadata, 4 executive KPIs, budget/cost-of-delay, controls, squad summaries, pending gates |
| `GET` | `/api/squads` | Full deterministic squad telemetry, readiness breakdown, Agent 1 KT artifacts, and phase-gate history |
| `POST` | `/api/squads/{squad_id}/kt-ingest` | Ingest `KT_NOTES` (Agent 1), `DEPENDENCY_SLIP`, or `P1_INCIDENT` (`AUTO` classifier supported; `403` for `RISK_AUDIT`) |
| `POST` | `/api/squads/{squad_id}/phase-gate/submit` | Maker (`SITE_HEAD` / `RTE`) submits transition gate; evaluates hard policy (`PENDING_CHECKER` or `BLOCKED_BY_POLICY`) |
| `POST` | `/api/phase-gates/{gate_id}/decide` | Checker (`CSUITE_SPONSOR`) approves/rejects gate; enforces `maker_id != checker_id` (`HTTP 400`) & re-verifies policy (`HTTP 409`) |
| `GET` | `/api/safe/board` | Iterations `I1`–`I5` + `IP` board, Capacity vs. Load %, Flow Metrics, ART Predictability, dependencies, ROAM risks & proposals |
| `PATCH` | `/api/safe/risks/{risk_id}` | Update ROAM status (`RESOLVED`, `OWNED`, `ACCEPTED`, `MITIGATED`) and owner with immutable audit record |
| `POST` | `/api/orchestrator/run` | Execute 4-Agent Stateful Supervisor workflow (server-enforced Kill Switch & Shadow Mode) |
| `GET` | `/api/orchestrator/latest` | Retrieve latest persisted orchestrator run, 6-step trace, and agent outputs |
| `POST` | `/api/simulator/shock` | Run isolated in-memory What-If Shock Simulation (`attrition`, `shared_service_delay`, `p1_incident`; `persisted: false`) |
| `GET` | `/api/briefs/latest` | Retrieve latest CTO, CFO, and VP Operations briefs with validated `[ENTITY_ID \| metric]` citation tags |
| `GET` | `/api/controls` | Read server-persisted `kill_switch` and `shadow_mode` flags with actor/timestamp metadata |
| `POST` | `/api/controls` | Toggle `kill_switch` or `shadow_mode` (`403` for `RISK_AUDIT`; logs `CONTROL_*_ON/OFF` audit events) |
| `GET` | `/api/audit` | Query append-only `audit_events` (`action`, `actor_id`, `entity_id`, `limit`) + live SHA-256 chain verification |
| `GET` | `/api/export/steerco?format=json\|md` | Download complete SteerCo Governance Pack as `JSON` or `Markdown` attachment |
| `POST` | `/api/demo/reset` | Rebuild SQLite tables from `seed_meridian.json`, parse seed KT artifacts, and run bootstrap orchestration |

### Repository Tree

```text
gcc-os-command-center/
├── PRD.md                                  # Product Requirements Document (FR-1..FR-6)
├── ARCHITECTURE.md                         # Consolidated System Architecture Blueprint
├── AGENTS.md                               # Workspace engineering & verification rules
├── README.md                               # Executive portfolio showcase & runbook
├── .gitignore                              # Excludes .venv, node_modules, .next, .next-dev, *.db, .env*
├── docs/
│   └── screenshots/                        # Verified UI showcase captures
│       ├── 01-kt-phase-gates-dark.png
│       ├── 02-safe-art-roam-dark.png
│       ├── 03-shock-simulator-delta.png
│       └── 04-csuite-briefs-light.png
├── backend/
│   ├── requirements.txt                    # FastAPI, Uvicorn, Pydantic v2, HTTPX, Pytest
│   ├── pytest.ini
│   ├── data/
│   │   └── seed_meridian.json              # Project Meridian 6-squad, 3-ART golden dataset
│   ├── app/
│   │   ├── main.py                         # FastAPI control plane & REST endpoints
│   │   ├── config.py                       # Environment configuration (MOCK_LLM=true default)
│   │   ├── models/
│   │   │   └── schemas.py                  # Pydantic v2 request & RBAC contracts
│   │   ├── db/
│   │   │   └── store.py                    # SQLite WAL store + append-only SHA-256 audit ledger
│   │   └── engine/
│   │       ├── deterministic.py            # Decimal readiness, hard phase gates, SAFe 6.0 & shock engine
│   │       ├── agents.py                   # Agents 1-4 + OpenAI/Gemini adapters + numeric_fidelity_ok
│   │       ├── orchestrator.py             # Stateful Supervisor + Kill Switch & Shadow Mode enforcement
│   │       └── exporter.py                 # SteerCo Pack JSON & Markdown generator
│   └── tests/
│       ├── conftest.py
│       ├── test_deterministic.py           # TC-01, TC-02, TC-04, TC-06 pure spine tests
│       ├── test_agents.py                  # TC-05 Watermelon, Agent 1/2/3/4 & numeric_fidelity tests
│       └── test_api.py                     # TC-03, TC-06..TC-10 REST, RBAC & SQLite trigger tests
└── frontend/
    ├── package.json                        # Next.js 15.5, React 19, TypeScript 5, Tailwind CSS v4, Lucide
    ├── next.config.ts                      # PHASE_DEVELOPMENT_SERVER -> .next-dev build isolation
    ├── eslint.config.mjs
    ├── app/
    │   ├── layout.tsx                      # suppressHydrationWarning + pre-paint gcc-os-theme script
    │   ├── globals.css                     # WCAG AA Dark & Light institutional slate design tokens
    │   └── page.tsx                        # Root ErrorBoundary + Workbench mount
    ├── components/
    │   ├── ErrorBoundary.tsx               # Client crash recovery boundary
    │   ├── Workbench.tsx                   # App shell coordinator across SidebarRail, 5 views & 2 drawers
    │   ├── SidebarRail.tsx                 # Fixed left navigation rail, program card & SHA-256 status
    │   ├── TopHeaderBar.tsx                # 56px header bar, Role Switcher & Governance Controls popover
    │   ├── ExecutiveKpiStrip.tsx           # 4-KPI executive strip with target threshold markers
    │   ├── Badges.tsx                      # RAG, Watermelon, Stage, ROAM & SVG ReadinessGauge
    │   ├── TabKtGates.tsx                  # View 1: Master-detail KT checklists, gate matrix & Four-Eyes footer
    │   ├── TabSafeBoard.tsx                # View 2: 100% capacity threshold chart, Iter 1-5+IP & ROAM
    │   ├── TabRiskTrace.tsx                # View 3: Watermelon comparison, DORA 4-hr table & 6-node timeline
    │   ├── TabBriefs.tsx                   # View 4: Editorial C-Suite memo, citation chips & SteerCo exports
    │   ├── TabAudit.tsx                    # View 5: SHA-256 verified institutional audit ledger
    │   ├── ShockSimulatorModal.tsx         # Right-hand What-If Shock Simulator slide-over drawer
    │   └── IngestUpdateModal.tsx           # Right-hand 3-preset operational update slide-over drawer
    └── lib/
        ├── types.ts                        # End-to-end TypeScript domain contracts
        └── api.ts                          # Typed REST client (NEXT_PUBLIC_API_BASE, default :8000)
```

---

## 8. Two-Terminal Local Quick Start & Verification

### Prerequisites
- **Python 3.12+**
- **Node.js 20+** and **npm**

### Terminal 1 — FastAPI Control Plane (`http://localhost:8000`)
```powershell
cd D:\gcc-os-command-center\backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:MOCK_LLM = "true"
uvicorn app.main:app --reload --port 8000
```

### Terminal 2 — Next.js 15 Executive UI (`http://localhost:3000`)
```powershell
cd D:\gcc-os-command-center\frontend
npm install
npm run dev -- --port 3000
```
Open **`http://localhost:3000`** in your browser (`NEXT_PUBLIC_API_BASE` defaults to `http://localhost:8000`).

> **Dev vs. Build Isolation:** `frontend/next.config.ts` inspects `PHASE_DEVELOPMENT_SERVER` so `npm run dev` writes to `.next-dev/` while `npm run build` writes to `.next/`—preventing production builds from ever corrupting a running dev server.

### Mandatory Verification Commands

**1. Backend Governance & Multi-Agent Test Suite (`18 passed`, covering `TC-01`–`TC-10`):**
```powershell
cd D:\gcc-os-command-center\backend
.\.venv\Scripts\python.exe -m pytest -q
```

**2. Frontend TypeScript, ESLint & Production Build Check:**
```powershell
cd D:\gcc-os-command-center\frontend
npm run build
```

---

## 9. Target GCC Balanced Scorecard KPIs & Enterprise Production Topology

### Balanced Scorecard Transformation Targets
| Governance Pillar | Core Metric | Manual GCC Baseline | Target with GCC-OS |
| :--- | :--- | :--- | :--- |
| **Transition Velocity** | `SHADOW` → verified `STEADY_STATE_AUTONOMOUS` | 6–9 months | **3.5–5 months** (`-35%` dual-run burn) |
| **SAFe 6.0 Delivery** | ART Predictability Measure (committed BV) | 62–70% | **80–90%** (`80.3%` Meridian baseline) |
| **Operational Resilience (DORA)** | Undetected "watermelon" squads reaching cutover | 3–4 per PI | **0** (`100%` pre-gate interception) |
| **SteerCo Productivity** | Weekly C-Suite & SteerCo pack preparation effort | 8–12 hrs/week | **< 1.5 hrs/week** (one-click `.md`/`.json`) |
| **Financial Control** | Cost-of-Delay & dual-running variance visibility | Monthly lagging | **Real-time per dependency slip day** |

### Local Portfolio Showcase vs. Tier-1 Bank Production Topology
| Control Plane Layer | Local Portfolio Showcase (This Repo) | Tier-1 Bank Enterprise Deployment |
| :--- | :--- | :--- |
| **Identity & Four-Eyes RBAC** | UI Role View Switcher + server `maker_id != checker_id` & `RISK_AUDIT` `403` guard | Microsoft Entra ID / Okta OIDC JWT claims + PAM hardware-backed Checker sign-off |
| **Telemetry Connectors** | Seeded `seed_meridian.json` + live `+ Ingest Update` modal | Event-driven ingestion from Jira Align, ServiceNow P1/SLA feeds, Control-M, CyberArk & Workday |
| **Persistence & Audit WORM** | SQLite WAL + `BEFORE UPDATE/DELETE` triggers + SHA-256 hash chain | HA PostgreSQL + immutable WORM object lock (S3/Azure) + Splunk/Sentinel SIEM streaming (7-yr DORA retention) |
| **LLM & Model Risk (SR 11-7)** | `MOCK_LLM=true` deterministic mode + optional OpenAI/Gemini with `numeric_fidelity_ok` | Private VPC AI Gateway (Azure OpenAI / Vertex AI) with DLP PII scrubbing, prompt audit logging & SR 11-7 controls |
| **Observability** | Built-in 6-step Agent Collaboration Trace & latency telemetry | OpenTelemetry distributed traces, Prometheus DORA 4-hr breach alerts & PagerDuty routing |

---

## Author

**Sreekanth Yelam** — Banking Transformation & Consulting Leader (Trade Finance, Transaction Banking, GCC Operations & Enterprise AI)  
[LinkedIn](https://www.linkedin.com/in/sreekanth-yelam) · [GitHub](https://github.com/sreekanth477)
