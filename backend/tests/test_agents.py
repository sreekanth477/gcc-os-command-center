"""Agent tests: TC-05 Watermelon detection, plus Agent 1 parsing, Agent 3 challenges, Agent 4 citations."""
import re

from app.engine import deterministic as D
from app.engine.agents import (BriefSynthesizerAgent, KTRunbookAgent, LLMAdapter, RiskCriticAgent, SafePlannerAgent,
                               numeric_fidelity_ok)


def _run_all(state):
    snap = D.snapshot(state, use_computed_rag=True)
    snap["next_pi"] = state["program"]["next_pi"]
    planner = SafePlannerAgent().run(state, snap)
    critic = RiskCriticAgent().run(snap, planner.output)
    brief = BriefSynthesizerAgent(LLMAdapter()).run(state, snap, critic.output, planner.output)
    return snap, planner, critic, brief


def test_tc05_watermelon_detected_on_sqd02(seed_state):
    _, _, critic, _ = _run_all(seed_state)
    wm = critic.output["watermelons"]
    assert [w["squad_id"] for w in wm] == ["SQD-02"]
    w = wm[0]
    assert w["self_rag"] == "GREEN" and w["governed_rag"] == "RED" and w["watermelon_flagged"] is True
    assert w["citation"]["tag"] == "[SQD-02 | Readiness: 68% | Load: 114%]"
    codes = {r["code"] for r in w["reasons"]}
    assert {"READINESS", "LOAD", "SLA", "REVERSE_KT", "DEP_SLIP"} <= codes
    assert any(c.startswith("WATERMELON: SQD-02") for c in critic.challenges)
    esc = {e["ticket_id"]: e for e in critic.output["escalations"]}
    assert esc["ESC-SQD-02"]["severity"] == "SEV-1"
    assert esc["ESC-SQD-02"]["breach_runway_days"] == 32 - 14  # cutover 2027-01-31 minus 14d slip
    assert esc["ESC-SQD-02"]["mitigation_options"]
    # SQD-05 is an optimism gap (AMBER self vs RED governed), not a watermelon
    a5 = next(a for a in critic.output["assessments"] if a["squad_id"] == "SQD-05")
    assert a5["gap"] == "OPTIMISM_GAP"
    dora3 = next(d for d in critic.output["dora_readiness"] if d["squad_id"] == "SQD-03")
    assert dora3["ready"] is False and dora3["minutes_to_classify"] == 290


def test_agent3_challenges_agent2_overloading_transfer(seed_state):
    _, planner, critic, _ = _run_all(seed_state)
    props = {p["id"]: p for p in planner.output["proposals"]}
    assert "PRP-SQD-02" in props and props["PRP-SQD-02"]["to_squad"] == "SQD-01"
    review = next(r for r in critic.output["proposal_reviews"] if r["proposal_id"] == "PRP-SQD-02")
    assert review["verdict"] == "CHALLENGED" and "PI-2027-Q1" in review["counter_proposal"]
    assert planner.output["roam_counts"] == {"RESOLVED": 1, "OWNED": 4, "ACCEPTED": 1, "MITIGATED": 1}


def test_agent4_every_bullet_cites_deterministic_state(seed_state):
    snap, _, _, brief = _run_all(seed_state)
    briefs = brief.output["briefs"]
    assert set(briefs) == {"cto", "cfo", "vp_ops"}
    sq = {s["id"]: s for s in snap["squads"]}
    tag_re = re.compile(r"^\[[A-Z0-9-]+( \| [^|\]]+: [^|\]]+)*\]$")
    for persona in briefs.values():
        assert persona["bullets"]
        for b in persona["bullets"]:
            assert b["citations"], b["text"]
            for c in b["citations"]:
                assert tag_re.match(c["tag"]), c["tag"]
                if c["ref_type"] == "squad" and "Readiness" in c["metrics"]:
                    assert c["metrics"]["Readiness"] == f"{D.fmt_num(sq[c['ref_id']]['readiness_score'])}%"
    tags = [c["tag"] for p in briefs.values() for b in p["bullets"] for c in b["citations"]]
    assert "[SQD-02 | Readiness: 68% | Load: 114%]" in tags
    assert brief.output["citation_coverage_pct"] == 100.0


def test_agent1_parses_notes_into_structured_runbook(seed_state):
    sq = next(s for s in seed_state["squads"] if s["id"] == "SQD-02")
    art = KTRunbookAgent().parse(sq, sq["shadowing_notes"])
    assert [s["section"] for s in art["runbook_sections"]] == ["ACCESS_ENV", "DAILY_OPS", "INCIDENT", "CONTROLS", "CHANGE"]
    assert len(art["reverse_kt_questions"]) == 5
    assert art["high_gap_count"] >= 2  # Fedwire cut-off manual, payment incident runbook not yet written
    assert all(g["severity"] in {"HIGH", "MEDIUM"} for g in art["knowledge_gaps"])


def test_numeric_fidelity_guard():
    assert numeric_fidelity_ok("SQD-02 at 114% load", "Clearing squad SQD-02 is running at 114% load")
    assert not numeric_fidelity_ok("SQD-02 at 114% load", "SQD-02 at 120% load")
