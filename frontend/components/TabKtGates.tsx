"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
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

type ArtifactView = "checklist" | "gaps" | "questions";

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
  const [artifactView, setArtifactView] = useState<ArtifactView>("checklist");
  const [rationale, setRationale] = useState("");
  const [checkerComment, setCheckerComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!squad) return null;

  const pendingGate = squad.gates.find((g) => g.status === "PENDING_CHECKER") ?? null;
  const isMaker = role.actor_role === "SITE_HEAD" || role.actor_role === "RTE";
  const isChecker = role.actor_role === "CSUITE_SPONSOR";
  const isReadOnly = role.actor_role === "RISK_AUDIT";
  const art = squad.kt_artifact;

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
        onNotify("err", `${squad.id} BLOCKED_BY_POLICY: ${res.failed_checks.join("; ")}`);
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
      onNotify("ok", `Gate ${res.gate_id} ${res.status}: ${res.squad_id} promoted to ${res.stage}`);
      setCheckerComment("");
    } catch (e) {
      await onRefresh();
      const msg = e instanceof ApiError ? `HTTP ${e.status} — ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setSubmitting(false);
    }
  }

  const stageLabel: Record<string, string> = {
    ONBOARDING: "Onboarding",
    SHADOW: "Shadow",
    REVERSE_SHADOW: "Reverse Shadow",
    STEADY_STATE_AUTONOMOUS: "Steady-State",
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-20">
      {/* Left Master Squad Rail (Single Clean Surface, Hairline Rows) */}
      <aside className="lg:col-span-4 xl:col-span-3">
        <div className="surface-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Transition Squads
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {squads.length} Total
            </span>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {squads.map((s) => {
              const active = s.id === squad.id;
              const highlighted = highlightedId === s.id;
              const barColor =
                s.readiness_score >= 85
                  ? "var(--emerald-fg)"
                  : s.readiness_score >= 70
                  ? "var(--amber-fg)"
                  : "var(--rose-fg)";
              const dotColor =
                s.effective_rag === "GREEN"
                  ? "var(--emerald-fg)"
                  : s.effective_rag === "AMBER"
                  ? "var(--amber-fg)"
                  : "var(--rose-fg)";

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSquad(s.id)}
                  className={`relative w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--bg-elevated)]"
                      : "hover:bg-[var(--bg-elevated)]/60"
                  } ${highlighted ? "ring-highlight" : ""}`}
                >
                  {active && (
                    <span
                      className="absolute left-0 top-0 bottom-0 w-0.5 bg-[var(--indigo-solid)]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        title={`Governed RAG: ${s.effective_rag}`}
                      />
                      <span className="text-[11px] font-mono font-semibold text-[var(--text-muted)]">
                        {s.id}
                      </span>
                      {s.watermelon_flagged && <WatermelonBadge compact />}
                    </div>
                    <span className="text-xs font-mono font-bold tabular-nums text-[var(--text-primary)]">
                      {s.readiness_score.toFixed(1)}%
                    </span>
                  </div>

                  <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-1 truncate">
                    {s.name}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-0.5">
                    <span className="truncate">
                      {s.site} · {stageLabel[s.stage] ?? s.stage}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">{s.art}</span>
                  </div>

                  <div className="mt-2.5 h-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, s.readiness_score)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right Spacious Detail Workspace */}
      <section className="lg:col-span-8 xl:col-span-9 space-y-4 min-w-0">
        {/* Squad Header & Telemetry Strip */}
        <div className="surface-panel overflow-hidden">
          <div className="px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--indigo-fg)]">
                  {squad.id} · {squad.art}
                </span>
                <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  {squad.name}
                </h2>
                <StageBadge stage={squad.stage} />
                {squad.watermelon_flagged && <WatermelonBadge />}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {squad.site} GCC ← {squad.hq_counterpart} HQ Counterpart · Staffing:{" "}
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {squad.fte_onboarded}/{squad.fte_planned} FTE
                </span>
                {squad.unfilled_senior_roles > 0 && (
                  <span className="text-[var(--rose-fg)] font-medium">
                    {" "}
                    ({squad.unfilled_senior_roles} senior roles unfilled)
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <RagBadge rag={squad.self_rag} label="Self" />
              <RagBadge rag={squad.effective_rag} label="Governed" />
            </div>
          </div>

          {/* 4-Cell Hairline Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45">
            <div className="px-4 py-2.5">
              <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                Target Cutover
              </div>
              <div className="text-xs font-mono font-semibold tabular-nums mt-0.5">
                {squad.target_cutover}
                {squad.breach_runway_days !== null && (
                  <span className="text-[var(--text-muted)] font-normal">
                    {" "}
                    ({squad.breach_runway_days}d)
                  </span>
                )}
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                Dual-Run Exposure
              </div>
              <div className="text-xs font-mono font-semibold tabular-nums mt-0.5">
                {formatUsd(squad.dual_run_cost_per_day_usd)}/day
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                PI Capacity Load
              </div>
              <div
                className={`text-xs font-mono font-semibold tabular-nums mt-0.5 ${
                  squad.load_pct > 100 ? "text-[var(--rose-fg)]" : ""
                }`}
              >
                {squad.load_pct.toFixed(1)}%{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  ({squad.load_pts}/{squad.capacity_pts} pts)
                </span>
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                SLA · P1 · DORA DR
              </div>
              <div className="text-xs font-mono font-semibold tabular-nums mt-0.5">
                {squad.telemetry.sla_pct}% · P1:{squad.open_p1_blockers} ·{" "}
                <span
                  className={
                    squad.dora_dr_drill_passed
                      ? "text-[var(--emerald-fg)]"
                      : "text-[var(--rose-fg)]"
                  }
                >
                  {squad.dora_dr_drill_passed ? "DR PASS" : "DR FAIL"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Readiness Breakdown + Hard Policy Gate Checklist */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Weighted Readiness Breakdown */}
          <div className="xl:col-span-6 surface-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
                Readiness Breakdown
              </h3>
              <span className="text-[10.5px] font-mono text-[var(--text-muted)] whitespace-nowrap">
                0.35·RB + 0.30·RKT + 0.20·SR + 0.15·ENV
              </span>
            </div>

            <div className="flex items-center gap-4">
              <ReadinessGauge score={squad.readiness_score} />
              <div className="flex-1 space-y-2.5 min-w-0">
                {squad.readiness_breakdown.map((b) => (
                  <div key={b.component} className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px] gap-2">
                      <span className="text-[var(--text-secondary)] whitespace-nowrap">
                        {b.label.replace("Shadow issue resolution", "Shadow resolution")}{" "}
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          ({(b.weight * 100).toFixed(0)}%)
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-[11.5px] shrink-0">
                        {b.value.toFixed(1)}%{" "}
                        <span className="text-[var(--indigo-fg)] font-semibold">
                          +{b.contribution.toFixed(1)}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--indigo-solid)]"
                        style={{ width: `${Math.min(100, b.value)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hard Phase-Gate Policy Checklist */}
          <div className="xl:col-span-6 surface-panel p-4 flex flex-col justify-between space-y-2.5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Hard Phase-Gate Policy Matrix
                </h3>
                {squad.next_gate ? (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-semibold border ${
                      squad.next_gate.passed
                        ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                        : "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                    }`}
                  >
                    {squad.next_gate.status}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-semibold border text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]">
                    AUTONOMOUS STEADY-STATE
                  </span>
                )}
              </div>

              {squad.next_gate ? (
                <>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    Gate Transition: {squad.next_gate.from_stage} →{" "}
                    <span className="text-[var(--text-primary)] font-semibold">
                      {squad.next_gate.to_stage}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                    {squad.next_gate.checks.map((c) => (
                      <div
                        key={c.rule}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {c.passed ? (
                            <CheckCircle2
                              className="w-4 h-4 text-[var(--emerald-fg)] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="w-4 h-4 text-[var(--rose-fg)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <code className="font-mono text-[11.5px] text-[var(--text-primary)] truncate">
                            {c.rule}
                          </code>
                        </div>
                        <span
                          className={`font-mono tabular-nums text-[11.5px] font-semibold shrink-0 ${
                            c.passed ? "text-[var(--emerald-fg)]" : "text-[var(--rose-fg)]"
                          }`}
                        >
                          actual:{" "}
                          {typeof c.actual === "boolean"
                            ? c.actual
                              ? "True"
                              : "False"
                            : c.actual}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2">
                  This squad has completed every transition exit gate and operates in{" "}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    STEADY_STATE_AUTONOMOUS
                  </strong>{" "}
                  mode with $0/day HQ dual-running overhead.
                </p>
              )}
            </div>

            {squad.rag_reasons.length > 0 && (
              <div className="text-[11.5px] text-[var(--text-muted)] pt-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Active Telemetry Triggers:{" "}
                </span>
                {squad.rag_reasons.map((r) => r.message).join(" · ")}
              </div>
            )}
          </div>
        </div>

        {/* Clean Tabbed Agent 1 KT & Runbook Workspace (Eliminates Nested Card Clutter) */}
        {art && (
          <div className="surface-panel overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ["checklist", `5-Section Runbook (${art.captured_count} Captured)`],
                    ["gaps", `Knowledge Gaps (${art.knowledge_gaps.length})`],
                    ["questions", `Reverse-KT Certification (${art.reverse_kt_questions.length})`],
                  ] as [ArtifactView, string][]
                ).map(([key, label]) => {
                  const active = artifactView === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setArtifactView(key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold border border-[var(--border-strong)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {art.runbook_sections.map((sec) => (
                  <span key={sec.section}>
                    {sec.section}:{" "}
                    <strong className="text-[var(--emerald-fg)]">{sec.captured}</strong>/
                    <span className={sec.gaps > 0 ? "text-[var(--rose-fg)]" : ""}>
                      {sec.captured + sec.gaps}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {artifactView === "checklist" && (
              <div className="divide-y divide-[var(--border-hairline)]">
                {art.runbook_checklist.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-start justify-between gap-4 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[var(--indigo-fg)]">
                          {item.id}
                        </span>
                        <span className="text-[10.5px] uppercase tracking-wider font-medium text-[var(--text-muted)]">
                          {item.section_title}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">{item.text}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold shrink-0 border ${
                        item.status === "CAPTURED"
                          ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                          : "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {artifactView === "gaps" && (
              <div className="divide-y divide-[var(--border-hairline)]">
                {art.knowledge_gaps.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-[var(--text-muted)]">
                    Zero open knowledge gaps recorded for {squad.id}.
                  </div>
                ) : (
                  art.knowledge_gaps.map((g) => (
                    <div key={g.id} className="px-5 py-3.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[var(--rose-fg)]">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          {g.id} · {g.severity}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          {g.section_title}
                        </span>
                      </div>
                      <p className="text-[var(--text-primary)] font-medium">{g.text}</p>
                      <p className="text-[11.5px] text-[var(--text-muted)]">
                        Remediation: {g.recommended_action}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {artifactView === "questions" && (
              <div className="divide-y divide-[var(--border-hairline)]">
                {art.reverse_kt_questions.map((q) => (
                  <div key={q.id} className="px-5 py-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--indigo-fg)]">
                        {q.id} · {q.section_title}
                      </span>
                      <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                        ref {q.linked_item}
                      </span>
                    </div>
                    <p className="text-[var(--text-primary)] font-medium leading-relaxed">
                      {q.question}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      Pass Criteria: {q.pass_criteria}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Clean Sticky Four-Eyes Maker-Checker Approval Footer */}
        <div
          className="sticky bottom-3 z-20 rounded-xl bg-[var(--bg-panel)]/95 backdrop-blur-md border border-[var(--border-strong)] px-4 py-3"
          style={{ boxShadow: "var(--shadow-float)" }}
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {pendingGate ? (
                <ShieldAlert
                  className="w-4 h-4 text-[var(--amber-fg)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : squad.next_gate?.passed ? (
                <ShieldCheck
                  className="w-4 h-4 text-[var(--emerald-fg)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <Lock
                  className="w-4 h-4 text-[var(--rose-fg)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
                  <span>Four-Eyes Maker-Checker Gate</span>
                  <span className="font-mono text-[11px] text-[var(--indigo-fg)]">
                    Actor: {role.actor_id} ({role.badge})
                  </span>
                </div>
                {pendingGate ? (
                  <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                    Gate <code className="font-mono text-[var(--text-primary)]">{pendingGate.id}</code>{" "}
                    ({pendingGate.from_stage} → {pendingGate.to_stage}) submitted by{" "}
                    <code className="font-mono text-[var(--text-primary)]">
                      {pendingGate.maker_id}
                    </code>
                    . Requires independent Checker.
                  </p>
                ) : squad.next_stage ? (
                  <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                    {squad.stage} →{" "}
                    <span className="font-mono text-[var(--text-primary)]">{squad.next_stage}</span>{" "}
                    ·{" "}
                    <strong
                      className={
                        squad.next_gate?.passed
                          ? "text-[var(--emerald-fg)]"
                          : "text-[var(--rose-fg)]"
                      }
                    >
                      {squad.next_gate?.status}
                    </strong>
                    {squad.next_gate && squad.next_gate.failed_checks.length > 0
                      ? ` — ${squad.next_gate.failed_checks.join("; ")}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-[11.5px] text-[var(--emerald-fg)]">
                    Autonomous steady-state achieved — no further transition gates required.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!pendingGate && squad.next_stage && (
                <>
                  <input
                    type="text"
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="Maker rationale (optional)"
                    aria-label="Maker rationale"
                    disabled={!isMaker || submitting}
                    className="px-2.5 h-8 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] w-48 disabled:opacity-45"
                  />
                  <button
                    type="button"
                    onClick={handleSubmitGate}
                    disabled={!isMaker || submitting || isReadOnly}
                    title={
                      !isMaker
                        ? "Switch role to Site Head (Maker) or RTE (Maker) to submit"
                        : "Submit transition request to deterministic policy engine"
                    }
                    className="px-3.5 h-8 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    Submit for {squad.next_stage}
                  </button>
                </>
              )}

              {pendingGate && (
                <>
                  <input
                    type="text"
                    value={checkerComment}
                    onChange={(e) => setCheckerComment(e.target.value)}
                    placeholder="Checker sign-off note"
                    aria-label="Checker sign-off note"
                    disabled={submitting || isReadOnly}
                    className="px-2.5 h-8 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] w-44 disabled:opacity-45"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "APPROVE", pendingGate.maker_id)}
                    disabled={submitting}
                    title="Verify Four-Eyes HTTP 400 block when checker_id == maker_id"
                    className="px-2.5 h-8 rounded-md text-xs font-medium border border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-fg)] hover:opacity-90 cursor-pointer"
                  >
                    Test Self-Approve ({pendingGate.maker_id})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "APPROVE")}
                    disabled={!isChecker || submitting}
                    title={
                      !isChecker
                        ? "Switch role to C-Suite Sponsor (Checker) to approve"
                        : "Approve promotion as independent C-Suite Checker"
                    }
                    className="px-3 h-8 rounded-md text-xs font-semibold bg-[var(--emerald-bg)] border border-[var(--emerald-border)] text-[var(--emerald-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Approve ({role.actor_id})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecide(pendingGate.id, "REJECT")}
                    disabled={!isChecker || submitting}
                    className="px-2.5 h-8 rounded-md text-xs font-semibold bg-[var(--rose-bg)] border border-[var(--rose-border)] text-[var(--rose-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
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
