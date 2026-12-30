"""SteerCo Pack exporter (JSON + Markdown). Every figure is read from the deterministic snapshot."""
from __future__ import annotations

from typing import Any, Optional

from app.engine import deterministic as D


def build_steerco_pack(state: dict[str, Any], snap: dict[str, Any], brief: Optional[dict[str, Any]],
                       gates: list[dict[str, Any]], run: Optional[dict[str, Any]], chain: dict[str, Any],
                       controls: dict[str, Any], generated_at: str,
                       audit_events: Optional[list[dict[str, Any]]] = None) -> dict[str, Any]:
    critic = ((run or {}).get("outputs") or {}).get("critic") or {}
    return {
        "pack": "GCC-OS SteerCo Pack",
        "generated_at": generated_at,
        "program": {k: state["program"][k] for k in ("name", "pi", "as_of", "hq", "ops_hub", "gcc_sites",
                                                     "current_iteration")},
        "snapshot_hash": snap["snapshot_hash"],
        "controls": {"kill_switch": controls["kill_switch"], "shadow_mode": controls["shadow_mode"]},
        "kpis": snap["kpis"],
        "budget": snap["budget"],
        "predictability": snap["predictability"],
        "squads": [{"id": s["id"], "name": s["name"], "site": s["site"], "art": s["art"], "stage": s["stage"],
                    "self_rag": s["self_rag"], "governed_rag": s["governed_rag"], "readiness_pct": s["readiness_score"],
                    "load_pct": s["load_pct"], "reverse_kt_pass_pct": s["reverse_kt_pass_pct"],
                    "open_p1_blockers": s["open_p1_blockers"], "next_gate": (s["next_gate"] or {}).get("status"),
                    "failed_checks": (s["next_gate"] or {}).get("failed_checks", []),
                    "breach_runway_days": s["breach_runway_days"]} for s in snap["squads"]],
        "dependencies": state["dependencies"],
        "risks": state["risks"],
        "escalations": critic.get("escalations", []),
        "phase_gates": [{k: g[k] for k in ("id", "squad_id", "from_stage", "to_stage", "status", "maker_id", "checker_id",
                                           "created_at", "decided_at")} for g in gates],
        "briefs": (brief or {}).get("briefs"),
        "brief_meta": {k: (brief or {}).get(k) for k in ("brief_id", "run_id", "generated_at", "snapshot_hash", "shadow")},
        "audit_chain": chain,
        "audit_events": audit_events or [],
    }


def to_markdown(pack: dict[str, Any]) -> str:
    F = D.fmt_num
    k = pack["kpis"]
    b = pack["budget"]
    L: list[str] = [
        f"# SteerCo Pack — {pack['program']['name']}",
        "",
        f"*{pack['program']['pi']} · As of {pack['program']['as_of']} · Generated {pack['generated_at']} UTC · "
        f"Snapshot `{pack['snapshot_hash']}` · Audit chain {'VALID' if pack['audit_chain']['valid'] else 'BROKEN'} "
        f"({pack['audit_chain']['length']} events)*",
        "",
        "## Program KPIs",
        "",
        "| KPI | Value |", "|---|---|",
        f"| GCC Maturity | {k['gcc_maturity']['label']} ({F(k['gcc_maturity']['score'])}) |",
        f"| ART Predictability | {F(k['art_predictability_pct'])}% |",
        f"| Avg KT Readiness | {F(k['avg_readiness_pct'])}% |",
        f"| Red / Watermelon escalations | {k['red_escalations']} / {k['watermelon_count']} |",
        f"| FTE onboarded | {k['fte_onboarded']}/{k['fte_planned']} |",
        f"| Budget spent | ${b['spent_to_date_usd']:,} of ${b['quarterly_usd']:,} ({F(b['spent_pct'])}%) |",
        f"| Projected quarter spend | ${b['projected_quarter_spend_usd']:,} ({F(b['projected_variance_pct'])}%) |",
        f"| Cost of delay | ${b['cost_of_delay_total_usd']:,} |",
        "",
        "## Squad Transition Status",
        "",
        "| Squad | Site | Stage | Self | Governed | Readiness | Load | Next gate | Failed checks |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for s in pack["squads"]:
        L.append(f"| {s['id']} {s['name']} | {s['site']} | {s['stage']} | {s['self_rag']} | {s['governed_rag']} | "
                 f"{F(s['readiness_pct'])}% | {F(s['load_pct'])}% | {s['next_gate'] or '—'} | "
                 f"{'; '.join(s['failed_checks']) or '—'} |")
    if pack.get("briefs"):
        for key in ("cto", "cfo", "vp_ops"):
            br = pack["briefs"][key]
            L += ["", f"## {br['persona']} Brief", "", f"**{br['headline']}**", ""]
            for bl in br["bullets"]:
                L.append(f"- {bl['text']} " + " ".join(f"`{c['tag']}`" for c in bl["citations"]))
    L += ["", "## Escalations", ""]
    for e in pack["escalations"] or []:
        L.append(f"- **{e['ticket_id']}** ({e['severity']}) {e['title']} — runway "
                 f"{e['breach_runway_days'] if e['breach_runway_days'] is not None else 'n/a'}d. "
                 f"Options: {'; '.join(e['mitigation_options'])}")
    L += ["", "## ROAM Risk Board", "", "| Risk | Squad | Status | Owner | Severity |", "|---|---|---|---|---|"]
    for r in pack["risks"]:
        L.append(f"| {r['id']} {r['title']} | {r['squad_id']} | {r['roam_status']} | {r['owner']} | {r['severity']} |")
    L += ["", "## Cross-ART Dependencies", "", "| Dep | From → To | Feature | Needed | Planned | Slip | Status |",
          "|---|---|---|---|---|---|---|"]
    for d in pack["dependencies"]:
        L.append(f"| {d['id']} | {d['from_squad']} → {d['to_squad']} | {d['feature']} | {d['needed_iteration']} | "
                 f"{d['planned_iteration']} | +{d['slip_days']}d | {d['status']} |")
    L += ["", "## Phase Gate Decisions", ""]
    if pack["phase_gates"]:
        for g in pack["phase_gates"]:
            L.append(f"- {g['id']} {g['squad_id']} {g['from_stage']} → {g['to_stage']}: **{g['status']}** "
                     f"(maker {g['maker_id']}, checker {g['checker_id'] or '—'})")
    else:
        L.append("- No phase-gate submissions this period.")
    L += ["", "## Recent Immutable Audit Trail", "", "| Timestamp (UTC) | Actor | Action | Entity | Hash |",
          "|---|---|---|---|---|"]
    for ev in (pack.get("audit_events") or [])[:15]:
        L.append(f"| {ev['ts']} | {ev['actor_id']} ({ev['actor_role']}) | {ev['action']} | "
                 f"{ev['entity_id'] or ev['entity_type'] or '—'} | `{ev['hash'][:12]}` |")
    L += ["", f"---", f"Audit chain head: `{pack['audit_chain']['head']}`", ""]
    return "\n".join(L)
