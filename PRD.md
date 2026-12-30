# Product Requirements Document (PRD) — GCC-OS Command Center

**Product:** GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center
**Program Baseline:** Project Meridian — Global Transaction Banking GCC Ramp (Toronto HQ / London Ops → Hyderabad & Bengaluru GCC)
**Architecture:** Governed Hybrid Multi-Agent Control Plane (Deterministic Policy Spine + 4 Specialized Collaborating Agents)

---

## 1. Executive Summary & Problem Statement

Tier-1 global banks ramping critical Transaction Banking, Payments, Sanctions/AML, and Treasury engineering in India Global Capability Centers (GCCs) encounter four systemic control failures:

1. **HQ–GCC Metric Disconnect:** Local GCC teams report agile velocity and green status cards while HQ sponsors govern cost-of-delay, SLA attainment, and DORA operational resilience.
2. **Unmeasured Knowledge Transfer (KT) Risk:** Shadowing notes live in unstructured chats without objective runbook coverage, reverse-KT certification thresholds, or enforceable phase-gate blocks.
3. **Cross-Continent SAFe 6.0 Dependency Blind Spots:** Shared-service bottlenecks (InfoSec, DevSecOps, HQ Mainframe extracts) silently block Iteration commitments across time zones.
4. **Manual Steering Committee Reporting:** Program directors spend 8–12 hours weekly assembling lagging SteerCo decks with inconsistent numbers across CTO, CFO, and Operations views.

**GCC-OS** eliminates these gaps through a bank-grade control plane where deterministic Python policy code enforces all readiness math, SAFe 6.0 predictability calculations, hard phase-gate transitions, four-eyes Maker-Checker approvals, and server-side Kill Switch / Shadow Mode controls—while four specialized agents collaborate to parse KT notes, balance ART capacity, detect "watermelon" green-washing, and synthesize 100% evidence-cited C-suite briefs.

---

## 2. Functional Requirements

### FR-1: Deterministic Transition Readiness & Hard Phase Gates
- **Readiness Formula:**
  `readiness_score = round(0.35 * runbook_coverage_pct + 0.30 * reverse_kt_pass_pct + 0.20 * shadow_resolution_pct + 0.15 * env_readiness_pct, 1)`
- **Transition Stages:** `ONBOARDING` → `SHADOW` → `REVERSE_SHADOW` → `STEADY_STATE_AUTONOMOUS`.
- **Enforced Policy Matrix:**
  - `ONBOARDING -> SHADOW`: `env_readiness_pct >= 70.0` AND `fte_onboarded > 0`.
  - `SHADOW -> REVERSE_SHADOW`: `readiness_score >= 70.0` AND `runbook_coverage_pct >= 75.0`.
  - `REVERSE_SHADOW -> STEADY_STATE_AUTONOMOUS`: `readiness_score >= 85.0`, `reverse_kt_pass_pct >= 90.0`, `open_p1_blockers == 0`, AND `dora_dr_drill_passed == True`.
- Any unmet invariant returns `BLOCKED_BY_POLICY` with exact failed rules. Agents cannot override policy blocks.

### FR-2: Four-Eyes Maker-Checker Governance
- Maker roles (`SITE_HEAD`, `RTE`) submit eligible phase-gate promotions (`PENDING_CHECKER`).
- Checker role (`CSUITE_SPONSOR`) approves or rejects pending gates.
- Server enforces `maker_id != checker_id` (case-insensitive). Self-approval attempts return `HTTP 400` and record an immutable `PHASE_GATE_SELF_APPROVAL_BLOCKED` audit event.
- Auditor role (`RISK_AUDIT`) is strictly read-only (`HTTP 403` on any mutating endpoint).

### FR-3: SAFe 6.0 ART Planning, Flow Metrics & ROAM Board
- Multi-iteration board across `I1`–`I5` + `IP` for all 6 squads across 3 ARTs (`ART-TP`, `ART-FC`, `ART-CT`).
- **ART Predictability Measure:** Simple average of squad achievement (`min(100, sum(actual_bv)/sum(planned_bv) * 100)`) across **committed** PI objectives only (`committed=False` strictly excluded).
- Per-squad Capacity vs. Load %, SAFe Flow Metrics (Velocity, Flow Time, Flow Load, Flow Efficiency), cross-ART dependency slip tracking, shared-service bottleneck detection (`>= 3` open downstream dependencies in an iteration), and interactive **ROAM** (`RESOLVED`, `OWNED`, `ACCEPTED`, `MITIGATED`) risk board.

### FR-4: 4-Agent Stateful Supervisor & Operational Controls
- **Agent 1 (KT & Runbook Builder):** Transforms raw shadowing notes into a 5-section Runbook Checklist (`ACCESS_ENV`, `DAILY_OPS`, `INCIDENT`, `CONTROLS`, `CHANGE`), 5 Reverse-KT certification questions, and severity-tagged knowledge gaps (`HIGH` / `MEDIUM`), applying deterministic metric deltas (`+1.5pt` runbook coverage per captured procedure up to `+10pt`; `-2.0pt` shadow resolution per `HIGH` gap up to `-8pt`).
- **Agent 2 (SAFe 6.0 Capacity & Dependency Planner):** Identifies overloaded squads (`>100%`) and shared-service bottlenecks, generates capacity transfer/sequencing proposals, and proposes new ROAM risks.
- **Agent 3 (Adversarial SLA, DORA & Go-Live Risk Critic):** Challenges self-reported `GREEN` squads against raw telemetry (Watermelon Detector), audits DORA 4-hour (`<= 240 min`) major-incident classification readiness, challenges unsafe Agent 2 transfers, and issues `SEV-1`/`SEV-2` escalations with cutover breach runway (days).
- **Agent 4 (C-Suite Executive Brief Synthesizer):** Generates tailored **CTO**, **CFO**, and **VP of Operations** briefs from the same snapshot hash with machine-readable Evidence Citation Tags (`[SQD-02 | Readiness: 68% | Load: 114%]`) on 100% of bullets.
- **Global Kill Switch:** Persisted in SQLite; forces `DETERMINISTIC_ONLY` mode and skips all 4 agents.
- **Shadow Mode:** Persisted in SQLite; runs the full 4-agent collaboration trace without mutating persisted squad RAG statuses or ROAM risks.

### FR-5: Isolated What-If Shock Simulator
- Simulates Attrition (`-N` FTEs), Shared-Service Delay (`+7..21d`), and P1 DORA Incident shocks on an in-memory deep copy (`persisted: false`), returning Baseline vs. Post-Shock KPI deltas, squad gate impact, and a concrete recovery plan without altering SQLite operational state.

### FR-6: Immutable Hash-Chained Audit Ledger & SteerCo Pack Export
- Append-only SQLite `audit_events` table protected by `BEFORE UPDATE` and `BEFORE DELETE` triggers plus SHA-256 hash chaining (`prev_hash` → `hash`).
- One-click SteerCo Pack export (`GET /api/export/steerco?format=json|md`) containing program KPIs, squad gates, all 3 C-suite briefs, escalations, ROAM risks, dependencies, and verified audit trail.
