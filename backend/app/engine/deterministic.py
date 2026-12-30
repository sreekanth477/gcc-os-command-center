"""GCC-OS Deterministic Policy Spine — the single source of binding truth.

Every number shown in the UI, every agent claim and every C-suite bullet is derived from the
pure functions in this module. Agents may *read* these results and *propose* actions, but can
never override a policy verdict (phase gates, four-eyes, RAG governance).
"""
from __future__ import annotations

import copy
import hashlib
import json
import math
from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any, Optional

STAGES = ("ONBOARDING", "SHADOW", "REVERSE_SHADOW", "STEADY_STATE_AUTONOMOUS")
NEXT_STAGE = {
    "ONBOARDING": "SHADOW",
    "SHADOW": "REVERSE_SHADOW",
    "REVERSE_SHADOW": "STEADY_STATE_AUTONOMOUS",
}
ITERATIONS = ("I1", "I2", "I3", "I4", "I5", "IP")
RAG_RANK = {"GREEN": 0, "AMBER": 1, "RED": 2}

READINESS_WEIGHTS: dict[str, str] = {  # strings => exact Decimal math, no float drift
    "runbook_coverage_pct": "0.35",
    "reverse_kt_pass_pct": "0.30",
    "shadow_resolution_pct": "0.20",
    "env_readiness_pct": "0.15",
}
READINESS_LABELS = {
    "runbook_coverage_pct": "Runbook coverage",
    "reverse_kt_pass_pct": "Reverse-KT pass rate",
    "shadow_resolution_pct": "Shadow issue resolution",
    "env_readiness_pct": "Environment readiness",
}

# (field, operator, threshold)
GATE_POLICY: dict[tuple[str, str], list[tuple[str, str, Any]]] = {
    ("ONBOARDING", "SHADOW"): [
        ("env_readiness_pct", ">=", 70.0),
        ("fte_onboarded", ">", 0),
    ],
    ("SHADOW", "REVERSE_SHADOW"): [
        ("readiness_score", ">=", 70.0),
        ("runbook_coverage_pct", ">=", 75.0),
    ],
    ("REVERSE_SHADOW", "STEADY_STATE_AUTONOMOUS"): [
        ("readiness_score", ">=", 85.0),
        ("reverse_kt_pass_pct", ">=", 90.0),
        ("open_p1_blockers", "==", 0),
        ("dora_dr_drill_passed", "is", True),
    ],
}

DORA_CLASSIFICATION_LIMIT_MIN = 240  # DORA major-incident initial classification/notification window (4h)
QUARTER_DAYS = 90

MITIGATIONS: dict[str, list[str]] = {
    "LOAD": ["Defer lowest-value uncommitted feature to next PI", "Borrow capacity from an in-ART squad with headroom",
             "Freeze new intake until load <= 100%"],
    "READINESS": ["Run a 2-week focused reverse-KT certification sprint", "Pair each GCC engineer with HQ SME on top-5 runbooks",
                  "Re-baseline cutover date at next SteerCo"],
    "REVERSE_KT": ["Schedule re-certification for failed reverse-KT candidates", "Add HQ SME office hours (IST overlap)"],
    "SLA": ["Hyper-care with HQ on-call overlap for 30 days", "Add synthetic monitoring on breaching flows"],
    "DEP_SLIP": ["Escalate dependency owner at ART Sync / Scrum-of-Scrums", "Negotiate interim stub or feature toggle",
                 "Re-sequence downstream features to later iteration"],
    "P1": ["Change freeze until P1 RCA is closed", "Run DORA incident classification + regulator notification checklist"],
    "STAFFING": ["Fast-track senior hires via contractor bridge", "Extend HQ secondment by one PI"],
    "DORA": ["Schedule 4-hr major-incident classification drill within 10 business days",
             "Publish GCC-owned DORA classification runbook"],
    "BOTTLENECK": ["Stand up a temporary InfoSec surge pod for the blocked iteration",
                   "Sequence shared-service work by downstream cost of delay (WSJF)"],
}


# ----------------------------------------------------------------------------- numerics
def _d(x: Any) -> Decimal:
    return Decimal(str(x))


def r1(x: Any) -> float:
    return float(_d(x).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def fmt_num(x: Any) -> str:
    """68.0 -> '68', 93.9 -> '93.9' (used in evidence citation tags)."""
    v = r1(x)
    return str(int(v)) if v == int(v) else f"{v:.1f}"


# ----------------------------------------------------------------------------- readiness
def compute_readiness(metrics: dict[str, Any]) -> float:
    """0.35*runbook + 0.30*reverse_kt + 0.20*shadow_resolution + 0.15*env, rounded to 1 decimal."""
    total = sum(_d(w) * _d(metrics[k]) for k, w in READINESS_WEIGHTS.items())
    return r1(total)


def readiness_breakdown(metrics: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        {"component": k, "label": READINESS_LABELS[k], "weight": float(w), "value": r1(metrics[k]),
         "contribution": float((_d(w) * _d(metrics[k])).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))}
        for k, w in READINESS_WEIGHTS.items()
    ]


# ----------------------------------------------------------------------------- phase gates
def _gate_metric(squad: dict[str, Any], field: str) -> Any:
    if field == "readiness_score":
        return compute_readiness(squad)
    return squad[field]


def evaluate_gate(squad: dict[str, Any], target_stage: str) -> dict[str, Any]:
    current = squad["stage"]
    base = {"squad_id": squad["id"], "from_stage": current, "to_stage": target_stage}
    rules = GATE_POLICY.get((current, target_stage))
    if rules is None:
        return {**base, "status": "INVALID_TRANSITION", "passed": False, "checks": [],
                "failed_checks": [f"transition {current} -> {target_stage} is not permitted by policy"]}
    checks = []
    for field, op, threshold in rules:
        actual = _gate_metric(squad, field)
        if op == ">=":
            ok = float(actual) >= threshold
            msg = f"{field} {float(actual):.1f}% < {threshold:.1f}%"
        elif op == ">":
            ok = float(actual) > threshold
            msg = f"{field} {actual} <= {threshold}"
        elif op == "==":
            ok = actual == threshold
            msg = f"{field} {actual} > {threshold}"
        else:  # "is"
            ok = bool(actual) is threshold
            msg = f"{field} {bool(actual)} != {threshold}"
        checks.append({"rule": f"{field} {op} {threshold}", "field": field, "operator": op, "threshold": threshold,
                       "actual": actual, "passed": ok, "message": None if ok else msg})
    failed = [c["message"] for c in checks if not c["passed"]]
    return {**base, "status": "ELIGIBLE" if not failed else "BLOCKED_BY_POLICY", "passed": not failed,
            "checks": checks, "failed_checks": failed}


def check_four_eyes(maker_id: str, checker_id: str) -> Optional[str]:
    """Returns a violation message if the same identity attempts maker and checker roles."""
    if maker_id.strip().lower() == checker_id.strip().lower():
        return "Four-eyes violation: checker_id must differ from maker_id"
    return None


# ----------------------------------------------------------------------------- SAFe 6.0
def squad_load(squad: dict[str, Any], features: list[dict[str, Any]]) -> dict[str, Any]:
    pts = sum(f["points"] for f in features if f["squad_id"] == squad["id"])
    cap = squad["capacity_pts"]
    return {"capacity_pts": cap, "load_pts": pts, "load_pct": r1(_d(pts) / _d(cap) * 100) if cap else 0.0}


def team_achievement(objectives: list[dict[str, Any]], squad_id: str) -> Optional[float]:
    """SAFe team PI achievement: min(100, actual BV / planned BV * 100) over COMMITTED objectives only."""
    committed = [o for o in objectives if o["squad_id"] == squad_id and o.get("committed")]
    planned = sum(_d(o["planned_bv"]) for o in committed)
    if planned == 0:
        return None
    return min(100.0, r1(sum(_d(o["actual_bv"]) for o in committed) / planned * 100))


def art_predictability(state: dict[str, Any]) -> dict[str, Any]:
    """ART Predictability Measure = simple average of team achievement scores (committed objectives only)."""
    squads, objectives = state["squads"], state["objectives"]
    teams = {s["id"]: team_achievement(objectives, s["id"]) for s in squads}
    arts = {}
    for art in state["program"]["arts"]:
        scores = [teams[s["id"]] for s in squads if s["art"] == art["id"] and teams[s["id"]] is not None]
        arts[art["id"]] = {"art_id": art["id"], "name": art["name"],
                           "predictability_pct": r1(sum(_d(x) for x in scores) / len(scores)) if scores else None,
                           "teams": [{"squad_id": s["id"], "achievement_pct": teams[s["id"]]}
                                     for s in squads if s["art"] == art["id"]]}
    valid = [v for v in teams.values() if v is not None]
    return {
        "program_pct": r1(sum(_d(x) for x in valid) / len(valid)) if valid else None,
        "arts": arts,
        "teams": teams,
        "committed_objectives": sum(1 for o in objectives if o.get("committed")),
        "excluded_uncommitted": sum(1 for o in objectives if not o.get("committed")),
        "method": "Simple average of team achievement (actual BV / planned BV) across committed PI objectives; "
                  "uncommitted objectives excluded.",
    }


def flow_metrics(squad: dict[str, Any], load_pct: float) -> dict[str, Any]:
    f = squad["flow"]
    return {"flow_velocity": f["velocity"], "flow_time_days": f["flow_time_days"], "flow_load": f["flow_load"],
            "flow_efficiency_pct": f["flow_efficiency_pct"], "capacity_load_pct": load_pct}


def detect_bottlenecks(dependencies: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for d in dependencies:
        if d["status"] != "DONE":
            groups[(d["from_squad"], d["needed_iteration"])].append(d)
    return [
        {"provider": p, "iteration": it, "count": len(ds), "dependency_ids": [d["id"] for d in ds],
         "consumers": sorted({d["to_squad"] for d in ds})}
        for (p, it), ds in sorted(groups.items()) if len(ds) >= 3
    ]


def inbound_slip_days(squad_id: str, dependencies: list[dict[str, Any]]) -> int:
    return max([d["slip_days"] for d in dependencies if d["to_squad"] == squad_id and d["status"] != "DONE"] or [0])


def shift_iteration(it: str, n: int) -> str:
    if n <= 0 or it not in ITERATIONS[:5]:
        return it
    idx = ITERATIONS.index(it) + n
    return ITERATIONS[idx] if idx < 5 else "NEXT_PI"


# ----------------------------------------------------------------------------- RAG governance
def governed_rag(squad: dict[str, Any], *, readiness: float, load_pct: float, inbound_slip: int,
                 is_bottleneck: bool) -> tuple[str, list[dict[str, str]]]:
    """Telemetry-derived (governed) RAG. Self-reported status is never an input."""
    t = squad["telemetry"]
    red: list[dict[str, str]] = []
    amber: list[dict[str, str]] = []
    if readiness < 70:
        red.append({"code": "READINESS", "message": f"Transition readiness {fmt_num(readiness)}% < 70%"})
    elif readiness < 80:
        amber.append({"code": "READINESS", "message": f"Transition readiness {fmt_num(readiness)}% < 80%"})
    if load_pct > 110:
        red.append({"code": "LOAD", "message": f"Capacity load {fmt_num(load_pct)}% > 110%"})
    elif load_pct > 100:
        amber.append({"code": "LOAD", "message": f"Capacity load {fmt_num(load_pct)}% > 100%"})
    if t["sla_pct"] < t["sla_target_pct"] - 0.3:
        red.append({"code": "SLA", "message": f"SLA {t['sla_pct']}% breaches target {t['sla_target_pct']}% by > 0.3pt"})
    elif t["sla_pct"] < t["sla_target_pct"]:
        amber.append({"code": "SLA", "message": f"SLA {t['sla_pct']}% below target {t['sla_target_pct']}%"})
    if squad["open_p1_blockers"] > 0:
        red.append({"code": "P1", "message": f"{squad['open_p1_blockers']} open P1 blocker(s)"})
    if squad["unfilled_senior_roles"] >= 2:
        red.append({"code": "STAFFING", "message": f"{squad['unfilled_senior_roles']} unfilled senior roles"})
    elif squad["unfilled_senior_roles"] == 1:
        amber.append({"code": "STAFFING", "message": "1 unfilled senior role"})
    if squad["stage"] != "SHADOW" and squad["reverse_kt_pass_pct"] < 65:
        red.append({"code": "REVERSE_KT", "message": f"Reverse-KT pass {fmt_num(squad['reverse_kt_pass_pct'])}% < 65%"})
    if inbound_slip >= 14:
        red.append({"code": "DEP_SLIP", "message": f"Inbound dependency slip +{inbound_slip}d >= 14d"})
    elif inbound_slip >= 7:
        amber.append({"code": "DEP_SLIP", "message": f"Inbound dependency slip +{inbound_slip}d >= 7d"})
    dc = t["dora_classification"]
    minutes = dc.get("minutes_to_classify")
    if dc["drill_status"] != "PASS" or (minutes is not None and minutes > DORA_CLASSIFICATION_LIMIT_MIN):
        amber.append({"code": "DORA", "message": f"DORA 4-hr classification drill {dc['drill_status']}"
                                                 + (f" ({minutes} min)" if minutes is not None else "")})
    if is_bottleneck:
        amber.append({"code": "BOTTLENECK", "message": "Shared-service bottleneck for >= 3 downstream dependencies"})
    if red:
        return "RED", red + amber
    if amber:
        return "AMBER", amber
    return "GREEN", []


def classify_rag_gap(self_rag: str, gov_rag: str) -> Optional[str]:
    if self_rag == "GREEN" and gov_rag == "RED":
        return "WATERMELON"
    if RAG_RANK[self_rag] < RAG_RANK[gov_rag]:
        return "OPTIMISM_GAP"
    return None


def breach_runway_days(squad: dict[str, Any], as_of: str, inbound_slip: int) -> Optional[int]:
    if squad["stage"] == "STEADY_STATE_AUTONOMOUS":
        return None
    days = (date.fromisoformat(squad["target_cutover"]) - date.fromisoformat(as_of)).days
    return days - inbound_slip


# ----------------------------------------------------------------------------- program-level
def maturity(avg_readiness: float, steady_share_pct: float, fte_ratio_pct: float) -> dict[str, Any]:
    score = r1(_d("0.4") * _d(avg_readiness) + _d("0.3") * _d(steady_share_pct) + _d("0.3") * _d(fte_ratio_pct))
    levels = [(40, 1, "Establish"), (60, 2, "Stabilize"), (75, 3, "Scale"), (90, 4, "Optimize"), (101, 5, "Innovate")]
    lvl, label = next((lv, lb) for lim, lv, lb in levels if score < lim)
    return {"score": score, "level": lvl, "label": f"L{lvl} {label}",
            "formula": "0.4*avg_readiness + 0.3*steady_state_share + 0.3*fte_onboarded_ratio"}


def budget_metrics(state: dict[str, Any]) -> dict[str, Any]:
    p = state["program"]
    b = p["budget"]
    sq = {s["id"]: s for s in state["squads"]}
    spent, quarterly, elapsed = _d(b["spent_to_date_usd"]), _d(b["quarterly_usd"]), _d(b["quarter_elapsed_pct"])
    projected = spent / (elapsed / 100)
    delays = []
    for d in state["dependencies"]:
        if d["status"] != "DONE" and d["slip_days"] > 0 and d["to_squad"] in sq:
            rate = sq[d["to_squad"]]["dual_run_cost_per_day_usd"]
            delays.append({"dependency_id": d["id"], "squad_id": d["to_squad"], "slip_days": d["slip_days"],
                           "dual_run_cost_per_day_usd": rate, "cost_of_delay_usd": d["slip_days"] * rate})
    dual_run = sum(s["dual_run_cost_per_day_usd"] for s in state["squads"] if s["stage"] != "STEADY_STATE_AUTONOMOUS")
    return {
        "quarterly_usd": int(quarterly), "spent_to_date_usd": int(spent), "spent_pct": r1(spent / quarterly * 100),
        "quarter_elapsed_pct": float(elapsed), "projected_quarter_spend_usd": int(projected.quantize(Decimal("1"))),
        "projected_variance_usd": int((projected - quarterly).quantize(Decimal("1"))),
        "projected_variance_pct": r1((projected - quarterly) / quarterly * 100),
        "cost_of_delay": delays, "cost_of_delay_total_usd": sum(x["cost_of_delay_usd"] for x in delays),
        "dual_run_cost_per_day_usd": dual_run,
    }


def state_hash(state: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(state, sort_keys=True, default=str).encode()).hexdigest()[:12]


def snapshot(state: dict[str, Any], *, use_computed_rag: bool = False) -> dict[str, Any]:
    """Enrich raw persisted state with every deterministic derivation the UI and agents need."""
    program = state["program"]
    deps = state["dependencies"]
    bottlenecks = detect_bottlenecks(deps)
    bottleneck_providers = {b["provider"] for b in bottlenecks}
    pred = art_predictability(state)
    enriched = []
    for s in state["squads"]:
        readiness = compute_readiness(s)
        load = squad_load(s, state["features"])
        slip = inbound_slip_days(s["id"], deps)
        rag, reasons = governed_rag(s, readiness=readiness, load_pct=load["load_pct"], inbound_slip=slip,
                                    is_bottleneck=s["id"] in bottleneck_providers)
        effective_rag = rag if use_computed_rag else s["governed_rag"]
        gap = classify_rag_gap(s["self_rag"], effective_rag)
        watermelon_flagged = gap == "WATERMELON" or (
            s["self_rag"] == "GREEN"
            and (readiness < 70.0 or load["load_pct"] > 100.0 or s["open_p1_blockers"] > 0 or slip >= 7)
        )
        nxt = NEXT_STAGE.get(s["stage"])
        enriched.append({
            **s,
            "readiness_score": readiness,
            "readiness_breakdown": readiness_breakdown(s),
            **load,
            "flow_metrics": flow_metrics(s, load["load_pct"]),
            "inbound_slip_days": slip,
            "is_bottleneck": s["id"] in bottleneck_providers,
            "computed_rag": rag,
            "rag_reasons": reasons,
            "effective_rag": effective_rag,
            "rag_gap": gap,
            "watermelon_flagged": watermelon_flagged,
            "rag_drift": rag != s["governed_rag"],
            "next_stage": nxt,
            "next_gate": evaluate_gate(s, nxt) if nxt else None,
            "team_achievement_pct": pred["teams"].get(s["id"]),
            "breach_runway_days": breach_runway_days(s, program["as_of"], slip),
        })
    n = len(enriched)
    avg_ready = r1(sum(_d(e["readiness_score"]) for e in enriched) / n) if n else 0.0
    steady_share = r1(_d(sum(1 for e in enriched if e["stage"] == "STEADY_STATE_AUTONOMOUS")) / n * 100) if n else 0.0
    fte_onb = sum(s["fte_onboarded"] for s in state["squads"])
    fte_plan = sum(s["fte_planned"] for s in state["squads"])
    fte_ratio = r1(_d(fte_onb) / _d(fte_plan) * 100) if fte_plan else 0.0
    kpis = {
        "gcc_maturity": maturity(avg_ready, steady_share, fte_ratio),
        "art_predictability_pct": pred["program_pct"],
        "avg_readiness_pct": avg_ready,
        "red_escalations": sum(1 for e in enriched if e["effective_rag"] == "RED"),
        "watermelon_count": sum(1 for e in enriched if e["rag_gap"] == "WATERMELON"),
        "amber_count": sum(1 for e in enriched if e["effective_rag"] == "AMBER"),
        "gate_eligible_count": sum(1 for e in enriched if e["next_gate"] and e["next_gate"]["passed"]),
        "steady_state_share_pct": steady_share,
        "fte_onboarded": fte_onb, "fte_planned": fte_plan, "fte_ratio_pct": fte_ratio,
        "overloaded_squads": sum(1 for e in enriched if e["load_pct"] > 100),
    }
    return {"as_of": program["as_of"], "snapshot_hash": state_hash(state), "squads": enriched, "kpis": kpis,
            "predictability": pred, "bottlenecks": bottlenecks, "budget": budget_metrics(state)}


# ----------------------------------------------------------------------------- SAFe board
def build_safe_board(state: dict[str, Any], snap: dict[str, Any]) -> dict[str, Any]:
    sq_by_id = {s["id"]: s for s in snap["squads"]}
    art_of = {s["id"]: s["art"] for s in state["squads"]}
    rows = []
    for s in snap["squads"]:
        per_iter_cap = r1(_d(s["capacity_pts"]) / 5)
        cells = {}
        for it in ITERATIONS:
            feats = [f for f in state["features"] if f["squad_id"] == s["id"] and f["iteration"] == it]
            pts = sum(f["points"] for f in feats)
            cells[it] = {"features": feats, "points": pts,
                         "load_pct": r1(_d(pts) / _d(per_iter_cap) * 100) if it != "IP" and per_iter_cap else None}
        rows.append({"squad_id": s["id"], "name": s["name"], "site": s["site"], "art": s["art"],
                     "per_iteration_capacity_pts": per_iter_cap, "cells": cells})
    deps = []
    for d in state["dependencies"]:
        from_art = art_of.get(d["from_squad"], "HQ")
        to_art = art_of.get(d["to_squad"], "HQ")
        deps.append({**d, "from_label": d.get("from_label") or (sq_by_id[d["from_squad"]]["name"] if d["from_squad"] in sq_by_id else d["from_squad"]),
                     "to_label": sq_by_id[d["to_squad"]]["name"] if d["to_squad"] in sq_by_id else d["to_squad"],
                     "from_art": from_art, "to_art": to_art, "cross_art": from_art != to_art})
    return {
        "pi": state["program"]["pi"], "current_iteration": state["program"]["current_iteration"],
        "iterations": list(ITERATIONS), "rows": rows,
        "capacity_vs_load": [{"squad_id": s["id"], "name": s["name"], "capacity_pts": s["capacity_pts"],
                              "load_pts": s["load_pts"], "load_pct": s["load_pct"],
                              "flow": s["flow_metrics"]} for s in snap["squads"]],
        "predictability": snap["predictability"], "dependencies": deps, "bottlenecks": snap["bottlenecks"],
        "risks": state["risks"],
    }


# ----------------------------------------------------------------------------- what-if simulator
def apply_shocks(state: dict[str, Any], shocks: dict[str, Any]) -> tuple[dict[str, Any], list[str]]:
    """Pure function: returns a NEW mutated deep copy. The persisted baseline is never touched."""
    post = copy.deepcopy(state)
    sq = {s["id"]: s for s in post["squads"]}
    applied: list[str] = []
    att = shocks.get("attrition")
    if att:
        s = sq.get(att["squad_id"])
        if s is None:
            raise KeyError(att["squad_id"])
        n = min(att["ftes"], max(s["fte_onboarded"] - 1, 0))
        ratio = _d(s["fte_onboarded"] - n) / _d(s["fte_onboarded"])
        s["capacity_pts"] = r1(_d(s["capacity_pts"]) * ratio)
        s["reverse_kt_pass_pct"] = r1(_d(s["reverse_kt_pass_pct"]) * ratio)
        s["fte_onboarded"] -= n
        s["unfilled_senior_roles"] += n
        load = sum(f["points"] for f in post["features"] if f["squad_id"] == s["id"])
        cap_factor = min(Decimal(1), _d(s["capacity_pts"]) / _d(load)) if load else Decimal(1)
        for o in post["objectives"]:
            if o["squad_id"] == s["id"] and o["committed"]:
                o["actual_bv"] = r1(_d(o["actual_bv"]) * cap_factor)
        applied.append(f"Attrition: -{n} FTE on {s['id']} (capacity x{float(ratio):.3f}, certified reverse-KT pool x{float(ratio):.3f})")
    delay = shocks.get("shared_service_delay")
    if delay:
        days, prov = delay["days"], delay["provider_squad_id"]
        consumers = set()
        for d in post["dependencies"]:
            if d["from_squad"] == prov and d["status"] != "DONE":
                d["slip_days"] += days
                d["status"] = "BLOCKED" if d["slip_days"] >= 14 else "AT_RISK"
                d["planned_iteration"] = shift_iteration(d["planned_iteration"], math.ceil(days / 14))
                consumers.add(d["to_squad"])
        erosion = max(Decimal(0), Decimal(1) - _d(days) / 100)  # 1% BV erosion per slip day on consumers
        for o in post["objectives"]:
            if o["squad_id"] in consumers and o["committed"]:
                o["actual_bv"] = r1(_d(o["actual_bv"]) * erosion)
        applied.append(f"Shared-service delay: {prov} +{days}d on {len(consumers)} consumer squad(s) {sorted(consumers)}")
    p1 = shocks.get("p1_incident")
    if p1:
        s = sq.get(p1["squad_id"])
        if s is None:
            raise KeyError(p1["squad_id"])
        s["open_p1_blockers"] += 1
        s["telemetry"]["incidents_30d"] += 1
        s["telemetry"]["sla_pct"] = r1(_d(s["telemetry"]["sla_pct"]) - _d("0.4"))
        s["telemetry"]["dora_classification"]["drill_status"] = "OPEN_ACTION"
        applied.append(f"P1 DORA incident on {s['id']} (+1 P1 blocker, SLA -0.4pt, DORA classification clock open)")
    return post, applied


def _delta(metric: str, label: str, base: Any, post: Any, unit: str, higher_is_better: bool) -> dict[str, Any]:
    if base is None or post is None:
        diff = None
    else:
        diff = r1(_d(post) - _d(base))
    direction = "flat"
    if diff:
        direction = "better" if (diff > 0) == higher_is_better else "worse"
    return {"metric": metric, "label": label, "baseline": base, "post": post, "delta": diff, "unit": unit,
            "direction": direction}


def simulate(state: dict[str, Any], shocks: dict[str, Any]) -> dict[str, Any]:
    base = snapshot(state, use_computed_rag=True)
    post_state, applied = apply_shocks(state, shocks)
    post = snapshot(post_state, use_computed_rag=True)
    bk, pk = base["kpis"], post["kpis"]
    kpi_deltas = [
        _delta("gcc_maturity", "GCC Maturity score", bk["gcc_maturity"]["score"], pk["gcc_maturity"]["score"], "pts", True),
        _delta("art_predictability_pct", "ART Predictability", bk["art_predictability_pct"], pk["art_predictability_pct"], "%", True),
        _delta("avg_readiness_pct", "Avg KT Readiness", bk["avg_readiness_pct"], pk["avg_readiness_pct"], "%", True),
        _delta("red_escalations", "Red escalations", bk["red_escalations"], pk["red_escalations"], "", False),
        _delta("gate_eligible_count", "Gate-eligible squads", bk["gate_eligible_count"], pk["gate_eligible_count"], "", True),
        _delta("cost_of_delay_total_usd", "Cost of delay", base["budget"]["cost_of_delay_total_usd"],
               post["budget"]["cost_of_delay_total_usd"], "USD", False),
    ]
    base_sq = {s["id"]: s for s in base["squads"]}
    squad_deltas, recovery = [], []
    for ps in post["squads"]:
        bs = base_sq[ps["id"]]
        b_gate = bs["next_gate"]["status"] if bs["next_gate"] else "N/A"
        p_gate = ps["next_gate"]["status"] if ps["next_gate"] else "N/A"
        changed = (bs["readiness_score"] != ps["readiness_score"] or bs["load_pct"] != ps["load_pct"]
                   or bs["computed_rag"] != ps["computed_rag"] or b_gate != p_gate
                   or bs["team_achievement_pct"] != ps["team_achievement_pct"]
                   or bs["breach_runway_days"] != ps["breach_runway_days"])
        if not changed:
            continue
        squad_deltas.append({
            "squad_id": ps["id"], "name": ps["name"],
            "readiness": [bs["readiness_score"], ps["readiness_score"]],
            "load_pct": [bs["load_pct"], ps["load_pct"]],
            "rag": [bs["computed_rag"], ps["computed_rag"]],
            "gate": [b_gate, p_gate],
            "achievement_pct": [bs["team_achievement_pct"], ps["team_achievement_pct"]],
            "runway_days": [bs["breach_runway_days"], ps["breach_runway_days"]],
            "new_reasons": [r for r in ps["rag_reasons"] if r not in bs["rag_reasons"]],
        })
        if b_gate == "ELIGIBLE" and p_gate != "ELIGIBLE":
            recovery.append(f"Hold {ps['id']} promotion to {ps['next_stage']}: "
                            + "; ".join(ps["next_gate"]["failed_checks"]) + ". Re-submit gate after remediation.")
        if RAG_RANK[ps["computed_rag"]] > RAG_RANK[bs["computed_rag"]]:
            for r in [r for r in ps["rag_reasons"] if r not in bs["rag_reasons"]][:2]:
                recovery.append(f"{ps['id']} ({r['message']}): {MITIGATIONS.get(r['code'], ['Escalate to SteerCo'])[0]}.")
    cod = post["budget"]["cost_of_delay_total_usd"] - base["budget"]["cost_of_delay_total_usd"]
    if cod > 0:
        recovery.append(f"Ring-fence ${cod:,.0f} contingency for incremental dual-running cost of delay.")
    if shocks.get("shared_service_delay"):
        recovery.append(MITIGATIONS["BOTTLENECK"][0] + ".")
    if not recovery:
        recovery.append("No policy-relevant degradation; continue monitoring at next ART Sync.")
    return {"shocks_applied": applied, "baseline_hash": base["snapshot_hash"], "post_hash": post["snapshot_hash"],
            "kpi_deltas": kpi_deltas, "squad_deltas": squad_deltas, "recovery_plan": recovery,
            "baseline_kpis": bk, "post_kpis": pk, "persisted": False}
