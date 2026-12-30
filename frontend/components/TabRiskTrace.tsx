"use client";

import React, { useState } from "react";
import { AlertOctagon, ArrowRight, Play, ShieldAlert, Zap } from "lucide-react";
import type {
  CitationTag,
  ControlsState,
  OrchestratorRun,
  RoleOption,
  SquadDetail,
} from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { RagBadge, WatermelonBadge } from "./Badges";

interface Props {
  run: OrchestratorRun | null;
  squads: SquadDetail[];
  controls: ControlsState;
  role: RoleOption;
  onJumpCitation: (c: CitationTag) => void;
  onRefresh: () => Promise<void>;
  onNotify: (kind: "ok" | "err", msg: string) => void;
}

export function TabRiskTrace({
  run,
  squads,
  controls,
  role,
  onJumpCitation,
  onRefresh,
  onNotify,
}: Props) {
  const [running, setRunning] = useState(false);
  const readOnly = role.actor_role === "RISK_AUDIT";

  async function handleRun() {
    setRunning(true);
    try {
      const next = await api.runOrchestrator({
        actor_id: role.actor_id,
        actor_role: role.actor_role,
      });
      await onRefresh();
      onNotify(
        "ok",
        `Supervisor ${next.run_id} completed (${next.mode}, ${next.agents_executed} agents, persisted=${next.mutations_applied})`
      );
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setRunning(false);
    }
  }

  const critic = run?.outputs?.critic;
  const fallbackWatermelons = squads.filter((s) => s.watermelon_flagged);

  return (
    <div className="space-y-5">
      {/* Row 1: High-Contrast Watermelon Comparison Card + DORA 4-Hour Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Watermelon Side-by-Side Comparison Card */}
        <div className="xl:col-span-6 surface-panel overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-[var(--rose-fg)]" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Adversarial Watermelon Detector
                </h2>
              </div>
              <WatermelonBadge compact />
            </div>

            {critic?.watermelons && critic.watermelons.length > 0 ? (
              critic.watermelons.map((w) => (
                <div key={w.squad_id} className="p-5 space-y-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[var(--indigo-fg)]">
                        {w.squad_id}
                      </span>{" "}
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        {w.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpCitation(w.citation)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--indigo-fg)] hover:border-[var(--indigo-border)] cursor-pointer"
                    >
                      {w.citation.tag} ↗
                    </button>
                  </div>

                  {/* Side-by-Side Self-Reported vs Governed Telemetry Split */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Squad Self-Reported Status
                      </div>
                      <div className="flex items-center justify-between">
                        <RagBadge rag={w.self_rag} />
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Optimistic Claim
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[var(--rose-bg)] border border-[var(--rose-border)] space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--rose-fg)] font-semibold">
                        Governed Telemetry Verdict
                      </div>
                      <div className="flex items-center justify-between">
                        <RagBadge rag={w.governed_rag} />
                        <span className="text-[11px] font-mono font-semibold text-[var(--rose-fg)]">
                          Policy Override
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 4 Raw Telemetry Proof Metrics */}
                  <div className="grid grid-cols-4 divide-x divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 text-center py-2.5 font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">Readiness</div>
                      <div className="font-bold text-[var(--rose-fg)]">{w.readiness_pct}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">Reverse-KT</div>
                      <div className="font-bold text-[var(--rose-fg)]">
                        {w.reverse_kt_pass_pct}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">PI Load</div>
                      <div className="font-bold text-[var(--rose-fg)]">{w.load_pct}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">30d SLA</div>
                      <div className="font-bold text-[var(--rose-fg)]">{w.sla_pct}%</div>
                    </div>
                  </div>

                  <ul className="space-y-1 text-[var(--text-secondary)]">
                    {w.reasons.map((r) => (
                      <li key={`${r.code}-${r.message}`} className="flex items-start gap-2">
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[var(--rose-fg)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-mono text-[11px] text-[var(--text-primary)]">
                            {r.code}:
                          </strong>{" "}
                          {r.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : fallbackWatermelons.length > 0 ? (
              fallbackWatermelons.map((s) => (
                <div key={s.id} className="p-5 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {s.id} · {s.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <RagBadge rag={s.self_rag} label="Self" />
                      <RagBadge rag={s.effective_rag} label="Gov" />
                    </div>
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    {s.rag_reasons.map((r) => r.message).join(" · ")}
                  </p>
                </div>
              ))
            ) : (
              <div className="p-5 text-xs text-[var(--text-muted)]">
                Zero watermelon discrepancies detected in the active snapshot.
              </div>
            )}
          </div>
        </div>

        {/* DORA 4-Hour Incident Classification & DR Table */}
        <div className="xl:col-span-6 surface-panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              EU DORA 4-Hour (≤ 240m) Classification &amp; DR Posture
            </h2>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Regulator SLA Gate
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 text-left text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 px-4 font-semibold">Squad</th>
                  <th className="py-2.5 px-3 font-semibold">Drill</th>
                  <th className="py-2.5 px-3 font-semibold">Classify</th>
                  <th className="py-2.5 px-3 font-semibold">DR Gate</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {squads.map((s) => {
                  const dc = s.telemetry.dora_classification;
                  const mins = dc.minutes_to_classify;
                  const ready = dc.drill_status === "PASS" && mins !== null && mins <= 240;
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 px-4">
                        <span className="font-mono font-semibold text-[var(--indigo-fg)]">
                          {s.id}
                        </span>{" "}
                        <span className="text-[var(--text-primary)] font-medium">{s.name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                        {dc.drill_status}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] whitespace-nowrap">
                        {mins !== null ? (
                          <span
                            className={
                              mins > 240 ? "text-[var(--rose-fg)] font-semibold" : ""
                            }
                          >
                            {mins}m / 240m
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">NOT RUN</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span
                          className={
                            s.dora_dr_drill_passed
                              ? "text-[var(--emerald-fg)]"
                              : "text-[var(--rose-fg)]"
                          }
                        >
                          {s.dora_dr_drill_passed ? "PASS" : "FAIL"}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                            ready
                              ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                              : "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                          }`}
                        >
                          {ready ? "READY" : "ACTION"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Vertical Timeline 4-Agent Collaboration Trace + Escalation Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Vertical Timeline Trace */}
        <div className="xl:col-span-7 surface-panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                4-Agent Stateful Supervisor Timeline
              </h2>
              {controls.kill_switch && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold text-[var(--rose-fg)] bg-[var(--rose-bg)] border border-[var(--rose-border)]">
                  KILL SWITCH ON
                </span>
              )}
              {controls.shadow_mode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold text-[var(--amber-fg)] bg-[var(--amber-bg)] border border-[var(--amber-border)]">
                  SHADOW DRY-RUN
                </span>
              )}
            </div>
              {run && (
                <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                  {run.run_id} · {run.mode} · Snapshot {run.snapshot_hash} ·{" "}
                  {run.total_latency_ms.toFixed(2)}ms
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleRun}
              disabled={running || readOnly}
              className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{running ? "Running Supervisor..." : "Run 4-Agent Supervisor"}</span>
            </button>
          </div>

          {run ? (
            <div className="p-5">
              <ol className="relative border-l border-[var(--border-strong)] ml-3 space-y-5">
                {run.trace.map((step) => {
                  const skipped = step.status.includes("SKIPPED");
                  const shadow = step.status.includes("SHADOW");
                  const dotTone = skipped
                    ? "bg-[var(--rose-bg)] border-[var(--rose-border)] text-[var(--rose-fg)]"
                    : shadow
                    ? "bg-[var(--amber-bg)] border-[var(--amber-border)] text-[var(--amber-fg)]"
                    : "bg-[var(--indigo-bg)] border-[var(--indigo-border)] text-[var(--indigo-fg)]";

                  return (
                    <li key={step.step} className="ml-6 space-y-2 text-xs">
                      <span
                        className={`absolute -left-3 flex items-center justify-center w-6 h-6 rounded-full border font-mono text-[11px] font-bold ${dotTone}`}
                      >
                        {step.step}
                      </span>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {step.agent_name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                              skipped
                                ? "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                                : shadow
                                ? "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                                : "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                            }`}
                          >
                            {step.status}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                          {step.latency_ms.toFixed(2)} ms
                        </span>
                      </div>

                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        {step.summary}
                      </p>

                      {step.tool_calls.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {step.tool_calls.map((tc) => (
                            <code
                              key={tc}
                              className="px-2 py-0.5 rounded text-[10.5px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)]"
                            >
                              {tc}
                            </code>
                          ))}
                        </div>
                      )}

                      {step.challenges.length > 0 && (
                        <div className="p-3 rounded-lg bg-[var(--amber-bg)] border border-[var(--amber-border)] space-y-1.5">
                          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--amber-fg)] flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                            Adversarial Inter-Agent Challenge ({step.challenges.length})
                          </div>
                          {step.challenges.map((ch) => (
                            <p key={ch} className="text-[var(--text-primary)] leading-snug">
                              {ch}
                            </p>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="p-6 text-xs text-[var(--text-muted)]">
              Execute the 4-Agent Supervisor to inspect the live collaboration trace.
            </div>
          )}
        </div>

        {/* Escalation Queue */}
        <div className="xl:col-span-5 surface-panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--rose-fg)]" aria-hidden="true" />
              SLA &amp; Cutover Escalation Queue
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {critic?.escalations.length ?? 0} Open
            </span>
          </div>

          {critic?.escalations && critic.escalations.length > 0 ? (
            <div className="divide-y divide-[var(--border-hairline)]">
              {critic.escalations.map((e) => (
                <div key={e.ticket_id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold border ${
                        e.severity === "SEV-1"
                          ? "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                          : "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                      }`}
                    >
                      {e.ticket_id} · {e.severity}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                      Runway:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {e.breach_runway_days !== null
                          ? `${e.breach_runway_days}d`
                          : "Steady-State"}
                      </strong>
                    </span>
                  </div>

                  <div className="font-semibold text-[var(--text-primary)]">{e.title}</div>

                  <ul className="space-y-0.5 text-[11.5px] text-[var(--text-muted)]">
                    {e.mitigation_options.slice(0, 3).map((m) => (
                      <li key={m}>• {m}</li>
                    ))}
                  </ul>

                  <div>
                    <button
                      type="button"
                      onClick={() => onJumpCitation(e.citation)}
                      className="px-2 py-0.5 rounded text-[10.5px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--indigo-fg)] hover:border-[var(--indigo-border)] cursor-pointer"
                    >
                      {e.citation.tag} ↗
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 text-xs text-[var(--text-muted)]">
              Run the 4-Agent Supervisor (with Kill Switch OFF) to populate escalations.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
