# GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center

A governed, **hybrid multi-agent operating command center** built for banking Global Capability Centers (GCCs) executing 0-to-1 capability transitions, onshore-to-offshore Knowledge Transfer (KT), and multi-continent SAFe 6.0 Agile Release Train (ART) delivery.

GCC-OS pairs a **100% deterministic governance spine** (exact `Decimal` readiness math, hard transition phase gates, four-eyes Maker-Checker enforcement, SAFe 6.0 predictability rules, and a SHA-256 hash-chained SQLite audit ledger) with **four specialized AI agents** that synthesize KT artifacts, map cross-ART dependencies, red-team optimistic "watermelon" status updates, and generate citation-backed executive briefs for the **CTO**, **CFO**, and **VP of Operations**.

> **Local Demo Mode:** Ships ready to run offline with `MOCK_LLM=true` (zero API keys required) and a pluggable OpenAI/Gemini adapter guarded by deterministic numeric fidelity verification (`numeric_fidelity_ok`). See [`PRD.md`](./PRD.md) and [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full specification.

---

## 1. Problem Statement & Regulatory Context

Standing up or scaling a banking GCC across North America, Europe, and India routinely stalls across four operational fault lines:

1. **HQ–GCC Metric Disconnect:** Headquarters evaluates GCCs on cost variance, SLA attainment, and regulatory control health, while local squads track story points and sprint velocity—eroding executive trust even when sprints appear "green."
2. **Unmeasured Knowledge Transfer (KT) Loss:** Runbooks for payments cut-offs, trade finance exceptions, and core batch operations transfer through ad-hoc shadowing calls. Premature onshore exit triggers production incidents and expensive rework.
3. **Cross-Continent SAFe 6.0 Dependency Blind Spots:** Shared-service bottlenecks (InfoSec, Enterprise Architecture, Core Banking sandboxes) and timezone handoffs remain buried inside noisy trackers until they derail Planning Interval (PI) commitments.
4. **Manual, Lagging Steering Committee Prep:** Delivery directors and RTEs lose 8–12 hours weekly reconciling Jira exports, ServiceNow incidents, and staffing trackers into static RAG decks with zero evidence traceability.

### 2026–2027 Banking & Governance Drivers
- **EU DORA (Operational Resilience):** Regulators expect live operational evidence, mapped ICT dependencies, tested exit/portability readiness for intragroup hubs, and strict major-incident classification and notification SLAs (4-hour initial notice / 24-hour awareness, 72-hour intermediate, 1-month final).
- **SAFe 6.0 Outcome Accountability:** Shifts governance from vanity velocity to the **ART Predictability Measure** (committed PI objectives only), **SAFe Flow Metrics**, live **ART Planning Boards**, and enforced **ROAM** (`Resolved`, `Owned`, `Accepted`, `Mitigated`) risk ownership.

---

## 2. Architectural Philosophy & Trust Boundaries

Unlike bounded single-message workflows where a single-agent pipeline is optimal, banking GCC governance spans four genuinely heterogeneous domains (unstructured KT runbooks, graph-like cross-ART dependencies, adversarial telemetry critique, and persona-tailored executive reporting). GCC-OS applies **selective autonomy** with strict trust boundaries:

| Trust Boundary | Owner | Permitted Actions | Hard Prohibition |
| :--- | :--- | :--- | :--- |
| **Deterministic Governance Spine** | `backend/app/engine/deterministic.py` & `store.py` | Computes `Decimal` readiness & SAFe 6.0 math, blocks/permits phase gates, enforces `maker_id != checker_id`, enforces Kill Switch & Shadow Mode, writes hash-chained audit logs | Never delegates state transitions, phase gates, or compliance math to an LLM |
| **4-Agent Reasoning Plane** | `orchestrator.py` & `agents.py` | Reads verified snapshots, extracts runbooks, maps bottlenecks, challenges `GREEN` status reports, drafts citation-backed C-suite briefs | Cannot mutate `squads.stage`, bypass failed gates, or invent uncited numbers |
| **Ephemeral Simulation Sandbox** | `POST /api/simulator/shock` | Deep-copies SQLite state in memory, applies operational shocks, returns Baseline vs. Post-Shock deltas | Zero write access to persisted operational tables (logs 1 audit event only) |

### High-Level System Architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Next.js 15 Executive Command Center (:3000)                  │
│  [Error Boundary] [Dark/Light Theme] [Role Switcher] [Kill Switch | Shadow]  │
│  Tabs: 1. KT & Phase Gates | 2. SAFe 6.0 ART & ROAM | 3. Risk Critic & Trace │
│        4. C-Suite Briefs (CTO / CFO / VP Ops) | 5. Immutable Audit & Export  │
│  Modals: [What-If Shock Simulator]  [+ Ingest Operational Update]            │
└───────────────────────────────────┬──────────────────────────────────────────┘
                                    │ REST / JSON
┌───────────────────────────────────▼──────────────────────────────────────────┐
│                    FastAPI Control Plane (:8000, Pydantic v2)                │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │           DETERMINISTIC GOVERNANCE SPINE (deterministic.py)            │  │
│  │  • Decimal Readiness Scorer   • Hard Phase-Gate Blocker (Maker!=Check) │  │
│  │  • SAFe 6.0 ART Predictability & Flow  • Watermelon & DORA Rule Engine │  │
│  └───────────────────────────────┬────────────────────────────────────────┘  │
│                                  ▼                                           │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │         4-AGENT STATEFUL SUPERVISOR ORCHESTRATOR (orchestrator.py)     │  │
│  │  [Agent 1: KT & Runbook]   +   [Agent 2: SAFe 6.0 Capacity & Dep]      │  │
│  │               \                             /                          │  │
│  │                ▼                           ▼                           │  │
│  │         [Agent 3: Adversarial SLA, DORA & Watermelon Critic]           │  │
│  │                             │                                          │  │
│  │                             ▼                                          │  │
│  │         [Agent 4: CTO / CFO / VP Ops Brief Synthesizer + Citations]    │  │
│  │  (MOCK_LLM=true default | Pluggable OpenAI/Gemini + numeric_fidelity)  │  │
│  └───────────────────────────────┬────────────────────────────────────────┘  │
│                                  ▼                                           │
│   SQLite WAL Store (store.py) — Append-Only Triggers + SHA-256 Hash Chain    │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Deterministic Governance Rules (Non-Negotiable Invariants)

1. **Transition Readiness Score ($R$)** *(computed with Python `Decimal`, rounded to 1 decimal)*:
   $$R = 0.35 \cdot C_{\text{runbook}} + 0.30 \cdot P_{\text{revKT}} + 0.20 \cdot S_{\text{incident}} + 0.15 \cdot E_{\text{access}}$$
2. **Hard Phase-Gate Matrix** (`ONBOARDING` → `SHADOW` → `REVERSE_SHADOW` → `STEADY_STATE_AUTONOMOUS`):
   - `ONBOARDING -> SHADOW`: `env_readiness_pct >= 70` AND `fte_actual > 0`.
   - `SHADOW -> REVERSE_SHADOW`: `readiness_score >= 70.0` AND `runbook_coverage_pct >= 75.0`.
   - `REVERSE_SHADOW -> STEADY_STATE_AUTONOMOUS`: `readiness_score >= 85.0`, `reverse_kt_pass_pct >= 90.0`, `open_p1_blockers == 0`, AND `dora_dr_drill_passed == True`.
   - Any failed check forces `BLOCKED_BY_POLICY` with exact failed criteria listed; AI agents cannot override it.
3. **Four-Eyes Maker-Checker Separation:** Checker approval enforces case-insensitive `maker_id != checker_id`. Self-approval returns `HTTP 400` and logs `PHASE_GATE_SELF_APPROVAL_BLOCKED`.
4. **SAFe 6.0 ART Predictability Measure:** Strictly excludes uncommitted PI objectives (`committed == False`), computing per-squad achievement $\min(100, \frac{\sum \text{actual\_bv}}{\sum \text{planned\_bv}} \times 100)$ averaged across the ART.
5. **Watermelon Detection Trigger:** Automatically flags `watermelon_flagged = True` whenever `self_reported_rag == "GREEN"` while holding `readiness_score < 70.0`, `capacity_load_pct > 100%`, `open_p1_blockers > 0`, or a `CRITICAL` dependency slip `>= 7` days.
6. **Tamper-Evident Audit Ledger:** SQLite WAL mode enforces `BEFORE UPDATE` and `BEFORE DELETE` triggers on `audit_events` plus SHA-256 hash chaining (`prev_hash -> hash`) across every recorded governance event.
7. **Server-Enforced Kill Switch & Shadow Mode:**
   - **Kill Switch (`ON`):** Halts LLM narrative synthesis and forces `DETERMINISTIC_ONLY` execution.
   - **Shadow Mode (`ON`):** Executes and records the full 4-agent collaboration trace (`SHADOW_NO_MUTATION`) without altering live squad RAG statuses or ROAM risks.

---

## 4. Four-Agent Roster & Ephemeral What-If Shock Simulator

| Agent | Role & Scope | Structured Deliverables |
| :--- | :--- | :--- |
| **Agent 1 — KT & Runbook Builder** | Ingests raw shadowing notes or SOP updates for a target squad | 5-section Runbook Checklist, 5 Reverse-KT certification questions, severity-tagged knowledge gaps |
| **Agent 2 — SAFe 6.0 Capacity & Dependency Planner** | Evaluates Iterations 1–5 + IP across continents and ARTs | Overcommit (`>100%`) flags, shared-service bottleneck analysis, load-leveling proposals, ROAM updates |
| **Agent 3 — Adversarial SLA, DORA & Risk Critic** | Red-teams optimistic `GREEN` self-reports against raw telemetry and DORA 4-hr SLA readiness | Watermelon overrides (`GREEN -> RED/AMBER`), breach runway (days), concrete escalation options |
| **Agent 4 — C-Suite Brief Synthesizer** | Generates three aligned briefs from one verified state snapshot | Tabbed **CTO**, **CFO**, and **VP Ops** briefs with verified `[ENTITY_ID \| metric]` citation tags |

### What-If Shock Simulator (`POST /api/simulator/shock`)
Runs in a pure in-memory deep copy (`persisted=false`) so executives can stress-test scenarios without corrupting baseline data:
- **Attrition Shock:** Remove senior FTEs from a squad → recalculates capacity overload, KT drop, and newly blocked phase gates.
- **Shared-Service Delay:** Slip InfoSec or core sandbox milestones by `7–21` days → cascades across downstream ART iterations and estimates Cost-of-Delay ($ USD).
- **P1 DORA Incident Shock:** Diverts 20% iteration capacity to incident triage and tests 4-hour DORA reporting posture.

---

## 5. Seeded Golden Demo Scenario: "Project Meridian"

Pre-loaded on startup (and restorable anytime via **Reset Demo**): **Toronto HQ & London Ops** ramping **Hyderabad & Bengaluru GCC** (**40 planned / 37 onboarded FTEs**, **3 SAFe ARTs**, **PI-2026-Q4**, **$4.8M** quarterly budget).

| Squad ID | Squad & ART | Location | Stage | Self / Gov RAG | Readiness | Built-In Demo Insight |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SQD-01`** | Trade LC Core (`ART-Trade`) | Hyderabad | `REVERSE_SHADOW` | `GREEN` / `GREEN` | **89.0%** | **Gate-Ready:** Passes all hard gates (`P1=0`, `DR=PASS`); ready to demo Maker-Checker promotion |
| **`SQD-02`** | ISO 20022 Clearing (`ART-Payments`) | Hyderabad | `REVERSE_SHADOW` | `GREEN` / `RED` | **68.0%** | **Watermelon Trap:** `Reverse-KT 62%`, `Load 114%`, InfoSec slip — hard-blocked by policy |
| **`SQD-03`** | Sanctions & AML Screening (`ART-FinCrime`) | Bengaluru | `SHADOW` | `AMBER` / `AMBER` | **74.0%** | Meets `REVERSE_SHADOW` KT threshold; carries open DORA 4-hr drill action |
| **`SQD-04`** | Commercial Onboarding API (`ART-Channels`) | Hyderabad | `STEADY_STATE_AUTONOMOUS` | `GREEN` / `GREEN` | **94.0%** | Benchmark GCC 3.0 autonomous squad (`99.7%` SLA, `91%` predictability) |
| **`SQD-05`** | Treasury Liquidity Engine (`ART-Payments`) | Bengaluru | `SHADOW` | `AMBER` / `RED` | **61.0%** | 2 unfilled senior roles + `+14d` Toronto mainframe schema slip |
| **`SQD-06`** | Shared InfoSec & DevSecOps (`Shared`) | Toronto / Hyd | `STEADY_STATE_AUTONOMOUS` | `AMBER` / `AMBER` | **88.0%** | Cross-ART bottleneck blocking 3 downstream Iteration 3 features |

---

## 6. Executive Command Center UI & Role Views

- **Top Governance Bar:** Live KPIs (`GCC Maturity`, `ART Predictability %`, `Avg KT Readiness %`, `RED / Watermelon Escalations`), **Role View Switcher** (`Site Head (Maker)`, `RTE (Maker)`, `C-Suite Sponsor (Checker)`, `Risk & Audit (Read-Only)`), **What-If Shock Simulator**, **`+ Ingest Update`** (3 one-click presets), **Kill Switch**, **Shadow Mode**, **Dark/Light Theme Toggle** (zero hydration mismatch), and **Reset Demo**.
- **5 Workspace Tabs:**
  1. **KT & Phase Gates:** Squad readiness gauges, runbook/reverse-KT checklists, policy gate matrix, and a sticky Maker-Checker approval footer.
  2. **SAFe 6.0 ART & ROAM:** Iterations 1–5 + IP board, Capacity vs. Load visuals, ART Predictability breakdown, cross-ART dependencies, and interactive ROAM risk updates.
  3. **Risk Critic & Agent Trace:** Watermelon alert cards, DORA/SLA escalations, and chronological Agent 1 → 4 collaboration trace.
  4. **C-Suite Briefs:** Tabbed **CTO / CFO / VP Ops** briefs with clickable `[ENTITY_ID | metric]` citations that jump directly to the underlying squad or risk, plus one-click **SteerCo Pack (`.md` / `.json`)** downloads.
  5. **Immutable Audit Trail:** Filterable chronological ledger displaying actor roles, deterministic gate results, and SHA-256 chain verification.

---

## 7. REST API Contract

Interactive OpenAPI docs run locally at `http://localhost:8000/docs`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/overview` | Program snapshot, deterministic KPI rollups, controls, and latest agent run |
| `GET` | `/api/squads` | All squads with computed `Decimal` readiness scores, KT artifacts, and RAG deltas |
| `POST` | `/api/squads/{squad_id}/kt-ingest` | Ingest shadowing notes/SOPs and execute Agent 1 (KT & Runbook Builder) |
| `POST` | `/api/squads/{squad_id}/phase-gate/submit` | Maker submits promotion; runs deterministic hard policy gate evaluation |
| `POST` | `/api/phase-gates/{gate_id}/decide` | Checker approves/rejects promotion (strictly enforces `maker_id != checker_id`) |
| `GET` | `/api/safe/board` | SAFe 6.0 ART Planning Board (Features, Capacity vs. Load, Predictability, Dependencies, ROAM) |
| `PATCH` | `/api/safe/risks/{risk_id}` | Update ROAM status, owner, or mitigation plan with audit logging |
| `POST` | `/api/orchestrator/run` | Execute full 4-Agent orchestration pipeline (with optional live ingest payload) |
| `POST` | `/api/simulator/shock` | Run isolated in-memory What-If Shock Simulation (Baseline vs. Post-Shock deltas) |
| `GET` | `/api/briefs/latest` | Retrieve latest citation-backed CTO, CFO, and VP Ops executive briefs |
| `GET` / `POST` | `/api/controls` | Read or toggle `kill_switch`, `shadow_mode`, and deterministic threshold policies |
| `GET` | `/api/audit` | Retrieve append-only hash-chained audit trail |
| `GET` | `/api/export/steerco?format=json\|md` | Download complete Steering Committee Governance Pack (`JSON` or `Markdown`) |
| `POST` | `/api/demo/reset` | Reset SQLite database and re-seed Project Meridian |

---

## 8. Repository Structure

```text
gcc-os-command-center/
├── PRD.md                           # Full Product Requirements Document
├── ARCHITECTURE.md                  # Consolidated System Architecture Blueprint
├── AGENTS.md                        # Workspace engineering & governance invariants
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── data/seed_meridian.json      # Project Meridian golden fixtures
│   ├── app/
│   │   ├── main.py                  # FastAPI control plane & REST routes
│   │   ├── config.py                # MOCK_LLM, CORS & LLM provider settings
│   │   ├── models/schemas.py        # Pydantic v2 domain & API contracts
│   │   ├── db/store.py              # SQLite WAL store + SHA-256 append-only triggers
│   │   └── engine/
│   │       ├── deterministic.py     # Decimal math, hard phase gates, SAFe 6.0 & shock logic
│   │       ├── agents.py            # 4 specialized agents + numeric_fidelity_ok guard
│   │       ├── orchestrator.py      # Stateful supervisor graph + Kill Switch / Shadow Mode
│   │       └── exporter.py          # SteerCo JSON & Markdown governance pack generator
│   └── tests/                       # 18 pytest tests covering TC-01..TC-10
└── frontend/
    ├── next.config.ts               # Isolated .next-dev dev output via PHASE_DEVELOPMENT_SERVER
    ├── app/                         # App Router layout (zero-hydration theme init), globals.css, page.tsx
    ├── components/                  # Workbench, TopGovernanceBar, 5 Tab views, 2 Modals, ErrorBoundary
    └── lib/                         # Typed FastAPI client & TypeScript contracts
```

---

## 9. Local Setup & Verification

### Prerequisites
- Python 3.12+
- Node.js 18+ & npm

### 1. Start the FastAPI Backend (`:8000`)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:MOCK_LLM = "true"
uvicorn app.main:app --reload --port 8000
```

Run the automated backend verification suite (**18 passed**, covering `TC-01`–`TC-10`):
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```

### 2. Start the Next.js 15 Command Center (`:3000`)
```powershell
cd frontend
npm install
npm run dev -- --port 3000
```

Verify the production build (zero TypeScript/ESLint errors, isolated from `.next-dev`):
```powershell
cd frontend
npm run build
```

Open **`http://localhost:3000`** in your browser (`NEXT_PUBLIC_API_URL` defaults to `http://localhost:8000`).

---

## 10. Target KPIs & Enterprise Bank Production Roadmap

### GCC Balanced Scorecard Impact Targets
| Pillar | KPI | Manual GCC Baseline | Target with GCC-OS |
| :--- | :--- | :--- | :--- |
| **Transition Velocity** | `SHADOW` → verified `STEADY_STATE` | 6–9 months | **3.5–5 months** (-35%) |
| **Delivery & Flow (SAFe 6.0)** | ART Predictability Measure | 62–70% | **80–90%** |
| **Risk & Control (DORA)** | Undetected "watermelon" risks at Go-Live | 3–4 per PI | **0** (100% pre-gate detection) |
| **Governance Efficiency** | Weekly SteerCo & C-Suite prep time | 8–12 hrs/week | **< 1.5 hrs/week** (-85%) |
| **Financial Visibility** | Cost-of-Delay & FTE ramp variance lag | Monthly | **Real-time per PI Iteration** |

### Local Showcase vs. Tier-1 Bank Production Topology
| Layer | Local Showcase (MVP) | Enterprise Bank Production Target |
| :--- | :--- | :--- |
| **Identity & Access** | UI Role Switcher + backend `maker_id != checker_id` | Entra ID / Okta SSO + OIDC JWT + enterprise RBAC |
| **System Connectors** | Seeded `seed_meridian.json` + `+ Ingest` modal | Live API sync from Jira / Jira Align, ServiceNow, Confluence, Workday HRIS, FinOps |
| **Database & Audit** | SQLite (WAL) + SHA-256 hash-chained `audit_events` | HA PostgreSQL + WORM storage / SIEM streaming (Splunk / Sentinel) for 7-year DORA retention |
| **LLM Gateway** | `MOCK_LLM=true` or OpenAI/Gemini adapter | Private AI Gateway (Azure OpenAI / Vertex AI VPC-SC) with PII redaction & token caps |
| **Observability** | Built-in Agent Trace UI & structured logs | OpenTelemetry tracing, Prometheus SLA alerts & SR 11-7 model risk monitoring |

---

## Author

**Sreekanth Yelam** — Banking Transformation & Consulting Leader (Trade Finance, Transaction Banking, GCC Operations & Enterprise AI)  
[LinkedIn](https://www.linkedin.com/in/sreekanth-yelam) · [GitHub](https://github.com/sreekanth477)