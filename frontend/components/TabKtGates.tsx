"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { RoleOption, SquadDetail } from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { RagBadge, ReadinessGauge, StageBadge, WatermelonBadge, formatUsd } from "./Badges";

interface Props {
  squads: SquadDetail[];
  selectedSquadId: string;
  onSelectSquad: (id: string) => void;
  highlightedId: string | null;
  role: RoleOption;
  onRefresh: () => Promise<void>;
  onNotify: (kind: "ok" | "err", msg: string) => void;
}

export function TabKtGates({
  squads,
  selectedSquadId,
  onSelectSquad,
  highlightedId,
  role,
  onRefresh,
  onNotify,
}: Props) {
  const squad = squads.find((s) => s.id === selectedSquadId) ?? squads[0];
  const [rationale, setRationale] = useState("");
  const [checkerComment, setCheckerComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!squad) return null;

  const pendingGate = squad.gates.find((g) => g.status === "PENDING_CHECKER") ?? null;
  const isMaker = role.actor_role === "SITE_HEAD" || role.actor_role === "RTE";
  const isChecker = role.actor_role === "CSUITE_SPONSOR";
  const isReadOnly = role.actor_role === "RISK_AUDIT";

  async function handleSubmitGate() {
    if (!squad.next_stage) return;
    setSubmitting(true);
    try {
      const res = await api.submitGate(squad.id, {
        target_stage: squad.next_stage,
        maker_id: role.actor_id,
        maker_role: role.actor_role,
        rationale: rationale || `Maker submission for ${squad.id} -> ${squad.next_stage}`,
      });
      await onRefresh();
      if (res.status === "BLOCKED_BY_POLICY") {
        onNotify(
          "err",
          `${squad.id} BLOCKED_BY_POLICY: ${res.failed_checks.join("; ")}`
        );
      } else {
        onNotify(
          "ok",
          `Gate ${res.gate_id} submitted (${res.status}) by ${role.actor_id}. Switch to C-Suite Sponsor (Checker) to approve.`
        );
      }
      setRationale("");
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecide(
    gateId: string,
    decision: "APPROVE" | "REJECT",
    overrideCheckerId?: string
  ) {
    setSubmitting(true);
    try {
      const res = await api.decideGate(gateId, {
        checker_id: overrideCheckerId ?? role.actor_id,
        checker_role: role.actor_role,
        decision,
        comment: checkerComment || `${decision} via GCC-OS Four-Eyes Governance`,
      });
      await onRefresh();
      onNotify("ok", `Gate ${res.gate_id} ${res.status}: ${res.squad_id} is now ${res.stage}`);
      setCheckerComment("");
    } catch (e) {
      await onRefresh();
      const msg = e instanceof ApiError ? `HTTP ${e.status} — ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setSubmitting(false);
    }
  }

  const art = squad.kt_artifact;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-24">
      {/* Left Squad Selector Sidebar */}
      <aside className="lg:col-span-4 xl:col-span-3 space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Project Meridian Squads ({squads.length})
          </h2>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">Select Squad</span>
        </div>
        {squads.map((s) => {
          const active = s.id === squad.id;
          const highlighted = highlightedId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSquad(s.id)}
              className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                active
                  ? "bg-[var(--bg-elevated)] border-[var(--accent)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
              } ${highlighted ? "ring-highlight" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[var(--accent)]">
                  {s.id} · {s.art}
                </span>
                <span className="text-xs font-mono font-bold">{s.readiness_score.toFixed(1)}%</span>
              </div>
              <div className="font-semibold text-sm mt-0.5">{s.name}</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {s.site} ← {s.hq_counterpart} HQ · {s.fte_onboarded}/{s.fte_planned} FTE
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <StageBadge stage={s.stage} />
                <RagBadge rag={s.self_rag} label="Self" />
                <RagBadge rag={s.effective_rag} label="Gov" />
                {s.watermelon_flagged && <WatermelonBadge />}
              </div>
            </button>
          );
        })}
      </aside>

      {/* Main Squad KT & Gate Detail */}
      <section className="lg:col-span-8 xl:col-span-9 space-y-4">
        {/* Header + Readiness Breakdown Gauge */}
        <div className="panel p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ReadinessGauge score={squad.readiness_score} />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-[var(--accent)]">{squad.id}</span>
                <h2 className="text-lg font-bold">{squad.name}</h2>
                <StageBadge stage={squad.stage} />
                {squad.watermelon_flagged && <WatermelonBadge />}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {squad.site} GCC · Counterpart: {squad.hq_counterpart} · Cutover Target:{" "}
                <span className="font-mono text-[var(--text-secondary)]">{squad.target_cutover}</span> ·
                Dual-Run Exposure:{" "}
                <span className="font-mono text-[var(--text-secondary)]">
                  {formatUsd(squad.dual_run_cost_per_day_usd)}/day
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <RagBadge rag={squad.self_rag} label="Self-Reported" />
                <RagBadge rag={squad.effective_rag} label="Governed" />
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  Load: {squad.load_pct.toFixed(1)}% ({squad.load_pts}/{squad.capacity_pts} pts)
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  SLA: {squad.telemetry.sla_pct}% (target {squad.telemetry.sla_target_pct}%)
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  P1 Blockers: {squad.open_p1_blockers} · DORA DR:{" "}
                  {squad.dora_dr_drill_passed ? "PASS" : "FAIL"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Weighted Readiness Formula + Policy Gate Matrix */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Deterministic Readiness Formula Breakdown
              </h3>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                0.35·RB + 0.30·RKT + 0.20·SR + 0.15·ENV
              </span>
            </div>
            <div className="space-y-2.5">
              {squad.readiness_breakdown.map((b) => (
                <div key={b.component} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {b.label}{" "}
                      <span className="text-[var(--text-muted)] font-mono">
                        (w={(b.weight * 100).toFixed(0)}%)
                      </span>
                    </span>
                    <span className="font-mono">
                      {b.value.toFixed(1)}% →{" "}
                      <strong className="text-[var(--accent)]">+{b.contribution.toFixed(2)}</strong>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.min(100, b.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Hard Phase-Gate Policy Matrix
              </h3>
              {squad.next_gate ? (
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${
                    squad.next_gate.passed
                      ? "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                      : "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                  }`}
                >
                  {squad.next_gate.status}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold border text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]">
                  AUTONOMOUS TARGET REACHED
                </span>
              )}
            </div>

            {squad.next_gate ? (
              <div className="space-y-2">
                <div className="text-xs text-[var(--text-secondary)] font-mono">
                  Transition: {squad.next_gate.from_stage} → {squad.next_gate.to_stage}
                </div>
                {squad.next_gate.checks.map((c) => (
                  <div
                    key={c.rule}
                    className={`p-2.5 rounded-md border flex items-center justify-between text-xs ${
                      c.passed
                        ? "bg-[var(--green-bg)] border-[var(--green-border)]"
                        : "bg-[var(--red-bg)] border-[var(--red-border)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {c.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--green-fg)] shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[var(--red-fg)] shrink-0" />
                      )}
                      <span className="font-mono font-semibold">{c.rule}</span>
                    </div>
                    <span className="font-mono">
                      actual:{" "}
                      <strong>
                        {typeof c.actual === "boolean"
                          ? c.actual
                            ? "True"
                            : "False"
                          : c.actual}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Squad operates in full <strong>STEADY_STATE_AUTONOMOUS</strong> mode with zero HQ
                dual-running cost.
              </p>
            )}
          </div>
        </div>

        {/* Agent 1 Structured Runbook Checklist + Knowledge Gaps + Reverse-KT Questions */}
        {art && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[var(--accent)]" />
                  5-Section Runbook Checklist & Gaps ({art.captured_count} captured ·{" "}
                  {art.knowledge_gaps.length} gaps)
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  src: {art.source}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {art.runbook_sections.map((sec) => (
                  <div key={sec.section} className="panel-elevated p-2 text-center">
                    <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                      {sec.section}
                    </div>
                    <div className="text-xs font-bold font-mono mt-0.5">
                      <span className="text-[var(--green-fg)]">{sec.captured}ok</span> /{" "}
                      <span className={sec.gaps > 0 ? "text-[var(--red-fg)]" : "text-[var(--text-muted)]"}>
                        {sec.gaps}g
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {art.runbook_checklist.map((item) => (
                  <div
                    key={item.id}
                    className="panel-elevated p-2.5 text-xs flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[var(--accent)]">{item.id}</span>
                        <span className="text-[10px] uppercase font-semibold text-[var(--text-muted)]">
                          {item.section_title}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)]">{item.text}</p>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border ${
                        item.status === "CAPTURED"
                          ? "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                          : "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>

              {art.knowledge_gaps.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="text-[11px] font-bold uppercase text-[var(--amber-fg)] flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Severity-Tagged Knowledge Gaps
                  </div>
                  {art.knowledge_gaps.map((g) => (
                    <div
                      key={g.id}
                      className="p-2 rounded border border-[var(--red-border)] bg-[var(--red-bg)] text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[var(--red-fg)]">
                          {g.id} · {g.severity}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {g.section_title}
                        </span>
                      </div>
                      <div className="text-[var(--text-primary)]">{g.text}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Action: {g.recommended_action}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-[var(--accent)]" />
                5 Reverse-KT Certification Questions (Agent 1)
              </h3>
              <div className="space-y-2">
                {art.reverse_kt_questions.map((q) => (
                  <div key={q.id} className="panel-elevated p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[var(--accent)]">
                        {q.id} · {q.section_title}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        ref {q.linked_item}
                      </span>
                    </div>
                    <p className="font-medium text-[var(--text-primary)]">{q.question}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Pass criteria: {q.pass_criteria}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Sticky Maker-Checker Approval Footer pinned above the fold */}
        <div className="sticky bottom-2 z-20 panel p-3.5 shadow-xl border-2 border-[var(--border-strong)]">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {pendingGate ? (
                <ShieldAlert className="w-5 h-5 text-[var(--amber-fg)] shrink-0 mt-0.5" />
              ) : squad.next_gate?.passed ? (
                <ShieldCheck className="w-5 h-5 text-[var(--green-fg)] shrink-0 mt-0.5" />
              ) : (
                <Lock className="w-5 h-5 text-[var(--red-fg)] shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider flex flex-wrap items-center gap-2">
                  <span>Four-Eyes Maker-Checker Governance Gate</span>
                  <span className="font-mono text-[var(--accent)]">
                    Active Actor: {role.actor_id} ({role.badge})
                  </span>
                </div>
                {pendingGate ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Pending Gate <code className="font-mono font-bold">{pendingGate.id}</code> (
                    {pendingGate.from_stage} → {pendingGate.to_stage}) submitted by Maker{" "}
                    <code className="font-mono font-bold">{pendingGate.maker_id}</code>. Requires
                    distinct Checker (<code className="font-mono">checker_id != maker_id</code>).
                  </p>
                ) : squad.next_stage ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Target promotion: <code className="font-mono">{squad.stage}</code> →{" "}
                    <code className="font-mono font-bold">{squad.next_stage}</code> · Deterministic
                    verdict:{" "}
                    <strong
                      className={
                        squad.next_gate?.passed ? "text-[var(--green-fg)]" : "text-[var(--red-fg)]"
                      }
                    >
                      {squad.next_gate?.status}
                    </strong>
                    {squad.next_gate && squad.next_gate.failed_checks.length > 0
                      ? ` (${squad.next_gate.failed_checks.join("; ")})`
                      : ""}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--green-fg)] font-medium">
                    {squad.id} is already operating in STEADY_STATE_AUTONOMOUS.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!pendingGate && squad.next_stage && (
                <>
                  <input
                    type="text"
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="Maker rationale (optional)"
                    disabled={!isMaker || submitting}
                    className="px-2.5 py-1.5 rounded text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-52 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={handleSubmitGate}
                    disabled={!isMaker || submitting || isReadOnly}
                    title={
                      !isMaker
                        ? "Switch role to Site Head (Maker) or RTE (Maker) to submit a phase gate"
                        : "Submit transition request to deterministic policy engine"
                    }
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Submit for {squad.next_stage} (Maker)
                  </button>
                </>
              )}

              {pendingGate && (
                <>
                  <input
                    type="text"
                    value={checkerComment}
                    onChange={(e) => setCheckerComment(e.target.value)}
                    placeholder="Checker sign-off comment"
                    disabled={submitting || isReadOnly}
                    className="px-2.5 py-1.5 rounded text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-48 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "APPROVE", pendingGate.maker_id)}
                    disabled={submitting}
                    title="Attempt self-approval with maker_id == checker_id to verify HTTP 400 Four-Eyes block"
                    className="px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-fg)] hover:opacity-90 cursor-pointer"
                  >
                    Test Self-Approve ({pendingGate.maker_id})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "APPROVE")}
                    disabled={!isChecker || submitting}
                    title={
                      !isChecker
                        ? "Switch role to C-Suite Sponsor (Checker) [vp_toronto] to approve"
                        : "Approve promotion as independent C-Suite Checker"
                    }
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[var(--green-bg)] border border-[var(--green-border)] text-[var(--green-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Approve ({role.actor_id})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "REJECT")}
                    disabled={!isChecker || submitting}
                    className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[var(--red-bg)] border border-[var(--red-border)] text-[var(--red-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
