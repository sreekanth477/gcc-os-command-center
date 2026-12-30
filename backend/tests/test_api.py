"""API tests: TC-03 Maker-Checker, TC-06 shock isolation, TC-07 Kill Switch, TC-08 Shadow Mode,
TC-09 live KT ingest, TC-10 SteerCo export + demo reset."""


def _squad(client, sid):
    return next(s for s in client.get("/api/squads").json()["squads"] if s["id"] == sid)


def _actions(client):
    return [e["action"] for e in client.get("/api/audit").json()["events"]]


def test_overview_kpis(client):
    r = client.get("/api/overview")
    assert r.status_code == 200
    body = r.json()
    assert body["program"]["short_name"] == "Project Meridian"
    k = body["kpis"]
    assert k["avg_readiness_pct"] == 79.0 and k["red_escalations"] == 2 and k["watermelon_count"] == 1
    assert k["fte_onboarded"] == 37 and k["fte_planned"] == 40
    assert len(body["squads"]) == 6


def test_tc03_maker_checker_four_eyes(client):
    # SQD-02 hard-blocked by policy; stage unchanged
    r = client.post("/api/squads/SQD-02/phase-gate/submit",
                    json={"target_stage": "STEADY_STATE_AUTONOMOUS", "maker_id": "director_hyd"})
    assert r.status_code == 200
    assert r.json()["status"] == "BLOCKED_BY_POLICY"
    assert r.json()["failed_checks"] == ["readiness_score 68.0% < 85.0%", "reverse_kt_pass_pct 62.0% < 90.0%"]
    assert _squad(client, "SQD-02")["stage"] == "REVERSE_SHADOW"
    # Blocked gates can never be approved
    blocked_id = r.json()["gate_id"]
    assert client.post(f"/api/phase-gates/{blocked_id}/decide", json={"checker_id": "vp_toronto"}).status_code == 409

    # SQD-01 passes policy -> pending checker
    r = client.post("/api/squads/SQD-01/phase-gate/submit",
                    json={"target_stage": "STEADY_STATE_AUTONOMOUS", "maker_id": "director_hyd"})
    assert r.json()["status"] == "PENDING_CHECKER"
    gate_id = r.json()["gate_id"]
    # Self-approval -> 400 + audit
    r = client.post(f"/api/phase-gates/{gate_id}/decide", json={"checker_id": "director_hyd"})
    assert r.status_code == 400
    assert r.json()["detail"] == "Four-eyes violation: checker_id must differ from maker_id"
    assert "PHASE_GATE_SELF_APPROVAL_BLOCKED" in _actions(client)
    assert _squad(client, "SQD-01")["stage"] == "REVERSE_SHADOW"
    # Read-only role cannot check
    assert client.post(f"/api/phase-gates/{gate_id}/decide",
                       json={"checker_id": "audit_risk", "checker_role": "RISK_AUDIT"}).status_code == 403
    # Independent checker -> 200 + promotion + immutable audit record
    r = client.post(f"/api/phase-gates/{gate_id}/decide", json={"checker_id": "vp_toronto"})
    assert r.status_code == 200 and r.json()["stage"] == "STEADY_STATE_AUTONOMOUS"
    assert _squad(client, "SQD-01")["stage"] == "STEADY_STATE_AUTONOMOUS"
    assert "PHASE_GATE_APPROVED" in _actions(client)
    audit = client.get("/api/audit").json()
    assert audit["chain"]["valid"] is True


def test_tc06_shock_does_not_touch_persisted_state(client):
    before_squads = client.get("/api/squads").json()["squads"]
    before_board = client.get("/api/safe/board").json()["dependencies"]
    r = client.post("/api/simulator/shock", json={"attrition": {"squad_id": "SQD-02", "ftes": 2},
                                                  "shared_service_delay": {"provider_squad_id": "SQD-06", "days": 21},
                                                  "p1_incident": {"squad_id": "SQD-01"}})
    assert r.status_code == 200
    res = r.json()
    assert res["persisted"] is False and res["baseline_hash"] != res["post_hash"]
    assert any(d["delta"] for d in res["kpi_deltas"])
    assert res["recovery_plan"]
    after_squads = client.get("/api/squads").json()["squads"]
    strip = lambda ss: [{k: v for k, v in s.items() if k not in ("kt_artifact", "gates")} for s in ss]  # noqa: E731
    assert strip(after_squads) == strip(before_squads)
    assert client.get("/api/safe/board").json()["dependencies"] == before_board
    assert "WHAT_IF_SIMULATED" in _actions(client)
    assert client.post("/api/simulator/shock", json={}).status_code == 422


def test_tc07_kill_switch_forces_deterministic_only(client):
    r = client.post("/api/controls", json={"kill_switch": True, "actor_id": "rte_meridian", "actor_role": "RTE"})
    assert r.json()["kill_switch"] is True
    run = client.post("/api/orchestrator/run", json={"actor_id": "rte_meridian", "actor_role": "RTE"}).json()
    assert run["mode"] == "DETERMINISTIC_ONLY" and run["agents_executed"] == 0
    agent_steps = [t for t in run["trace"] if t["agent_id"].startswith("agent_")]
    assert len(agent_steps) == 4 and all(t["status"] == "SKIPPED_KILL_SWITCH" for t in agent_steps)
    assert run["outputs"] == {} and run["brief_id"] is None
    # KT synthesis by Agent 1 is disabled too
    ing = client.post("/api/squads/SQD-03/kt-ingest",
                      json={"text": "Daily batch monitoring runs in Control-M at 02:00 IST.", "update_type": "KT_NOTES"}).json()
    assert ing["agent_status"] == "SKIPPED_KILL_SWITCH" and ing["readiness_after"] == ing["readiness_before"]
    # The request can never override the server-persisted control
    assert "CONTROL_KILL_SWITCH_ON" in _actions(client)
    client.post("/api/controls", json={"kill_switch": False, "actor_id": "rte_meridian", "actor_role": "RTE"})
    run2 = client.post("/api/orchestrator/run").json()
    assert run2["mode"] == "GOVERNED_MULTI_AGENT" and run2["agents_executed"] == 4
    names = [t["agent_id"] for t in run2["trace"]]
    assert names == ["spine", "agent_1_kt_runbook", "agent_2_safe_planner", "agent_3_risk_critic",
                     "agent_4_brief_synth", "supervisor"]
    assert all(t["latency_ms"] >= 0 and isinstance(t["tool_calls"], list) for t in run2["trace"])


def test_tc08_shadow_mode_does_not_mutate_rag(client):
    r = client.post("/api/squads/SQD-04/kt-ingest",
                    json={"text": "P1 incident: onboarding API outage at 09:40 IST, 38 corporate applications stuck.",
                          "actor_id": "director_hyd", "actor_role": "SITE_HEAD"})
    assert r.json()["update_type"] == "P1_INCIDENT"
    assert _squad(client, "SQD-04")["governed_rag"] == "GREEN"
    client.post("/api/controls", json={"shadow_mode": True, "actor_id": "rte_meridian", "actor_role": "RTE"})
    run = client.post("/api/orchestrator/run").json()
    assert run["shadow_mode"] is True and run["mutations_applied"] is False
    assert {"squad_id": "SQD-04", "from": "GREEN", "to": "RED", "watermelon": True} in run["mutations"]["rag_changes"]
    assert run["trace"][-1]["status"] == "SHADOW_NO_MUTATION"
    assert _squad(client, "SQD-04")["governed_rag"] == "GREEN"  # unchanged
    client.post("/api/controls", json={"shadow_mode": False, "actor_id": "rte_meridian", "actor_role": "RTE"})
    run = client.post("/api/orchestrator/run").json()
    assert run["mutations_applied"] is True
    assert _squad(client, "SQD-04")["governed_rag"] == "RED"
    assert "RAG_STATUS_CHANGED" in _actions(client)


def test_tc09_live_kt_ingest_updates_artifacts_and_readiness(client):
    before = _squad(client, "SQD-03")
    notes = ("Shadowed London screening ops for the 02:00 IST list refresh. "
             "Entitlements for the screening UAT were provisioned through CyberArk PAM. "
             "Escalation of a confirmed OFAC hit goes to the MLRO bridge within 60 minutes. "
             "Release of new match rules goes through CAB with model-risk evidence. "
             "The DORA major-incident classification steps are still not documented for GCC on-call.")
    r = client.post("/api/squads/SQD-03/kt-ingest", json={"text": notes, "update_type": "AUTO"})
    assert r.status_code == 200
    body = r.json()
    assert body["update_type"] == "KT_NOTES" and body["agent_status"] == "EXECUTED"
    art = body["artifact"]
    assert len(art["reverse_kt_questions"]) == 5 and len(art["runbook_sections"]) == 5
    assert any(g["severity"] == "HIGH" and "DORA" in g["text"] for g in art["knowledge_gaps"])
    after = _squad(client, "SQD-03")
    assert after["runbook_coverage_pct"] == before["runbook_coverage_pct"] + 6.0  # 4 captured * 1.5
    assert after["shadow_resolution_pct"] == before["shadow_resolution_pct"] - 2.0  # 1 HIGH gap
    assert after["readiness_score"] == body["readiness_after"] and after["readiness_score"] > before["readiness_score"]
    assert after["kt_artifact"]["artifact_id"] == art["artifact_id"]
    assert "KT_INGESTED" in _actions(client)
    # TC-09 explicit check on SQD-05 KT ingest generating runbook sections, reverse-KT questions, and gaps
    r5 = client.post("/api/squads/SQD-05/kt-ingest", json={
        "text": ("Provisioned treasury UAT jump-host access in CyberArk PAM for 5 Bengaluru engineers. "
                 "Daily intraday liquidity extract job runs in Control-M at 05:30 IST. "
                 "Nostro failover escalation path to Toronto L3 is undocumented and tribal knowledge."),
        "update_type": "KT_NOTES",
    })
    assert r5.status_code == 200
    art5 = r5.json()["artifact"]
    assert len(art5["runbook_sections"]) == 5 and len(art5["reverse_kt_questions"]) == 5
    assert len(art5["knowledge_gaps"]) >= 1
    # dependency slip preset
    r = client.post("/api/squads/SQD-05/kt-ingest", json={"text": "Toronto mainframe DEP-04 schema extract will slip a further +7d."})
    assert r.json()["update_type"] == "DEPENDENCY_SLIP"
    dep = next(d for d in client.get("/api/safe/board").json()["dependencies"] if d["id"] == "DEP-04")
    assert dep["slip_days"] == 21
    # read-only role cannot ingest
    assert client.post("/api/squads/SQD-03/kt-ingest",
                       json={"text": "attempted write by auditor", "actor_role": "RISK_AUDIT",
                             "actor_id": "audit_risk"}).status_code == 403


def test_tc10_steerco_export_and_demo_reset(client):
    j = client.get("/api/export/steerco?format=json")
    assert j.status_code == 200 and "attachment" in j.headers["content-disposition"]
    pack = j.json()
    assert pack["kpis"]["avg_readiness_pct"] == 79.0
    assert set(pack["briefs"].keys()) == {"cto", "cfo", "vp_ops"}
    assert pack["audit_chain"]["valid"] is True and len(pack["audit_events"]) >= 1
    md = client.get("/api/export/steerco?format=md")
    assert md.status_code == 200 and md.headers["content-type"].startswith("text/markdown")
    assert "# SteerCo Pack" in md.text and "## Recent Immutable Audit Trail" in md.text
    assert "[SQD-02 | Readiness: 68% | Load: 114%]" in md.text
    # mutate, then reset restores the seed baseline
    gid = client.post("/api/squads/SQD-01/phase-gate/submit",
                      json={"target_stage": "STEADY_STATE_AUTONOMOUS", "maker_id": "director_hyd"}).json()["gate_id"]
    client.post(f"/api/phase-gates/{gid}/decide", json={"checker_id": "vp_toronto"})
    client.patch("/api/safe/risks/RSK-01", json={"roam_status": "MITIGATED", "actor_id": "rte_meridian", "actor_role": "RTE"})
    client.post("/api/controls", json={"kill_switch": True, "actor_id": "rte_meridian", "actor_role": "RTE"})
    assert _squad(client, "SQD-01")["stage"] == "STEADY_STATE_AUTONOMOUS"
    r = client.post("/api/demo/reset")
    assert r.status_code == 200 and r.json()["status"] == "RESET"
    assert _squad(client, "SQD-01")["stage"] == "REVERSE_SHADOW"
    risk = next(x for x in client.get("/api/safe/board").json()["risks"] if x["id"] == "RSK-01")
    assert risk["roam_status"] == "OWNED"
    assert client.get("/api/controls").json()["kill_switch"] is False
    actions = _actions(client)
    assert "DEMO_RESET" in actions and "PHASE_GATE_APPROVED" not in actions
    assert client.get("/api/briefs/latest").json()["brief"]["briefs"]["cto"]["bullets"]


def test_risk_patch_and_audit_immutability(client):
    r = client.patch("/api/safe/risks/RSK-03", json={"roam_status": "MITIGATED", "note": "Contractor bridge signed",
                                                     "actor_id": "rte_treasury", "actor_role": "RTE"})
    assert r.status_code == 200 and r.json()["roam_status"] == "MITIGATED"
    assert client.patch("/api/safe/risks/RSK-03", json={"roam_status": "IGNORED"}).status_code == 422
    import sqlite3
    store = client.app.state.store
    conn = sqlite3.connect(store.db_path)
    try:
        conn.execute("DELETE FROM audit_events")
        raise AssertionError("delete should be blocked")
    except sqlite3.DatabaseError as exc:
        assert "append-only" in str(exc)
    finally:
        conn.close()
