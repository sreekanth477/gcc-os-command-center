"""GCC-OS FastAPI application — REST surface over the Deterministic Spine + 4-Agent Orchestrator."""
from __future__ import annotations

from typing import Any, Literal, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse

from app.config import get_settings
from app.db.store import Store, new_id, utcnow
from app.engine import deterministic as D
from app.engine.agents import build_llm
from app.engine.exporter import build_steerco_pack, to_markdown
from app.engine.orchestrator import Orchestrator
from app.models.schemas import (CHECKER_ROLES, MAKER_ROLES, READ_ONLY_ROLES, ControlsUpdate, KTIngestRequest,
                                OrchestratorRunRequest, PhaseGateDecision, PhaseGateSubmit, RiskPatch,
                                ShockRequest)


def create_app(db_path: Optional[str] = None) -> FastAPI:
    settings = get_settings()
    store = Store(db_path or settings.db_path)
    llm = build_llm(settings)
    orch = Orchestrator(store, llm, settings.seed_path)
    if store.is_empty():
        orch.reset_demo()

    app = FastAPI(title="GCC-OS — Banking GCC Transition & SAFe 6.0 Command Center", version="1.0.0")
    app.state.store, app.state.orch = store, orch
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"])

    def guard_mutation(actor_id: str, role: str, action: str, entity_id: str = "") -> None:
        if role in READ_ONLY_ROLES:
            store.append_audit(actor_id, role, "ACCESS_DENIED_READ_ONLY", "action", entity_id, {"attempted": action})
            raise HTTPException(403, f"Role {role} is read-only and cannot perform {action}")

    def squad_or_404(squad_id: str) -> dict[str, Any]:
        sq = store.get_entity("squad", squad_id)
        if sq is None:
            raise HTTPException(404, f"Unknown squad {squad_id}")
        return sq

    @app.exception_handler(KeyError)
    async def _key_error(_: Request, exc: KeyError) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": f"Not found: {exc}"})

    # ------------------------------------------------------------------ read models
    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {"status": "ok", "llm_adapter": llm.name, "mock_llm": settings.mock_llm}

    @app.get("/api/overview")
    def overview() -> dict[str, Any]:
        state = store.get_state()
        snap = D.snapshot(state)
        run = store.latest_run()
        return {
            "program": state["program"], "as_of": snap["as_of"], "snapshot_hash": snap["snapshot_hash"],
            "kpis": snap["kpis"], "budget": snap["budget"], "controls": store.get_controls(),
            "llm": {"adapter": llm.name, "mock": not llm.live},
            "squads": [{k: s[k] for k in ("id", "name", "site", "art", "stage", "self_rag", "governed_rag",
                                          "computed_rag", "rag_gap", "rag_drift", "readiness_score", "load_pct",
                                          "is_bottleneck", "breach_runway_days")} for s in snap["squads"]],
            "latest_run": {k: run[k] for k in ("run_id", "created_at", "mode", "shadow_mode", "kill_switch",
                                               "actor_id")} if run else None,
            "pending_gates": [g for g in store.list_gates() if g["status"] == "PENDING_CHECKER"],
        }

    @app.get("/api/squads")
    def squads() -> dict[str, Any]:
        state = store.get_state()
        snap = D.snapshot(state)
        arts = store.latest_kt_artifacts()
        gates = store.list_gates()
        out = []
        for s in snap["squads"]:
            out.append({**s, "kt_artifact": arts.get(s["id"]),
                        "gates": [g for g in gates if g["squad_id"] == s["id"]]})
        return {"squads": out, "snapshot_hash": snap["snapshot_hash"]}

    # ------------------------------------------------------------------ KT ingest
    @app.post("/api/squads/{squad_id}/kt-ingest")
    def kt_ingest(squad_id: str, req: KTIngestRequest) -> dict[str, Any]:
        squad_or_404(squad_id)
        guard_mutation(req.actor_id, req.actor_role, "kt-ingest", squad_id)
        return orch.ingest(squad_id, req.text, req.update_type, req.actor_id, req.actor_role)

    # ------------------------------------------------------------------ phase gates (Maker-Checker)
    @app.post("/api/squads/{squad_id}/phase-gate/submit")
    def submit_gate(squad_id: str, req: PhaseGateSubmit) -> dict[str, Any]:
        squad = squad_or_404(squad_id)
        guard_mutation(req.maker_id, req.maker_role, "phase-gate submit", squad_id)
        if req.maker_role not in MAKER_ROLES:
            store.append_audit(req.maker_id, req.maker_role, "PHASE_GATE_SUBMIT_DENIED_ROLE", "squad", squad_id, {})
            raise HTTPException(403, f"Role {req.maker_role} cannot act as Maker (allowed: {sorted(MAKER_ROLES)})")
        evaluation = D.evaluate_gate(squad, req.target_stage)
        if evaluation["status"] == "INVALID_TRANSITION":
            store.append_audit(req.maker_id, req.maker_role, "PHASE_GATE_INVALID_TRANSITION", "squad", squad_id, evaluation)
            raise HTTPException(400, evaluation["failed_checks"][0])
        status = "PENDING_CHECKER" if evaluation["passed"] else "BLOCKED_BY_POLICY"
        gate = {"id": new_id("GATE"), "squad_id": squad_id, "from_stage": squad["stage"], "to_stage": req.target_stage,
                "status": status, "maker_id": req.maker_id, "maker_role": req.maker_role, "rationale": req.rationale,
                "evaluation": evaluation, "created_at": utcnow()}
        store.create_gate(gate)
        store.append_audit(req.maker_id, req.maker_role,
                           "PHASE_GATE_SUBMITTED" if evaluation["passed"] else "PHASE_GATE_BLOCKED_BY_POLICY",
                           "phase_gate", gate["id"], {"squad_id": squad_id, "to_stage": req.target_stage,
                                                      "checks": evaluation["checks"],
                                                      "failed_checks": evaluation["failed_checks"]})
        return {"gate_id": gate["id"], "status": status, "squad_id": squad_id, "stage": squad["stage"],
                "failed_checks": evaluation["failed_checks"], "evaluation": evaluation}

    @app.post("/api/phase-gates/{gate_id}/decide")
    def decide_gate(gate_id: str, req: PhaseGateDecision) -> dict[str, Any]:
        gate = store.get_gate(gate_id)
        if gate is None:
            raise HTTPException(404, f"Unknown gate {gate_id}")
        violation = D.check_four_eyes(gate["maker_id"], req.checker_id)
        if violation:
            store.append_audit(req.checker_id, req.checker_role, "PHASE_GATE_SELF_APPROVAL_BLOCKED", "phase_gate", gate_id,
                               {"maker_id": gate["maker_id"], "checker_id": req.checker_id, "squad_id": gate["squad_id"],
                                "rule": "maker_id != checker_id"})
            raise HTTPException(400, violation)
        guard_mutation(req.checker_id, req.checker_role, "phase-gate decision", gate_id)
        if req.checker_role not in CHECKER_ROLES:
            store.append_audit(req.checker_id, req.checker_role, "PHASE_GATE_DECISION_DENIED_ROLE", "phase_gate", gate_id, {})
            raise HTTPException(403, f"Role {req.checker_role} cannot act as Checker (allowed: {sorted(CHECKER_ROLES)})")
        if gate["status"] != "PENDING_CHECKER":
            raise HTTPException(409, f"Gate {gate_id} is {gate['status']}, not PENDING_CHECKER")
        squad = squad_or_404(gate["squad_id"])
        if req.decision == "REJECT":
            store.update_gate(gate_id, status="REJECTED", checker_id=req.checker_id, checker_role=req.checker_role,
                              comment=req.comment, decided_at=utcnow())
            store.append_audit(req.checker_id, req.checker_role, "PHASE_GATE_REJECTED", "phase_gate", gate_id,
                               {"squad_id": squad["id"], "comment": req.comment})
            return {"gate_id": gate_id, "status": "REJECTED", "squad_id": squad["id"], "stage": squad["stage"]}
        # Re-evaluate at decision time: state may have changed since submission. Policy always wins.
        evaluation = D.evaluate_gate(squad, gate["to_stage"])
        if not evaluation["passed"]:
            store.update_gate(gate_id, status="BLOCKED_BY_POLICY", checker_id=req.checker_id,
                              checker_role=req.checker_role, evaluation=evaluation, decided_at=utcnow())
            store.append_audit(req.checker_id, req.checker_role, "PHASE_GATE_BLOCKED_BY_POLICY", "phase_gate", gate_id,
                               {"squad_id": squad["id"], "failed_checks": evaluation["failed_checks"], "at": "decision"})
            raise HTTPException(409, {"status": "BLOCKED_BY_POLICY", "failed_checks": evaluation["failed_checks"]})
        prev = squad["stage"]
        squad["stage"] = gate["to_stage"]
        store.save_entity("squad", squad)
        store.update_gate(gate_id, status="APPROVED", checker_id=req.checker_id, checker_role=req.checker_role,
                          comment=req.comment, evaluation=evaluation, decided_at=utcnow())
        store.append_audit(req.checker_id, req.checker_role, "PHASE_GATE_APPROVED", "phase_gate", gate_id,
                           {"squad_id": squad["id"], "maker_id": gate["maker_id"], "checker_id": req.checker_id,
                            "from_stage": prev, "to_stage": squad["stage"], "checks": evaluation["checks"]})
        return {"gate_id": gate_id, "status": "APPROVED", "squad_id": squad["id"], "stage": squad["stage"],
                "previous_stage": prev}

    # ------------------------------------------------------------------ SAFe
    @app.get("/api/safe/board")
    def safe_board() -> dict[str, Any]:
        state = store.get_state()
        snap = D.snapshot(state)
        board = D.build_safe_board(state, snap)
        run = store.latest_run()
        outs = (run or {}).get("outputs") or {}
        board["proposals"] = (outs.get("safe") or {}).get("proposals", [])
        board["proposal_reviews"] = (outs.get("critic") or {}).get("proposal_reviews", [])
        return board

    @app.patch("/api/safe/risks/{risk_id}")
    def patch_risk(risk_id: str, req: RiskPatch) -> dict[str, Any]:
        risk = store.get_entity("risk", risk_id)
        if risk is None:
            raise HTTPException(404, f"Unknown risk {risk_id}")
        guard_mutation(req.actor_id, req.actor_role, "risk update", risk_id)
        before = {"roam_status": risk["roam_status"], "owner": risk["owner"]}
        risk["roam_status"] = req.roam_status
        if req.owner:
            risk["owner"] = req.owner
        risk.setdefault("history", []).append({"ts": utcnow(), "actor_id": req.actor_id, "from": before["roam_status"],
                                               "to": req.roam_status, "note": req.note})
        store.save_entity("risk", risk)
        store.append_audit(req.actor_id, req.actor_role, "RISK_ROAM_UPDATED", "risk", risk_id,
                           {"before": before, "after": {"roam_status": risk["roam_status"], "owner": risk["owner"]},
                            "note": req.note})
        return risk

    # ------------------------------------------------------------------ orchestrator / simulator / briefs
    @app.post("/api/orchestrator/run")
    def run_orchestrator(req: Optional[OrchestratorRunRequest] = None) -> dict[str, Any]:
        req = req or OrchestratorRunRequest()
        guard_mutation(req.actor_id, req.actor_role, "orchestrator run")
        return orch.run(req.actor_id, req.actor_role)

    @app.get("/api/orchestrator/latest")
    def latest_run() -> dict[str, Any]:
        return {"run": store.latest_run()}

    @app.post("/api/simulator/shock")
    def shock(req: ShockRequest) -> dict[str, Any]:
        state = store.get_state()
        shocks = req.model_dump(exclude={"actor_id", "actor_role"}, exclude_none=True)
        result = D.simulate(state, shocks)
        store.append_audit(req.actor_id, req.actor_role, "WHAT_IF_SIMULATED", "simulator", "",
                           {"shocks": shocks, "baseline_hash": result["baseline_hash"], "post_hash": result["post_hash"],
                            "persisted": False})
        return result

    @app.get("/api/briefs/latest")
    def latest_brief() -> dict[str, Any]:
        return {"brief": store.latest_brief()}

    # ------------------------------------------------------------------ controls
    @app.get("/api/controls")
    def get_controls() -> dict[str, Any]:
        return store.get_controls()

    @app.post("/api/controls")
    def set_controls(req: ControlsUpdate) -> dict[str, Any]:
        guard_mutation(req.actor_id, req.actor_role, "controls update")
        current = store.get_controls()
        for key in ("kill_switch", "shadow_mode"):
            val = getattr(req, key)
            if val is not None and val != current[key]:
                store.set_control(key, val, req.actor_id)
                store.append_audit(req.actor_id, req.actor_role, f"CONTROL_{key.upper()}_{'ON' if val else 'OFF'}",
                                   "control", key, {"from": current[key], "to": val})
        return store.get_controls()

    # ------------------------------------------------------------------ audit / export / reset
    @app.get("/api/audit")
    def audit(action: Optional[str] = None, actor_id: Optional[str] = None, entity_id: Optional[str] = None,
              limit: int = Query(500, ge=1, le=5000)) -> dict[str, Any]:
        return {"events": store.list_audit(action, actor_id, entity_id, limit), "chain": store.verify_chain()}

    @app.get("/api/export/steerco")
    def export_steerco(format: Literal["json", "md"] = "json"):  # noqa: A002
        state = store.get_state()
        snap = D.snapshot(state)
        pack = build_steerco_pack(state, snap, store.latest_brief(), store.list_gates(), store.latest_run(),
                                  store.verify_chain(), store.get_controls(), utcnow(), store.list_audit(limit=50))
        store.append_audit("system", "SYSTEM", "STEERCO_EXPORTED", "export", format, {"snapshot_hash": snap["snapshot_hash"]})
        stamp = state["program"]["as_of"]
        if format == "md":
            return PlainTextResponse(to_markdown(pack), media_type="text/markdown; charset=utf-8",
                                     headers={"Content-Disposition": f'attachment; filename="steerco-pack-{stamp}.md"'})
        return JSONResponse(pack, headers={"Content-Disposition": f'attachment; filename="steerco-pack-{stamp}.json"'})

    @app.post("/api/demo/reset")
    def demo_reset(req: Optional[OrchestratorRunRequest] = None) -> dict[str, Any]:
        req = req or OrchestratorRunRequest(actor_id="demo_operator", actor_role="RTE")
        guard_mutation(req.actor_id, req.actor_role, "demo reset")
        return orch.reset_demo(req.actor_id, req.actor_role)

    return app


app = create_app()
