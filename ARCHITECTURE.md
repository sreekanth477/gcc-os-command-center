# GCC-OS — Consolidated PRD & System Architecture Blueprint

| Attribute | Specification |
| :--- | :--- |
| **Product Name** | **GCC-OS** — Banking GCC Transition & SAFe 6.0 Command Center |
| **Version / Scope** | v1.0 MVP — Local-Runnable Portfolio Showcase |
| **Author** | Sreekanth Yelam |
| **Target Repository** | `sreekanth477/gcc-os-command-center` |
| **Architecture Pattern** | Governed Hybrid Multi-Agent (Deterministic Policy Spine + 4 Specialized Agents) |
| **Stack** | Python 3.12 · FastAPI · Pydantic v2 · LangGraph (`>=1.3`) / Typed StateGraph · SQLite · Next.js 15 · TypeScript · Tailwind CSS |

---

## 1. Problem Statement & Core Objective

Global banks transitioning capabilities from North America/Europe headquarters to India Global Capability Centers (GCCs) fail across four recurring gaps:
1. **HQ–GCC Metric Disconnect:** HQ tracks cost, SLA attainment, and DORA/regulatory control health while local squads optimize for sprint velocity.
2. **Unmeasured Knowledge Transfer (KT):** Ad-hoc shadowing without objective exit gates triggers post-handoff production incidents.
3. **Cross-Continent SAFe 6.0 Blind Spots:** Hidden dependencies and shared-service bottlenecks (InfoSec, Architecture, Core Sandboxes) derail Planning Interval (PI) commitments.
4. **Manual SteerCo Prep:** Leaders spend 8–12 hours/week compiling lagging RAG decks instead of running proactive risk mitigation.

**GCC-OS** combines a **Deterministic Governance Spine** with **4 Specialized Collaborating Agents** to unify KT transition gates, SAFe 6.0 ART planning, adversarial "watermelon" risk detection, What-If shock simulation, and citation-backed C-suite briefs (**CTO**, **CFO**, **VP Ops**).

---

## 2. Trust Boundaries & Governance Invariants

| Layer | Owner | Allowed Authority | Hard Prohibition |
| :--- | :--- | :--- | :--- |
| **Deterministic Governance Spine** | `backend/app/engine/deterministic.py` & `store.py` | Readiness math, SAFe 6.0 predictability, phase-gate blocks, `maker_id != checker_id`, Kill Switch & Shadow Mode, SQLite writes | Never delegates state transitions or compliance formulas to an LLM |
| **4-Agent Reasoning Plane** | `orchestrator.py` & `agents.py` | Synthesizes KT notes, maps dependencies, challenges green statuses, drafts cited C-suite briefs | Cannot mutate `squads.stage`, bypass failed gates, or invent uncited numbers |
| **Shock Simulation Sandbox** | `POST /api/simulator/shock` | Deep-copies SQLite state in memory, applies shocks, returns baseline vs. post-shock deltas | Zero write access to operational SQLite tables (logs 1 audit event only) |

---

## 3. High-Level Architecture

```text
[Next.js 15 UI :3000] (Error Boundary | Dark/Light | Role Switcher | 5 Tabs | 2 Modals)
         │ REST / JSON
         ▼
[FastAPI Control Plane :8000] (Pydantic v2 | CORS | Kill Switch & Shadow Interceptor)
    ├──> [Deterministic Spine: deterministic.py]
    │       • Readiness Formula   • Hard Phase Gates   • SAFe 6.0 Predictability
    │       • Four-Eyes Check     • Watermelon Pre-Triggers
    │
    └──> [4-Agent Stateful Orchestrator: orchestrator.py + agents.py]
            Agent 1 (KT & Runbook) + Agent 2 (SAFe Capacity & Dependency)
                         └──> Agent 3 (Adversarial SLA/DORA Risk Critic)
                                       └──> Agent 4 (CTO / CFO / VP Ops Briefs)
            [LLM Adapter: MOCK_LLM=true (default) | OpenAI | Gemini]
         │
         ▼
[SQLite WAL Persistence: store.py] + [SteerCo Pack Exporter: exporter.py (JSON/MD)]
```

---

## 4. Deterministic Formulas & Hard Policy Rules

### 4.1 Transition Readiness Score ($R$)
$$R = \text{round}\big(0.35 \cdot C_{\text{runbook}} + 0.30 \cdot P_{\text{revKT}} + 0.20 \cdot S_{\text{incident}} + 0.15 \cdot E_{\text{access}},\; 1\big)$$

### 4.2 Hard Phase-Gate Matrix
Stages: `ONBOARDING` → `SHADOW` → `REVERSE_SHADOW` → `STEADY_STATE_AUTONOMOUS`.
* `ONBOARDING -> SHADOW`: `env_readiness_pct >= 70` AND `fte_actual > 0`.
* `SHADOW -> REVERSE_SHADOW`: `readiness_score >= 70.0` AND `runbook_coverage_pct >= 75.0`.
* `REVERSE_SHADOW -> STEADY_STATE_AUTONOMOUS`: `readiness_score >= min_steady_state_readiness` (default `85.0`), `reverse_kt_pass_pct >= 90.0`, `open_p1_blockers == 0`, AND `dora_dr_drill_passed == True`.
* Failing any condition returns `status = "BLOCKED_BY_POLICY"` with exact failed checks.
* **Four-Eyes Approval:** `POST /api/phase-gates/{gate_id}/decide` rejects `checker_id == maker_id` with `HTTP 400` and logs `PHASE_GATE_SELF_APPROVAL_BLOCKED`.

### 4.3 SAFe 6.0 ART Predictability & Watermelon Detection
* **ART Predictability Measure:** Excludes all features where `committed == False`. Computes per-squad achievement $\min(100, \frac{\sum \text{actual\_bv}}{\sum \text{planned\_bv}} \times 100)$ and averages across squads in the ART.
* **Watermelon Trigger:** Flags `watermelon_flagged = True` when `self_reported_rag == "GREEN"` AND any of: `readiness_score < 70.0`, `capacity_load_pct > max_capacity_threshold_pct` (default `100%`), `open_p1_blockers > 0`, or a linked `CRITICAL` dependency has `slip_days >= 7`.

---

## 5. Four-Agent Orchestration Contracts

| Agent | Role & Scope | Structured Outputs |
| :--- | :--- | :--- |
| **Agent 1: KT & Runbook Builder** | Parses raw shadowing notes/SOP updates for a squad | 5-section Runbook Checklist, 5 Reverse-KT questions, severity-tagged knowledge gaps |
| **Agent 2: SAFe 6.0 Capacity & Dependency Planner** | Maps Iterations 1–5 + IP across continents; detects overcommit (`>100%`) & shared-service bottlenecks | Load-leveling proposals, critical-path alerts, ROAM (`RESOLVED`/`OWNED`/`ACCEPTED`/`MITIGATED`) risk updates |
| **Agent 3: Adversarial SLA, DORA & Risk Critic** | Red-teams self-reported `GREEN` squads against telemetry & DORA 4-hr incident notification readiness | Watermelon overrides (`GREEN -> AMBER/RED`), breach runway (days), concrete escalation options |
| **Agent 4: C-Suite Executive Brief Synthesizer** | Produces 3 aligned persona briefs from the same verified state snapshot | **CTO**, **CFO**, and **VP Ops** briefs with validated `[ENTITY_ID \| metric]` citation tags |

* **Kill Switch (`kill_switch=True`):** Skips LLM calls, executes deterministic checks only (`execution_mode="DETERMINISTIC_ONLY"`).
* **Shadow Mode (`shadow_mode=True`):** Runs and logs full 4-agent trace without mutating persisted squad RAG statuses or live ROAM risks.

---

## 6. Seeded Golden Demo Scenario: "Project Meridian"

Toronto HQ & London Ops ramping **Hyderabad & Bengaluru GCC** (**40 planned / 37 onboarded FTEs**, **3 SAFe ARTs**, **PI-2026-Q4**, **$4.8M** quarterly budget):

| Squad ID | Squad & ART | Location | Stage | Self / Gov RAG | Readiness | Key Demo Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SQD-01` | Trade LC Core (ART-Trade) | Hyderabad | `REVERSE_SHADOW` | `GREEN` / `GREEN` | `89%` | Passes all policy gates (`P1=0`, `DR=PASS`); ready for Maker-Checker promotion |
| `SQD-02` | ISO 20022 Clearing (ART-Payments) | Hyderabad | `REVERSE_SHADOW` | `GREEN` / `RED` | `68%` | **Watermelon Trap:** `Reverse-KT 62%`, `Load 114%`, InfoSec slip; policy-blocked |
| `SQD-03` | Sanctions & AML Screening (ART-FinCrime) | Bengaluru | `SHADOW` | `AMBER` / `AMBER` | `74%` | Meets `REVERSE_SHADOW` KT threshold; open DORA 4-hr drill action |
| `SQD-04` | Commercial Onboarding API (ART-Channels) | Hyderabad | `STEADY_STATE_AUTONOMOUS` | `GREEN` / `GREEN` | `94%` | Benchmark autonomous squad (`99.7%` SLA, `91%` predictability) |
| `SQD-05` | Treasury Liquidity Engine (ART-Payments) | Bengaluru | `SHADOW` | `AMBER` / `RED` | `61%` | 2 unfilled senior roles + `+14d` Toronto mainframe schema slip |
| `SQD-06` | Shared InfoSec & DevSecOps (Shared) | Toronto / Hyd | `STEADY_STATE_AUTONOMOUS` | `AMBER` / `AMBER` | `88%` | Cross-ART bottleneck blocking 3 Iteration-3 features |

---

## 7. REST API Contract & SQLite Tables

### Endpoints (`http://localhost:8000`)
* `GET /api/overview` · `GET /api/squads` · `GET /api/safe/board` · `GET /api/briefs/latest` · `GET /api/audit`
* `POST /api/squads/{squad_id}/kt-ingest`
* `POST /api/squads/{squad_id}/phase-gate/submit` · `POST /api/phase-gates/{gate_id}/decide`
* `PATCH /api/safe/risks/{risk_id}`
* `POST /api/orchestrator/run` · `POST /api/simulator/shock`
* `GET|POST /api/controls` · `GET /api/export/steerco?format=json|md` · `POST /api/demo/reset`

### SQLite Tables (WAL Mode, Foreign Keys ON)
`program_snapshots`, `squads`, `pi_features`, `dependencies`, `roam_risks`, `phase_gate_requests`, `agent_runs`, `governance_controls`, and append-only `audit_events`.

---

## 8. Frontend Workbench Layout (`http://localhost:3000`)

* **Top Governance Bar:** Program badge, 4 KPI pills (Maturity, ART Predictability %, Avg KT Readiness %, Active Red/Watermelon Escalations), **Role Switcher** (`Site Head` / `RTE` / `C-Suite Sponsor` / `Risk & Audit`), **What-If Shock Simulator**, **`+ Ingest Update`**, **Kill Switch**, **Shadow Mode**, **Theme Toggle**, **Reset Demo**.
* **5 Workspace Tabs:**
  1. **KT & Phase Gates** (squad sidebar, readiness gauge, runbook/reverse-KT lists, gate matrix, **Sticky Maker-Checker Footer**).
  2. **SAFe 6.0 ART & ROAM** (Iterations 1–5 + IP board, Capacity vs. Load chart, ART Predictability, dependencies, interactive ROAM board).
  3. **Risk Critic & Agent Trace** (Watermelon alert cards, DORA/SLA escalations, Agent 1 → 4 chronological trace).
  4. **C-Suite Briefs** (tabbed CTO / CFO / VP Ops briefs with clickable Evidence Citations + JSON/MD SteerCo download).
  5. **Immutable Audit Trail** (chronological filterable ledger).

---

## 9. Mandatory Verification Suite (`TC-01` – `TC-10`)

* `TC-01` Deterministic Readiness Formula recalculates exact weighted score (`89.0%` on `SQD-01`).
* `TC-02` Phase-Gate Hard Block rejects `SQD-02` promotion with `BLOCKED_BY_POLICY` and exact failed rules.
* `TC-03` Maker-Checker rejects `maker_id == checker_id` (`HTTP 400`); distinct `checker_id` promotes `SQD-01` and logs audit event.
* `TC-04` SAFe 6.0 ART Predictability strictly excludes `committed=False` features.
* `TC-05` Agent 3 flags `SQD-02` as `watermelon_flagged=True` and escalates `GREEN -> RED`.
* `TC-06` What-If Shock Simulator (`-2 FTEs`, `+14d` delay, or P1 DORA event) returns deltas without mutating SQLite baseline.
* `TC-07` Kill Switch forces `DETERMINISTIC_ONLY` orchestrator mode and logs audit event.
* `TC-08` Shadow Mode runs full 4-agent trace without mutating persisted squad RAG statuses.
* `TC-09` Live KT Ingest on `SQD-05` generates runbook sections, reverse-KT questions, and gaps.
* `TC-10` SteerCo export (`json` & `md`) includes all 3 briefs + audit trail; `/api/demo/reset` restores baseline cleanly.