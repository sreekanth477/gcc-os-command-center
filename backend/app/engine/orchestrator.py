"""Stateful Supervisor: sequences Spine -> Agent 1 -> Agent 2 -> Agent 3 (challenge) -> Agent 4 (synthesis).

Server-enforced controls (read from SQLite on every run, never from the request):
  * Kill Switch  -> DETERMINISTIC_ONLY: agents are not executed; only the policy spine runs.
  * Shadow Mode  -> full trace executes but NO persisted mutation (RAG statuses, risks) is applied.
"""
from __future__ import annotations

import json
import math
import re
import time
from pathlib import Path
from typing import Any

from app.db.store import Store, new_id, utcnow
from app.engine import deterministic as D
from app.engine.agents import (BriefSynthesizerAgent, KTRunbookAgent, LLMAdapter, RiskCriticAgent,
                               SafePlannerAgent)

P1_RE = re.compile(r"\bP1\b|\bsev[- ]?1\b|major incident", re.I)
SLIP_RE = re.compile(r"\+?\s?(\d{1,2})\s?(?:d\b|days?\b)", re.I)
DEP_RE = re.compile(r"\bDEP-\d{2}\b", re.I)


class Orchestrator:
    def __init__(self, store: Store, llm: LLMAdapter, seed_path: str) -> None:
        self.store = store
        self.llm = llm
        self.seed_path = seed_path
        self.kt = KTRunbookAgent()
        self.planner = SafePlannerAgent()
        self.critic = RiskCriticAgent()
        self.synth = BriefSynthesizerAgent(llm)

    # ------------------------------------------------------------------ demo lifecycle
    def load_seed(self) -> dict[str, Any]:
        return json.loads(Path(self.seed_path).read_text(encoding="utf-8"))

    def reset_demo(self, actor_id: str = "SYSTEM", actor_role: str = "SYSTEM") -> dict[str, Any]:
        seed = self.load_seed()
        self.store.reset(seed)
        self.store.append_audit(actor_id, actor_role, "DEMO_RESET", "program", "PROGRAM",
                                {"seed": Path(self.seed_path).name, "squads": len(seed["squads"])})
        for s in seed["squads"]:
            art = self.kt.parse(s, s.get("shadowing_notes", ""), source="seed")
            self._save_artifact(s["id"], art)
        run = self.run("SYSTEM", "SYSTEM")
        return {"status": "RESET", "squads": len(seed["squads"]), "bootstrap_run_id": run["run_id"]}

    def _save_artifact(self, squad_id: str, art: dict[str, Any]) -> dict[str, Any]:
        art = {**art, "artifact_id": new_id("KT"), "created_at": utcnow()}
        self.store.save_kt_artifact(art)
        return art

    # ------------------------------------------------------------------ ingest
    @staticmethod
    def detect_update_type(text: str) -> str:
        if P1_RE.search(text):
            return "P1_INCIDENT"
        if re.search(r"slip|delay|slipp", text, re.I) and SLIP_RE.search(text):
            return "DEPENDENCY_SLIP"
        return "KT_NOTES"

    def ingest(self, squad_id: str, text: str, update_type: str, actor_id: str, actor_role: str) -> dict[str, Any]:
        squad = self.store.get_entity("squad", squad_id)
        if squad is None:
            raise KeyError(squad_id)
        controls = self.store.get_controls()
        utype = self.detect_update_type(text) if update_type == "AUTO" else update_type
        before = D.compute_readiness(squad)
        result: dict[str, Any] = {"squad_id": squad_id, "update_type": utype, "readiness_before": before,
                                  "agent_status": "EXECUTED", "applied": True, "changes": []}
        if utype == "KT_NOTES":
            if controls["kill_switch"]:
                result.update(agent_status="SKIPPED_KILL_SWITCH", applied=False,
                              message="Kill Switch active: Agent 1 runbook synthesis disabled; note recorded in audit only.")
            else:
                art = self._save_artifact(squad_id, self.kt.parse(squad, text, source="ingest"))
                eff = art["metric_effect"]
                old_rb, old_sr = squad["runbook_coverage_pct"], squad["shadow_resolution_pct"]
                squad["runbook_coverage_pct"] = D.r1(min(100.0, old_rb + eff["runbook_coverage_pct"]))
                squad["shadow_resolution_pct"] = D.r1(max(0.0, old_sr + eff["shadow_resolution_pct"]))
                self.store.save_entity("squad", squad)
                result["artifact"] = art
                result["changes"] += [f"runbook_coverage_pct {old_rb} -> {squad['runbook_coverage_pct']}",
                                      f"shadow_resolution_pct {old_sr} -> {squad['shadow_resolution_pct']}"]
        elif utype == "P1_INCIDENT":
            squad["open_p1_blockers"] += 1
            squad["telemetry"]["incidents_30d"] += 1
            squad["telemetry"]["sla_pct"] = D.r1(squad["telemetry"]["sla_pct"] - 0.2)
            squad["telemetry"]["dora_classification"]["drill_status"] = "OPEN_ACTION"
            squad.setdefault("open_actions", []).append("P1 incident ingested — DORA classification clock open")
            self.store.save_entity("squad", squad)
            result["changes"] += [f"open_p1_blockers -> {squad['open_p1_blockers']}",
                                  f"sla_pct -> {squad['telemetry']['sla_pct']}", "dora_classification -> OPEN_ACTION"]
        else:  # DEPENDENCY_SLIP
            m = SLIP_RE.search(text)
            days = min(30, int(m.group(1))) if m else 7
            state = self.store.get_state()
            dep_ids = {d.upper() for d in DEP_RE.findall(text)}
            inbound = [d for d in state["dependencies"] if d["status"] != "DONE"
                       and (d["id"] in dep_ids or (not dep_ids and d["to_squad"] == squad_id))]
            if not inbound:
                result.update(applied=False, message=f"No open inbound dependency found for {squad_id}.")
            else:
                dep = inbound[0]
                dep["slip_days"] += days
                dep["status"] = "BLOCKED" if dep["slip_days"] >= 14 else "AT_RISK"
                dep["planned_iteration"] = D.shift_iteration(dep["planned_iteration"], math.ceil(days / 14))
                self.store.save_entity("dependency", dep)
                result["changes"].append(f"{dep['id']} slip_days -> {dep['slip_days']} ({dep['status']}, "
                                         f"planned {dep['planned_iteration']})")
        squad = self.store.get_entity("squad", squad_id)
        result["readiness_after"] = D.compute_readiness(squad)
        self.store.append_audit(actor_id, actor_role, "KT_INGESTED" if utype == "KT_NOTES" else f"UPDATE_INGESTED_{utype}",
                                "squad", squad_id, {"update_type": utype, "chars": len(text),
                                                    "agent_status": result["agent_status"], "changes": result["changes"],
                                                    "readiness": [before, result["readiness_after"]],
                                                    "excerpt": text[:160]})
        return result

    # ------------------------------------------------------------------ supervisor run
    def run(self, actor_id: str, actor_role: str) -> dict[str, Any]:
        controls = self.store.get_controls()
        kill, shadow = controls["kill_switch"], controls["shadow_mode"]
        state = self.store.get_state()
        run_id = new_id("RUN")
        trace: list[dict[str, Any]] = []

        def step(agent_id: str, agent_name: str, fn):
            t0 = time.perf_counter()
            started = utcnow()
            res = fn()
            latency = round((time.perf_counter() - t0) * 1000, 2)
            trace.append({"step": len(trace) + 1, "agent_id": agent_id, "agent_name": agent_name, "status": "COMPLETED",
                          "started_at": started, "latency_ms": latency, "tool_calls": res["tool_calls"],
                          "summary": res["summary"], "challenges": res["challenges"]})
            return res["output"]

        snap = D.snapshot(state, use_computed_rag=True)
        snap["next_pi"] = state["program"].get("next_pi", "next PI")
        step("spine", "Deterministic Policy Spine", lambda: {
            "output": None,
            "tool_calls": ["spine.compute_readiness(*)", "spine.evaluate_gate(*)", "spine.governed_rag(*)",
                           "spine.art_predictability", "spine.budget_metrics"],
            "summary": (f"Snapshot {snap['snapshot_hash']}: avg readiness {D.fmt_num(snap['kpis']['avg_readiness_pct'])}%, "
                        f"ART predictability {D.fmt_num(snap['kpis']['art_predictability_pct'])}%, "
                        f"{snap['kpis']['red_escalations']} governed RED, {snap['kpis']['gate_eligible_count']} gate-eligible."),
            "challenges": []})

        outputs: dict[str, Any] = {}
        if kill:
            for aid, name in ((self.kt.agent_id, self.kt.agent_name), (self.planner.agent_id, self.planner.agent_name),
                              (self.critic.agent_id, self.critic.agent_name), (self.synth.agent_id, self.synth.agent_name)):
                trace.append({"step": len(trace) + 1, "agent_id": aid, "agent_name": name, "status": "SKIPPED_KILL_SWITCH",
                              "started_at": utcnow(), "latency_ms": 0.0, "tool_calls": [],
                              "summary": "Global Kill Switch engaged — agent execution disabled (deterministic-only mode).",
                              "challenges": []})
        else:
            artifacts = self.store.latest_kt_artifacts()

            def _wrap(r):
                return {"output": r.output, "tool_calls": r.tool_calls, "summary": r.summary, "challenges": r.challenges}

            outputs["kt"] = step(self.kt.agent_id, self.kt.agent_name, lambda: _wrap(self.kt.run(snap, artifacts)))
            outputs["safe"] = step(self.planner.agent_id, self.planner.agent_name,
                                   lambda: _wrap(self.planner.run(state, snap)))
            outputs["critic"] = step(self.critic.agent_id, self.critic.agent_name,
                                     lambda: _wrap(self.critic.run(snap, outputs["safe"])))
            outputs["briefs"] = step(self.synth.agent_id, self.synth.agent_name,
                                     lambda: _wrap(self.synth.run(state, snap, outputs["critic"], outputs["safe"])))

        # ---- mutation planning (deterministic) ----
        rag_changes = []
        for s in snap["squads"]:
            gap = D.classify_rag_gap(s["self_rag"], s["computed_rag"])
            if s["computed_rag"] != s["governed_rag"] or bool(s.get("watermelon")) != (gap == "WATERMELON"):
                rag_changes.append({"squad_id": s["id"], "from": s["governed_rag"], "to": s["computed_rag"],
                                    "watermelon": gap == "WATERMELON"})
        new_risks = [] if kill else [r for r in outputs["safe"]["proposed_risks"]
                                     if r["id"] not in {x["id"] for x in state["risks"]}]
        mutations = {"rag_changes": rag_changes, "new_risks": [r["id"] for r in new_risks]}
        applied = False
        if not shadow:
            for ch in rag_changes:
                sq = self.store.get_entity("squad", ch["squad_id"])
                sq["governed_rag"], sq["watermelon"] = ch["to"], ch["watermelon"]
                self.store.save_entity("squad", sq)
                self.store.append_audit(actor_id, actor_role, "RAG_STATUS_CHANGED", "squad", ch["squad_id"],
                                        {**ch, "run_id": run_id})
            for r in new_risks:
                self.store.save_entity("risk", r)
                self.store.append_audit(actor_id, actor_role, "RISK_PROPOSED", "risk", r["id"], {"run_id": run_id, **r})
            applied = True
        trace.append({"step": len(trace) + 1, "agent_id": "supervisor", "agent_name": "Supervisor · Persistence Gate",
                      "status": "SHADOW_NO_MUTATION" if shadow else "COMMITTED", "started_at": utcnow(), "latency_ms": 0.0,
                      "tool_calls": ["store.save_entity(squad.governed_rag)"] if (applied and rag_changes) else [],
                      "summary": (f"Shadow Mode: {len(rag_changes)} RAG change(s) and {len(new_risks)} risk(s) computed "
                                  f"but NOT persisted." if shadow else
                                  f"Committed {len(rag_changes)} RAG change(s) and {len(new_risks)} new risk(s)."),
                      "challenges": []})

        brief = None
        if not kill:
            brief = {"brief_id": new_id("BRF"), "run_id": run_id, "generated_at": utcnow(),
                     "snapshot_hash": snap["snapshot_hash"], "shadow": shadow, "generated_by": self.synth.agent_name,
                     "llm_adapter": self.llm.name, **outputs["briefs"]}
            self.store.save_brief(brief)
        run = {"run_id": run_id, "created_at": utcnow(), "actor_id": actor_id, "actor_role": actor_role,
               "mode": "DETERMINISTIC_ONLY" if kill else "GOVERNED_MULTI_AGENT", "kill_switch": kill,
               "shadow_mode": shadow, "llm_adapter": self.llm.name, "snapshot_hash": snap["snapshot_hash"],
               "agents_executed": 0 if kill else 4, "trace": trace, "outputs": outputs,
               "mutations": mutations, "mutations_applied": applied, "brief_id": brief["brief_id"] if brief else None,
               "total_latency_ms": round(sum(t["latency_ms"] for t in trace), 2)}
        self.store.save_run(run)
        self.store.append_audit(actor_id, actor_role, "ORCHESTRATOR_RUN", "run", run_id,
                                {"mode": run["mode"], "shadow_mode": shadow, "kill_switch": kill,
                                 "rag_changes": len(rag_changes), "mutations_applied": applied,
                                 "snapshot_hash": snap["snapshot_hash"]})
        return run
