"""The four specialized GCC-OS agents + pluggable LLM adapter.

Design contract:
  * Agents consume the deterministic snapshot and return structured, citation-bearing outputs.
  * Agents never mutate persisted state directly; the Orchestrator decides what may be persisted
    (and refuses under Shadow Mode / Kill Switch).
  * In MOCK_LLM mode (default) every agent is fully deterministic and offline.
  * With a live LLM, only free-text headlines are polished, guarded by a numeric-fidelity check
    so the model can never introduce a number that is not present in deterministic state.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any, Optional

import httpx

from app.config import Settings
from app.engine import deterministic as D

# ============================================================================ LLM adapter


class LLMAdapter:
    name = "mock"
    live = False

    def polish(self, persona: str, text: str) -> tuple[str, str]:
        """Return (text, status). Mock adapter is the identity function."""
        return text, "mock"


class _LiveLLM(LLMAdapter):
    live = True

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def _complete(self, prompt: str) -> str:  # pragma: no cover - network
        raise NotImplementedError

    def polish(self, persona: str, text: str) -> tuple[str, str]:  # pragma: no cover - network
        prompt = (f"Rewrite this executive headline for a bank {persona} in <= 40 words. Keep every number exactly; "
                  f"do not add any new number, fact or name.\n\n{text}")
        try:
            out = self._complete(prompt).strip()
        except Exception as exc:  # noqa: BLE001
            return text, f"fallback:{type(exc).__name__}"
        if not out or not numeric_fidelity_ok(text, out):
            return text, "fallback:numeric_fidelity_guard"
        return out, "live"


class OpenAILLM(_LiveLLM):  # pragma: no cover - network
    name = "openai"

    def _complete(self, prompt: str) -> str:
        r = httpx.post("https://api.openai.com/v1/chat/completions", timeout=self.settings.llm_timeout_s,
                       headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
                       json={"model": self.settings.openai_model, "temperature": 0,
                             "messages": [{"role": "user", "content": prompt}]})
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


class GeminiLLM(_LiveLLM):  # pragma: no cover - network
    name = "gemini"

    def _complete(self, prompt: str) -> str:
        url = (f"https://generativelanguage.googleapis.com/v1beta/models/{self.settings.gemini_model}:generateContent")
        r = httpx.post(url, timeout=self.settings.llm_timeout_s, headers={"x-goog-api-key": self.settings.gemini_api_key},
                       json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0}})
        r.raise_for_status()
        return r.json()["candidates"][0]["content"]["parts"][0]["text"]


def build_llm(settings: Settings) -> LLMAdapter:
    if settings.mock_llm:
        return LLMAdapter()
    if settings.llm_provider == "gemini" and settings.gemini_api_key:
        return GeminiLLM(settings)
    if settings.llm_provider == "openai" and settings.openai_api_key:
        return OpenAILLM(settings)
    return LLMAdapter()  # no key => safe deterministic fallback


_NUM = re.compile(r"\d+(?:[.,]\d+)?")


def numeric_fidelity_ok(source: str, candidate: str) -> bool:
    """Every number in the candidate must already appear in the deterministic source text."""
    src = set(_NUM.findall(source))
    return all(n in src for n in _NUM.findall(candidate))


# ============================================================================ shared result type


@dataclass
class AgentResult:
    agent_id: str
    agent_name: str
    output: dict[str, Any]
    summary: str
    tool_calls: list[str] = field(default_factory=list)
    challenges: list[str] = field(default_factory=list)


def citation(ref_type: str, ref_id: str, **metrics: Any) -> dict[str, Any]:
    parts = [ref_id] + [f"{k}: {v}" for k, v in metrics.items()]
    return {"tag": "[" + " | ".join(parts) + "]", "ref_type": ref_type, "ref_id": ref_id, "metrics": metrics}


# ============================================================================ Agent 1 — KT & Runbook Builder

RUNBOOK_SECTIONS: list[tuple[str, str, list[str]]] = [
    ("ACCESS_ENV", "Access & Environment",
     ["access", "entitlement", "vpn", "environment", "credential", "sandbox", "jump host", "firewall", "citrix", "pam",
      "cyberark", "uat", "provision"]),
    ("DAILY_OPS", "Daily Operations & Batch",
     ["batch", "eod", "end of day", "schedule", "job", "cut-off", "cutoff", "reconcil", "queue", "monitor", "daily",
      "control-m", "ingest", "dashboard", "position", "extract"]),
    ("INCIDENT", "Incident & Escalation",
     ["incident", "p1", "p2", "escalat", "outage", "on-call", "pager", "sev", "dora", "rollback", "failover", "bridge",
      "mlro"]),
    ("CONTROLS", "Controls & Compliance",
     ["control", "audit", "sox", "sanction", "aml", "maker", "checker", "four-eyes", "approval", "regulat", "evidence",
      "ofac", "lcr", "haircut", "golden copy"]),
    ("CHANGE", "Change & Release",
     ["release", "deploy", "change", "cab", "pipeline", "patch", "schema", "migration", "cutover", "config", "sast",
      "dast", "remediation"]),
]
GAP_MARKERS = ["not documented", "undocumented", "unknown", "tribal", "only one", "manual", "tbd", "missing",
               "workaround", "single point", "no runbook", "ad hoc", "ad-hoc", "verbal", "depends on one", "not yet",
               "pending"]
HIGH_MARKERS = ["p1", "outage", "sanction", "payment", "regulat", "dora", "fedwire", "swift", "settlement", "liquidity",
                "data loss", "ofac", "lcr", "cut-off", "mainframe", "incident"]
_SENT_SPLIT = re.compile(r"(?<=[.!?;])\s+|\n+")


class KTRunbookAgent:
    agent_id = "agent_1_kt_runbook"
    agent_name = "Agent 1 · KT & Runbook Builder"

    @staticmethod
    def _section(sentence: str) -> str:
        low = sentence.lower()
        scores = [(sum(low.count(k) for k in kws), i, code) for i, (code, _t, kws) in enumerate(RUNBOOK_SECTIONS)]
        best = max(scores, key=lambda x: (x[0], -x[1]))
        return best[2] if best[0] > 0 else "DAILY_OPS"

    def parse(self, squad: dict[str, Any], text: str, source: str = "ingest") -> dict[str, Any]:
        sentences = [s.strip(" -•\t") for s in _SENT_SPLIT.split(text) if len(s.strip()) >= 12]
        titles = {c: t for c, t, _ in RUNBOOK_SECTIONS}
        checklist: list[dict[str, Any]] = []
        gaps: list[dict[str, Any]] = []
        for sent in sentences:
            low = sent.lower()
            sec = self._section(sent)
            is_gap = any(m in low for m in GAP_MARKERS)
            item_id = f"{squad['id']}-RB-{len(checklist) + 1:02d}"
            checklist.append({"id": item_id, "section": sec, "section_title": titles[sec], "text": sent,
                              "status": "GAP" if is_gap else "CAPTURED", "source": source})
            if is_gap:
                sev = "HIGH" if any(m in low for m in HIGH_MARKERS) else "MEDIUM"
                gaps.append({"id": f"{squad['id']}-GAP-{len(gaps) + 1:02d}", "severity": sev, "section": sec,
                             "section_title": titles[sec], "text": sent, "linked_item": item_id,
                             "recommended_action": ("Record HQ SME walkthrough and convert to signed-off runbook step "
                                                    "before next phase gate" if sev == "HIGH"
                                                    else "Document procedure and add to reverse-KT question bank")})
        for code, title, _ in RUNBOOK_SECTIONS:
            if not any(c["section"] == code for c in checklist):
                item_id = f"{squad['id']}-RB-{len(checklist) + 1:02d}"
                checklist.append({"id": item_id, "section": code, "section_title": title,
                                  "text": f"No {title.lower()} procedure captured yet — schedule a shadowing session",
                                  "status": "MISSING", "source": "agent_1"})
                gaps.append({"id": f"{squad['id']}-GAP-{len(gaps) + 1:02d}", "severity": "MEDIUM", "section": code,
                             "section_title": title, "text": f"Section '{title}' has zero captured procedures",
                             "linked_item": item_id, "recommended_action": "Schedule targeted shadowing with HQ SME"})
        questions = []
        for code, title, _ in RUNBOOK_SECTIONS:
            captured = [c for c in checklist if c["section"] == code and c["status"] == "CAPTURED"]
            target = captured[0] if captured else next(c for c in checklist if c["section"] == code)
            snippet = target["text"] if len(target["text"]) <= 140 else target["text"][:137] + "..."
            if captured:
                q = (f"Without HQ assistance, execute and explain: \"{snippet}\". What evidence proves success, and "
                     f"what is your escalation path if it fails?")
                crit = "Performs the step unaided, cites evidence artefact and correct escalation contact"
            else:
                q = (f"Gap closure ({title}): \"{snippet}\". How will the GCC squad operate this independently, and "
                     f"who signs off the runbook?")
                crit = "Presents a documented, HQ-signed-off procedure with named owner"
            questions.append({"id": f"{squad['id']}-RKT-{len(questions) + 1}", "section": code, "section_title": title,
                              "question": q, "pass_criteria": crit, "linked_item": target["id"]})
        captured_n = sum(1 for c in checklist if c["status"] == "CAPTURED")
        high_n = sum(1 for g in gaps if g["severity"] == "HIGH")
        sections = [{"section": c, "title": t,
                     "captured": sum(1 for x in checklist if x["section"] == c and x["status"] == "CAPTURED"),
                     "gaps": sum(1 for x in checklist if x["section"] == c and x["status"] != "CAPTURED")}
                    for c, t, _ in RUNBOOK_SECTIONS]
        return {
            "squad_id": squad["id"], "source": source, "sentences_parsed": len(sentences),
            "runbook_sections": sections, "runbook_checklist": checklist, "reverse_kt_questions": questions,
            "knowledge_gaps": gaps, "captured_count": captured_n, "high_gap_count": high_n,
            # Deterministic metric effect rule (documented in PRD): +1.5pt coverage per captured procedure (cap +10),
            # -2pt shadow-resolution per HIGH gap (cap -8).
            "metric_effect": {"runbook_coverage_pct": min(10.0, 1.5 * captured_n),
                              "shadow_resolution_pct": -min(8.0, 2.0 * high_n)},
        }

    def run(self, snap: dict[str, Any], artifacts: dict[str, dict[str, Any]]) -> AgentResult:
        rows, tool_calls, challenges = [], ["store.latest_kt_artifacts"], []
        for s in snap["squads"]:
            art = artifacts.get(s["id"])
            if art is None:
                art = self.parse(s, s.get("shadowing_notes", ""), source="seed")
                tool_calls.append(f"kt.parse({s['id']})")
            high = [g for g in art["knowledge_gaps"] if g["severity"] == "HIGH"]
            rows.append({"squad_id": s["id"], "runbook_coverage_pct": s["runbook_coverage_pct"],
                         "reverse_kt_pass_pct": s["reverse_kt_pass_pct"], "captured": art["captured_count"],
                         "high_gaps": len(high), "top_gap": high[0]["text"] if high else None})
            if s["stage"] != "SHADOW" and high:
                challenges.append(f"{s['id']} is in {s['stage']} with {len(high)} HIGH knowledge gap(s): "
                                  f"\"{high[0]['text'][:90]}\"")
        tool_calls.append("spine.readiness_breakdown(*)")
        total_high = sum(r["high_gaps"] for r in rows)
        return AgentResult(self.agent_id, self.agent_name, {"squads": rows, "total_high_gaps": total_high},
                           f"Assessed runbooks for {len(rows)} squads; {total_high} HIGH-severity knowledge gaps open.",
                           tool_calls, challenges)


# ============================================================================ Agent 2 — SAFe 6.0 Capacity & Dependency Planner


class SafePlannerAgent:
    agent_id = "agent_2_safe_planner"
    agent_name = "Agent 2 · SAFe 6.0 Capacity & Dependency Planner"

    def run(self, state: dict[str, Any], snap: dict[str, Any]) -> AgentResult:
        board = D.build_safe_board(state, snap)
        tool_calls = ["spine.build_safe_board", "spine.art_predictability", "spine.detect_bottlenecks"]
        sq = {s["id"]: s for s in snap["squads"]}
        overloaded = [s for s in snap["squads"] if s["load_pct"] > 100]
        dep_feature_ids = {f["id"] for f in state["features"] if f.get("depends_on")}
        provided_titles = {d["feature"] for d in state["dependencies"]}
        proposals = []
        for s in sorted(overloaded, key=lambda x: -x["load_pct"]):
            movable = [f for f in state["features"] if f["squad_id"] == s["id"] and f["status"] == "PLANNED"
                       and f["id"] not in dep_feature_ids and f["title"] not in provided_titles]
            if not movable:
                continue
            feat = max(movable, key=lambda f: (f["points"], f["id"]))
            peers = [p for p in snap["squads"] if p["art"] == s["art"] and p["id"] != s["id"]]
            if peers:
                recv = max(peers, key=lambda p: (p["capacity_pts"] - p["load_pts"], p["id"]))
                post_pct = D.r1(D._d(recv["load_pts"] + feat["points"]) / D._d(recv["capacity_pts"]) * 100)
                proposals.append({"id": f"PRP-{s['id']}", "type": "TRANSFER", "from_squad": s["id"],
                                  "to_squad": recv["id"], "feature_id": feat["id"], "feature": feat["title"],
                                  "points": feat["points"],
                                  "from_load_post_pct": D.r1(D._d(s["load_pts"] - feat["points"]) / D._d(s["capacity_pts"]) * 100),
                                  "to_load_post_pct": post_pct,
                                  "rationale": f"{s['id']} at {D.fmt_num(s['load_pct'])}% load; {recv['id']} has the most "
                                               f"in-ART headroom ({recv['capacity_pts'] - recv['load_pts']} pts)."})
        for b in snap["bottlenecks"]:
            proposals.append({"id": f"PRP-SEQ-{b['provider']}-{b['iteration']}", "type": "SEQUENCE",
                              "from_squad": b["provider"], "to_squad": None, "feature_id": None,
                              "feature": f"{b['count']} shared-service deliverables in {b['iteration']}",
                              "points": None, "from_load_post_pct": None, "to_load_post_pct": None,
                              "rationale": f"Sequence {', '.join(b['dependency_ids'])} by downstream cost of delay; "
                                           f"BLOCKED items first."})
        open_risk_squads = {r["squad_id"] for r in state["risks"] if r["roam_status"] != "RESOLVED"}
        proposed_risks = []
        for s in overloaded:
            if s["id"] not in open_risk_squads:
                proposed_risks.append({"id": f"RSK-AUTO-{s['id']}", "title": f"{s['name']} over-allocated at "
                                       f"{D.fmt_num(s['load_pct'])}% for {state['program']['pi']}", "squad_id": s["id"],
                                       "roam_status": "OWNED", "owner": "RTE (auto-proposed by Agent 2)",
                                       "severity": "HIGH" if s["load_pct"] > 110 else "MEDIUM", "source": "agent_2"})
        for b in snap["bottlenecks"]:
            if b["provider"] in sq and b["provider"] not in open_risk_squads:
                proposed_risks.append({"id": f"RSK-AUTO-BN-{b['provider']}", "title": f"{sq[b['provider']]['name']} "
                                       f"bottleneck: {b['count']} dependencies in {b['iteration']}",
                                       "squad_id": b["provider"], "roam_status": "OWNED",
                                       "owner": "RTE (auto-proposed by Agent 2)", "severity": "HIGH", "source": "agent_2"})
        cross = [d for d in board["dependencies"] if d["cross_art"] and d["status"] != "DONE"]
        roam_counts = {k: sum(1 for r in state["risks"] if r["roam_status"] == k)
                       for k in ("RESOLVED", "OWNED", "ACCEPTED", "MITIGATED")}
        summary = (f"{len(overloaded)} overloaded squad(s) (>100%), {len(snap['bottlenecks'])} shared-service "
                   f"bottleneck(s), {len(cross)} open cross-ART dependencies; {len(proposals)} rebalancing proposal(s).")
        return AgentResult(self.agent_id, self.agent_name, {
            "overloaded": [{"squad_id": s["id"], "load_pct": s["load_pct"]} for s in overloaded],
            "bottlenecks": snap["bottlenecks"], "open_cross_art_dependencies": [d["id"] for d in cross],
            "proposals": proposals, "proposed_risks": proposed_risks, "roam_counts": roam_counts,
            "predictability": snap["predictability"]}, summary, tool_calls, [])


# ============================================================================ Agent 3 — Adversarial SLA, DORA & Go-Live Risk Critic


class RiskCriticAgent:
    agent_id = "agent_3_risk_critic"
    agent_name = "Agent 3 · Adversarial SLA, DORA & Go-Live Risk Critic"

    def run(self, snap: dict[str, Any], planner_output: dict[str, Any]) -> AgentResult:
        tool_calls = ["spine.governed_rag(*)", "spine.classify_rag_gap(*)", "spine.breach_runway_days(*)"]
        challenges: list[str] = []
        assessments, watermelons, escalations, dora = [], [], [], []
        sq = {s["id"]: s for s in snap["squads"]}
        for s in snap["squads"]:
            gap = D.classify_rag_gap(s["self_rag"], s["computed_rag"])
            wm_flag = gap == "WATERMELON" or (
                s["self_rag"] == "GREEN"
                and (s["readiness_score"] < 70.0 or s["load_pct"] > 100.0 or s["open_p1_blockers"] > 0
                     or s["inbound_slip_days"] >= 7)
            )
            assessments.append({"squad_id": s["id"], "name": s["name"], "self_rag": s["self_rag"],
                                "governed_rag": s["computed_rag"], "persisted_governed_rag": s["governed_rag"],
                                "gap": gap, "watermelon_flagged": wm_flag, "reasons": s["rag_reasons"]})
            if wm_flag:
                watermelons.append({"squad_id": s["id"], "name": s["name"], "self_rag": s["self_rag"],
                                    "governed_rag": s["computed_rag"], "watermelon_flagged": True,
                                    "readiness_pct": s["readiness_score"],
                                    "load_pct": s["load_pct"], "reverse_kt_pass_pct": s["reverse_kt_pass_pct"],
                                    "sla_pct": s["telemetry"]["sla_pct"], "reasons": s["rag_reasons"],
                                    "citation": citation("squad", s["id"], Readiness=f"{D.fmt_num(s['readiness_score'])}%",
                                                         Load=f"{D.fmt_num(s['load_pct'])}%")})
                challenges.append(f"WATERMELON: {s['id']} self-reports GREEN but telemetry is RED — "
                                  + "; ".join(r["message"] for r in s["rag_reasons"] if r["code"] in
                                              {"READINESS", "LOAD", "SLA", "REVERSE_KT", "DEP_SLIP", "P1"}))
            elif gap == "OPTIMISM_GAP":
                challenges.append(f"OPTIMISM GAP: {s['id']} self-reports {s['self_rag']} but governed status is "
                                  f"{s['computed_rag']}.")
            dc = s["telemetry"]["dora_classification"]
            mins = dc.get("minutes_to_classify")
            within = mins is not None and mins <= D.DORA_CLASSIFICATION_LIMIT_MIN
            dora.append({"squad_id": s["id"], "drill_status": dc["drill_status"], "minutes_to_classify": mins,
                         "limit_minutes": D.DORA_CLASSIFICATION_LIMIT_MIN, "within_4h": within,
                         "dr_drill_passed": s["dora_dr_drill_passed"],
                         "ready": within and dc["drill_status"] == "PASS"})
            if s["computed_rag"] in ("RED", "AMBER"):
                codes = list(dict.fromkeys(r["code"] for r in s["rag_reasons"]))
                options = []
                for c in codes:
                    for m in D.MITIGATIONS.get(c, [])[:2]:
                        if m not in options:
                            options.append(m)
                escalations.append({
                    "ticket_id": f"ESC-{s['id']}", "squad_id": s["id"], "name": s["name"],
                    "severity": "SEV-1" if s["computed_rag"] == "RED" else "SEV-2",
                    "title": f"{s['name']}: governed {s['computed_rag']}"
                             + (" (watermelon)" if gap == "WATERMELON" else ""),
                    "breach_runway_days": s["breach_runway_days"], "triggers": s["rag_reasons"],
                    "mitigation_options": options[:4],
                    "citation": citation("squad", s["id"], RAG=s["computed_rag"],
                                         Readiness=f"{D.fmt_num(s['readiness_score'])}%",
                                         Runway=(f"{s['breach_runway_days']}d" if s["breach_runway_days"] is not None
                                                 else "steady-state")),
                })
        escalations.sort(key=lambda e: (e["severity"], e["breach_runway_days"] if e["breach_runway_days"] is not None else 9999))
        reviews = []
        for p in planner_output.get("proposals", []):
            if p["type"] == "TRANSFER":
                recv = sq[p["to_squad"]]
                if p["to_load_post_pct"] > 100 or recv["is_bottleneck"]:
                    counter = (f"Defer {p['feature_id']} ({p['points']} pts) to {snap.get('next_pi', 'next PI')} backlog; "
                               f"{p['from_squad']} load falls to {D.fmt_num(p['from_load_post_pct'])}%.")
                    reviews.append({"proposal_id": p["id"], "verdict": "CHALLENGED",
                                    "reason": f"Transfer would push {recv['id']} to {D.fmt_num(p['to_load_post_pct'])}% "
                                              f"load (> 100%) — moves risk rather than retiring it.",
                                    "counter_proposal": counter})
                    challenges.append(f"Challenged Agent 2 proposal {p['id']}: {recv['id']} would reach "
                                      f"{D.fmt_num(p['to_load_post_pct'])}% load. Counter: {counter}")
                else:
                    reviews.append({"proposal_id": p["id"], "verdict": "ACCEPTED",
                                    "reason": f"{recv['id']} stays within capacity ({D.fmt_num(p['to_load_post_pct'])}%).",
                                    "counter_proposal": None})
            else:
                reviews.append({"proposal_id": p["id"], "verdict": "ACCEPTED",
                                "reason": "Sequencing by cost of delay does not add load.", "counter_proposal": None})
        not_ready = [d for d in dora if not d["ready"]]
        summary = (f"{len(watermelons)} watermelon(s), {len(escalations)} escalation ticket(s), "
                   f"{len(not_ready)} squad(s) not DORA 4-hr classification ready; "
                   f"{sum(1 for r in reviews if r['verdict'] == 'CHALLENGED')} planner proposal(s) challenged.")
        return AgentResult(self.agent_id, self.agent_name, {
            "assessments": assessments, "watermelons": watermelons, "escalations": escalations,
            "dora_readiness": dora, "proposal_reviews": reviews}, summary, tool_calls, challenges)


# ============================================================================ Agent 4 — C-Suite Executive Brief Synthesizer


def _usd(x: float) -> str:
    x = float(x)
    if abs(x) >= 1_000_000:
        return f"${x / 1_000_000:.2f}M"
    if abs(x) >= 1_000:
        return f"${x / 1_000:.1f}K"
    return f"${x:,.0f}"


class BriefSynthesizerAgent:
    agent_id = "agent_4_brief_synth"
    agent_name = "Agent 4 · C-Suite Executive Brief Synthesizer"

    def __init__(self, llm: LLMAdapter) -> None:
        self.llm = llm

    def run(self, state: dict[str, Any], snap: dict[str, Any], critic: Optional[dict[str, Any]],
            planner: Optional[dict[str, Any]], use_llm: bool = True) -> AgentResult:
        p = state["program"]
        k = snap["kpis"]
        b = snap["budget"]
        sq = {s["id"]: s for s in snap["squads"]}
        deps = {d["id"]: d for d in state["dependencies"]}
        F = D.fmt_num
        escalations = (critic or {}).get("escalations") or []
        prog_cite = citation("program", "PROGRAM", Maturity=k["gcc_maturity"]["label"],
                             Predictability=f"{F(k['art_predictability_pct'])}%", AvgReadiness=f"{F(k['avg_readiness_pct'])}%")

        def sc(sid: str, *fields: str) -> dict[str, Any]:
            s = sq[sid]
            m: dict[str, Any] = {}
            for f in fields:
                if f == "Readiness": m[f] = f"{F(s['readiness_score'])}%"
                elif f == "Load": m[f] = f"{F(s['load_pct'])}%"
                elif f == "Reverse-KT": m[f] = f"{F(s['reverse_kt_pass_pct'])}%"
                elif f == "P1": m[f] = s["open_p1_blockers"]
                elif f == "DORA DR": m[f] = "PASS" if s["dora_dr_drill_passed"] else "FAIL"
                elif f == "SLA": m[f] = f"{s['telemetry']['sla_pct']}% vs {s['telemetry']['sla_target_pct']}%"
                elif f == "RAG": m[f] = s["effective_rag"]
                elif f == "FTE": m[f] = f"{s['fte_onboarded']}/{s['fte_planned']}"
                elif f == "Stage": m[f] = s["stage"]
                elif f == "Dual-run": m[f] = f"{_usd(s['dual_run_cost_per_day_usd'])}/day"
            return citation("squad", sid, **m)

        cto, cfo, ops = [], [], []
        eligible = [s for s in snap["squads"] if s["next_gate"] and s["next_gate"]["passed"]]
        blocked = [s for s in snap["squads"] if s["next_gate"] and not s["next_gate"]["passed"]]
        for s in eligible:
            fields = ("Readiness", "Reverse-KT", "P1", "DORA DR") if s["next_stage"] == "STEADY_STATE_AUTONOMOUS" else ("Readiness",)
            cto.append({"text": f"{s['id']} {s['name']} passes every {s['next_stage']} gate invariant — ready for "
                                f"Maker-Checker promotion.", "citations": [sc(s["id"], *fields)]})
        for s in snap["squads"]:
            if s["rag_gap"] == "WATERMELON":
                why = "; ".join(r["message"] for r in s["rag_reasons"][:3])
                cto.append({"text": f"Watermelon on {s['id']} {s['name']}: self-reported GREEN, governed RED ({why}). "
                                    f"Promotion hard-blocked by policy.",
                            "citations": [sc(s["id"], "Readiness", "Load")]})
        for bn in snap["bottlenecks"]:
            if bn["provider"] in sq:
                dep_cites = [citation("dependency", d, Slip=f"+{deps[d]['slip_days']}d", Status=deps[d]["status"])
                             for d in bn["dependency_ids"]]
                cto.append({"text": f"{sq[bn['provider']]['name']} is a single-point bottleneck for {bn['count']} "
                                    f"downstream features in {bn['iteration']}.",
                            "citations": [sc(bn["provider"], "Load")] + dep_cites})
        for s in blocked:
            if s["rag_gap"] != "WATERMELON":
                cto.append({"text": f"{s['id']} {s['name']} blocked for {s['next_stage']}: "
                                    + "; ".join(s["next_gate"]["failed_checks"]) + ".",
                            "citations": [sc(s["id"], "Readiness", "Stage")]})
        cto.append({"text": f"Program maturity {k['gcc_maturity']['label']} (score {F(k['gcc_maturity']['score'])}); "
                            f"average transition readiness {F(k['avg_readiness_pct'])}%.", "citations": [prog_cite]})

        cfo.append({"text": f"Spent {_usd(b['spent_to_date_usd'])} of {_usd(b['quarterly_usd'])} ({F(b['spent_pct'])}%) at "
                            f"{F(b['quarter_elapsed_pct'])}% of quarter elapsed; run-rate projects "
                            f"{_usd(b['projected_quarter_spend_usd'])} ({'+' if b['projected_variance_usd'] >= 0 else ''}"
                            f"{_usd(b['projected_variance_usd'])}, {F(b['projected_variance_pct'])}%).",
                    "citations": [citation("program", "PROGRAM", Budget=_usd(b["quarterly_usd"]),
                                           Spent=f"{F(b['spent_pct'])}%", Elapsed=f"{F(b['quarter_elapsed_pct'])}%")]})
        for cd in b["cost_of_delay"]:
            cfo.append({"text": f"{cd['dependency_id']} slip of +{cd['slip_days']}d extends dual-running on "
                                f"{cd['squad_id']}: cost of delay {_usd(cd['cost_of_delay_usd'])}.",
                        "citations": [citation("dependency", cd["dependency_id"], Slip=f"+{cd['slip_days']}d",
                                               **{"Dual-run": f"{_usd(cd['dual_run_cost_per_day_usd'])}/day"})]})
        for s in eligible:
            if s["next_stage"] == "STEADY_STATE_AUTONOMOUS" and s["dual_run_cost_per_day_usd"]:
                cfo.append({"text": f"Promoting {s['id']} retires {_usd(s['dual_run_cost_per_day_usd'])}/day HQ dual-running "
                                    f"(~{_usd(s['dual_run_cost_per_day_usd'] * D.QUARTER_DAYS)} per quarter).",
                            "citations": [sc(s["id"], "Dual-run", "Readiness")]})
        cfo.append({"text": f"{k['fte_onboarded']}/{k['fte_planned']} FTEs onboarded ({F(k['fte_ratio_pct'])}%); total "
                            f"dual-running exposure {_usd(b['dual_run_cost_per_day_usd'])}/day across non-steady squads.",
                    "citations": [citation("program", "PROGRAM", FTE=f"{k['fte_onboarded']}/{k['fte_planned']}",
                                           **{"Dual-run": f"{_usd(b['dual_run_cost_per_day_usd'])}/day"})]})
        for s in snap["squads"]:
            if s["unfilled_senior_roles"] >= 1:
                cfo.append({"text": f"{s['id']} {s['name']} has {s['unfilled_senior_roles']} unfilled senior role(s), "
                                    f"extending HQ secondment cost.", "citations": [sc(s["id"], "FTE", "Readiness")]})

        for s in snap["squads"]:
            t = s["telemetry"]
            if t["sla_pct"] < t["sla_target_pct"]:
                ops.append({"text": f"{s['id']} {s['name']} SLA {t['sla_pct']}% below {t['sla_target_pct']}% target "
                                    f"({t['incidents_30d']} incidents in 30d).", "citations": [sc(s["id"], "SLA", "RAG")]})
        for s in snap["squads"]:
            if s["load_pct"] > 100:
                ops.append({"text": f"{s['id']} {s['name']} running at {F(s['load_pct'])}% capacity load — burnout and "
                                    f"quality risk.", "citations": [sc(s["id"], "Load", "FTE")]})
        for e in escalations[:3]:
            runway = f"{e['breach_runway_days']}d runway to cutover" if e["breach_runway_days"] is not None else "steady-state"
            ops.append({"text": f"{e['ticket_id']} ({e['severity']}): {e['title']}; {runway}. "
                                f"First mitigation: {e['mitigation_options'][0] if e['mitigation_options'] else 'n/a'}.",
                        "citations": [e["citation"]]})
        dora_gaps = [d for d in (critic or {}).get("dora_readiness", []) if not d["ready"]]
        for d in dora_gaps:
            ops.append({"text": f"{d['squad_id']} not DORA 4-hr classification ready (drill {d['drill_status']}"
                                + (f", {d['minutes_to_classify']} min" if d["minutes_to_classify"] is not None else "") + ").",
                        "citations": [citation("squad", d["squad_id"], DORA=d["drill_status"],
                                               Classify=(f"{d['minutes_to_classify']}m" if d["minutes_to_classify"] is not None
                                                         else "not run"))]})
        for art in snap["predictability"]["arts"].values():
            ops.append({"text": f"{art['name']} predictability {F(art['predictability_pct'])}% (committed objectives only).",
                        "citations": [citation("art", art["art_id"], Predictability=f"{F(art['predictability_pct'])}%")]})

        headlines = {
            "cto": f"{len(eligible)} squad(s) gate-eligible, {k['watermelon_count']} watermelon(s) and "
                   f"{len(snap['bottlenecks'])} shared-service bottleneck(s) on the critical path.",
            "cfo": f"Run-rate projects {_usd(b['projected_quarter_spend_usd'])} against {_usd(b['quarterly_usd'])}; "
                   f"dependency slips add {_usd(b['cost_of_delay_total_usd'])} cost of delay.",
            "vp_ops": f"{k['red_escalations']} RED escalation(s), {k['overloaded_squads']} overloaded squad(s), ART "
                      f"predictability {F(k['art_predictability_pct'])}%.",
        }
        tool_calls = ["spine.snapshot", "spine.budget_metrics", "critic.escalations", "critic.dora_readiness"]
        llm_status = {}
        for key, persona in (("cto", "CTO"), ("cfo", "CFO"), ("vp_ops", "VP of Operations")):
            if use_llm and self.llm.live:
                headlines[key], llm_status[key] = self.llm.polish(persona, headlines[key])
                tool_calls.append(f"llm.polish({key}):{llm_status[key]}")
            else:
                llm_status[key] = "deterministic"
        briefs = {"cto": {"persona": "CTO", "headline": headlines["cto"], "bullets": cto},
                  "cfo": {"persona": "CFO", "headline": headlines["cfo"], "bullets": cfo},
                  "vp_ops": {"persona": "VP of Operations", "headline": headlines["vp_ops"], "bullets": ops}}
        n_bullets = sum(len(v["bullets"]) for v in briefs.values())
        uncited = sum(1 for v in briefs.values() for bl in v["bullets"] if not bl["citations"])
        challenges = [] if uncited == 0 else [f"{uncited} bullet(s) lacked citations and were rejected"]
        return AgentResult(self.agent_id, self.agent_name, {
            "briefs": briefs, "snapshot_hash": snap["snapshot_hash"], "llm_status": llm_status,
            "citation_coverage_pct": 100.0 if n_bullets and not uncited else D.r1((n_bullets - uncited) / max(n_bullets, 1) * 100)},
            f"Synthesized CTO/CFO/VP Ops briefs ({n_bullets} bullets) from snapshot {snap['snapshot_hash']}; "
            f"100% evidence-cited.", tool_calls, challenges)


def parse_json_safely(text: str) -> Any:  # utility for live adapters returning JSON
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None
