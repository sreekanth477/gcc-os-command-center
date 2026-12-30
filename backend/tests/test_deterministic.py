"""Deterministic spine tests: TC-01 readiness, TC-02 hard policy gates, TC-04 SAFe predictability, TC-06 shock purity."""
import copy

from app.engine import deterministic as D


def _sq(state, sid):
    return next(s for s in state["squads"] if s["id"] == sid)


def test_tc01_readiness_formula_exact(seed_state):
    expected = {"SQD-01": 89.0, "SQD-02": 68.0, "SQD-03": 74.0, "SQD-04": 94.0, "SQD-05": 61.0, "SQD-06": 88.0}
    for sid, exp in expected.items():
        assert D.compute_readiness(_sq(seed_state, sid)) == exp, sid
    # explicit formula check with arbitrary inputs: 0.35*80 + 0.30*70 + 0.20*60 + 0.15*50 = 68.5
    assert D.compute_readiness({"runbook_coverage_pct": 80, "reverse_kt_pass_pct": 70,
                                "shadow_resolution_pct": 60, "env_readiness_pct": 50}) == 68.5
    # rounding to 1 decimal (half-up): 0.35*33.33 + 0.30*0 + 0 + 0 = 11.6655 -> 11.7
    assert D.compute_readiness({"runbook_coverage_pct": 33.33, "reverse_kt_pass_pct": 0,
                                "shadow_resolution_pct": 0, "env_readiness_pct": 0}) == 11.7
    bd = D.readiness_breakdown(_sq(seed_state, "SQD-01"))
    assert [b["weight"] for b in bd] == [0.35, 0.30, 0.20, 0.15]
    assert round(sum(b["contribution"] for b in bd), 1) == 89.0


def test_tc02_hard_policy_gate_blocks_and_passes(seed_state):
    sqd02 = _sq(seed_state, "SQD-02")
    ev = D.evaluate_gate(sqd02, "STEADY_STATE_AUTONOMOUS")
    assert ev["status"] == "BLOCKED_BY_POLICY"
    assert ev["failed_checks"] == ["readiness_score 68.0% < 85.0%", "reverse_kt_pass_pct 62.0% < 90.0%"]
    ok = D.evaluate_gate(_sq(seed_state, "SQD-01"), "STEADY_STATE_AUTONOMOUS")
    assert ok["status"] == "ELIGIBLE" and ok["failed_checks"] == [] and len(ok["checks"]) == 4
    # P1 + DORA rules
    s = copy.deepcopy(_sq(seed_state, "SQD-01"))
    s["open_p1_blockers"], s["dora_dr_drill_passed"] = 1, False
    ev = D.evaluate_gate(s, "STEADY_STATE_AUTONOMOUS")
    assert ev["failed_checks"] == ["open_p1_blockers 1 > 0", "dora_dr_drill_passed False != True"]
    # SHADOW -> REVERSE_SHADOW thresholds
    assert D.evaluate_gate(_sq(seed_state, "SQD-03"), "REVERSE_SHADOW")["status"] == "ELIGIBLE"
    ev5 = D.evaluate_gate(_sq(seed_state, "SQD-05"), "REVERSE_SHADOW")
    assert ev5["failed_checks"] == ["readiness_score 61.0% < 70.0%", "runbook_coverage_pct 64.0% < 75.0%"]
    # ONBOARDING -> SHADOW thresholds
    onb = {"id": "SQD-X", "stage": "ONBOARDING", "env_readiness_pct": 72, "fte_onboarded": 3,
           "runbook_coverage_pct": 20, "reverse_kt_pass_pct": 10, "shadow_resolution_pct": 10}
    assert D.evaluate_gate(onb, "SHADOW")["status"] == "ELIGIBLE"
    onb_fail = {**onb, "env_readiness_pct": 60, "fte_onboarded": 0}
    assert D.evaluate_gate(onb_fail, "SHADOW")["failed_checks"] == [
        "env_readiness_pct 60.0% < 70.0%",
        "fte_onboarded 0 <= 0",
    ]
    # stage skipping is never permitted
    assert D.evaluate_gate(_sq(seed_state, "SQD-03"), "STEADY_STATE_AUTONOMOUS")["status"] == "INVALID_TRANSITION"
    assert D.check_four_eyes("director_hyd", "Director_HYD ") is not None
    assert D.check_four_eyes("director_hyd", "vp_toronto") is None


def test_tc04_safe_predictability_excludes_uncommitted(seed_state):
    pred = D.art_predictability(seed_state)
    assert pred["teams"]["SQD-04"] == 91.0  # (9.0 + 9.2) / (10 + 10); uncommitted 2/8 excluded
    assert pred["teams"]["SQD-02"] == 68.3
    assert pred["excluded_uncommitted"] == 3
    # program = simple average of team scores
    teams = [93.9, 68.3, 80.0, 91.0, 62.2, 86.3]
    assert pred["program_pct"] == D.r1(sum(teams) / 6)
    assert pred["arts"]["ART-CT"]["predictability_pct"] == D.r1((91.0 + 62.2) / 2)
    # adding a wildly-missed UNCOMMITTED objective must not move the measure
    st = copy.deepcopy(seed_state)
    st["objectives"].append({"id": "X", "squad_id": "SQD-04", "title": "stretch", "committed": False,
                             "planned_bv": 50, "actual_bv": 0})
    assert D.art_predictability(st)["teams"]["SQD-04"] == 91.0
    # whereas a committed one does
    st["objectives"][-1]["committed"] = True
    assert D.art_predictability(st)["teams"]["SQD-04"] < 91.0
    # over-delivery on committed BV caps team achievement at 100.0%
    st_cap = copy.deepcopy(seed_state)
    for o in st_cap["objectives"]:
        if o["squad_id"] == "SQD-04" and o["committed"]:
            o["actual_bv"] = o["planned_bv"] * 1.3
    assert D.art_predictability(st_cap)["teams"]["SQD-04"] == 100.0
    # capacity vs load and flow
    load = D.squad_load(_sq(seed_state, "SQD-02"), seed_state["features"])
    assert load == {"capacity_pts": 50, "load_pts": 57, "load_pct": 114.0}
    snap = D.snapshot(seed_state)
    assert snap["bottlenecks"][0]["provider"] == "SQD-06" and snap["bottlenecks"][0]["count"] == 3
    s6 = next(s for s in snap["squads"] if s["id"] == "SQD-06")
    assert s6["flow_metrics"]["capacity_load_pct"] == 104.0


def test_tc06_shock_is_pure_function(seed_state):
    before = copy.deepcopy(seed_state)
    res = D.simulate(seed_state, {"attrition": {"squad_id": "SQD-02", "ftes": 2},
                                  "shared_service_delay": {"provider_squad_id": "SQD-06", "days": 14},
                                  "p1_incident": {"squad_id": "SQD-01"}})
    assert seed_state == before, "simulate() must never mutate the baseline"
    assert res["persisted"] is False
    deltas = {d["metric"]: d for d in res["kpi_deltas"]}
    assert deltas["gate_eligible_count"]["delta"] < 0  # SQD-01 loses eligibility
    assert deltas["cost_of_delay_total_usd"]["delta"] > 0
    sqd01 = next(s for s in res["squad_deltas"] if s["squad_id"] == "SQD-01")
    assert sqd01["gate"] == ["ELIGIBLE", "BLOCKED_BY_POLICY"]
    assert any("Hold SQD-01" in r for r in res["recovery_plan"])


def test_governed_rag_matches_seed(seed_state):
    snap = D.snapshot(seed_state)
    for s in snap["squads"]:
        assert s["computed_rag"] == s["governed_rag"], (s["id"], s["rag_reasons"])
    k = snap["kpis"]
    assert k["avg_readiness_pct"] == 79.0 and k["red_escalations"] == 2 and k["watermelon_count"] == 1
