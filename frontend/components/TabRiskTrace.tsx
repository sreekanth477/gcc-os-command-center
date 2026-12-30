"use client";

import React, { useState } from "react";
import {
  AlertOctagon,
  Bot,
  CheckCircle2,
  Clock,
  Play,
  ShieldAlert,
  Swords,
  Wrench,
} from "lucide-react";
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
        `Run ${next.run_id} completed in ${next.mode} (${next.agents_executed} agents, mutations_applied=${next.mutations_applied})`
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
    <div className="space-y-4">
      {/* Execution Banner */}
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-bold">
              4-Agent Stateful Supervisor & Adversarial Risk Critic
            </h2>
            {run && (
              <span className="px-2 py-0.5 rounded text-[11px] font-mono border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
                {run.run_id} · {run.mode} · {run.total_latency_ms}ms
              </span>
            )}
            {controls.kill_switch && (
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--red-bg)] text-[var(--red-fg)] border border-[var(--red-border)]">
                KILL SWITCH ACTIVE (DETERMINISTIC_ONLY)
              </span>
            )}
            {controls.shadow_mode && (
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--amber-bg)] text-[var(--amber-fg)] border border-[var(--amber-border)]">
                SHADOW MODE (NO RAG/ROAM PERSISTENCE)
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Deterministic Spine → Agent 1 (KT/Runbook) → Agent 2 (SAFe Planner) → Agent 3
            (Adversarial SLA/DORA Critic) → Agent 4 (Cited C-Suite Briefs).
          </p>
        </div>

        <button
          type="button"
          onClick={handleRun}
          disabled={running || readOnly}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? "Executing Supervisor..." : "Execute 4-Agent Supervisor Run"}
        </button>
      </div>

      {/* Watermelon Detector + DORA 4-hr Classification Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--red-fg)] flex items-center gap-1.5">
              <AlertOctagon className="w-4 h-4" />
              Watermelon Detector (Self-Reported GREEN vs. Telemetry RED)
            </h3>
            <span className="text-xs font-mono font-bold text-[var(--red-fg)]">
              {(critic?.watermelons.length ?? fallbackWatermelons.length)} Flagged
            </span>
          </div>

          {critic?.watermelons && critic.watermelons.length > 0 ? (
            critic.watermelons.map((w) => (
              <div
                key={w.squad_id}
                className="p-3.5 rounded-lg border border-[var(--red-border)] bg-[var(--red-bg)] space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{w.squad_id}</span>
                    <span className="font-bold text-sm">{w.name}</span>
                    <WatermelonBadge />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <RagBadge rag={w.self_rag} label="Self" />
                    <span className="font-mono">→</span>
                    <RagBadge rag={w.governed_rag} label="Governed" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                  <span>Readiness: {w.readiness_pct}%</span>
                  <span>· Reverse-KT: {w.reverse_kt_pass_pct}%</span>
                  <span>· Load: {w.load_pct}%</span>
                  <span>· SLA: {w.sla_pct}%</span>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-primary)]">
                  {w.reasons.map((r) => (
                    <li key={`${r.code}-${r.message}`}>
                      <strong className="font-mono">{r.code}:</strong> {r.message}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => onJumpCitation(w.citation)}
                  className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:border-[var(--accent)] cursor-pointer"
                >
                  {w.citation.tag} ↗
                </button>
              </div>
            ))
          ) : fallbackWatermelons.length > 0 ? (
            fallbackWatermelons.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-lg border border-[var(--red-border)] bg-[var(--red-bg)] text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">
                    {s.id} · {s.name} (Deterministic Spine Watermelon Flag)
                  </span>
                  <WatermelonBadge />
                </div>
                <div>
                  Readiness {s.readiness_score}% · Load {s.load_pct}% ·{" "}
                  {s.rag_reasons.map((r) => r.message).join("; ")}
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Zero watermelon statuses detected in current snapshot.
            </p>
          )}
        </div>

        {/* DORA 4-Hour Incident Classification Readiness */}
        <div className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[var(--accent)]" />
              DORA 4-Hour (≤ 240 min) Incident Classification & DR Readiness
            </h3>
          </div>
          <div className="space-y-1.5">
            {squads.map((s) => {
              const dc = s.telemetry.dora_classification;
              const mins = dc.minutes_to_classify;
              const ready = dc.drill_status === "PASS" && mins !== null && mins <= 240;
              return (
                <div
                  key={s.id}
                  className="panel-elevated p-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-[var(--accent)]">{s.id}</span>{" "}
                    <span className="font-medium">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span>Drill: {dc.drill_status}</span>
                    <span>
                      Classify: {mins !== null ? `${mins}m / 240m` : "NOT RUN"}
                    </span>
                    <span>DR: {s.dora_dr_drill_passed ? "PASS" : "FAIL"}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold border ${
                        ready
                          ? "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                          : "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                      }`}
                    >
                      {ready ? "DORA READY" : "ACTION OPEN"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Escalation Queue */}
      {critic?.escalations && critic.escalations.length > 0 && (
        <div className="panel p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-[var(--amber-fg)]" />
            Adversarial Escalation Queue & Cutover Breach Runway ({critic.escalations.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {critic.escalations.map((e) => (
              <div key={e.ticket_id} className="panel-elevated p-3 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-mono font-bold border ${
                      e.severity === "SEV-1"
                        ? "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                        : "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                    }`}
                  >
                    {e.ticket_id} · {e.severity}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Breach Runway:{" "}
                    <strong className="text-[var(--text-primary)]">
                      {e.breach_runway_days !== null ? `${e.breach_runway_days} days` : "Steady-State"}
                    </strong>
                  </span>
                </div>
                <div className="font-semibold">{e.title}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Triggers: {e.triggers.map((t) => t.message).join(" · ")}
                </div>
                <div className="space-y-0.5 text-[11px] text-[var(--text-muted)]">
                  <div className="font-semibold text-[var(--text-secondary)]">
                    Mitigation Options:
                  </div>
                  {e.mitigation_options.map((m) => (
                    <div key={m}>• {m}</div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onJumpCitation(e.citation)}
                  className="px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] cursor-pointer"
                >
                  {e.citation.tag} ↗
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step-by-Step 4-Agent Collaboration Trace */}
      <div className="panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-[var(--accent)]" />
            Chronological 4-Agent Collaboration Trace
          </h3>
          {run && (
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Snapshot {run.snapshot_hash} · {run.created_at}
            </span>
          )}
        </div>

        {run ? (
          <div className="space-y-2.5">
            {run.trace.map((step) => {
              const skipped = step.status.includes("SKIPPED");
              const shadow = step.status.includes("SHADOW");
              return (
                <div key={step.step} className="panel-elevated p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-bold inline-flex items-center justify-center">
                        {step.step}
                      </span>
                      <span className="font-bold">{step.agent_name}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                          skipped
                            ? "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                            : shadow
                            ? "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                            : "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                        }`}
                      >
                        {step.status}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {step.latency_ms.toFixed(2)} ms
                    </span>
                  </div>

                  <p className="text-[var(--text-secondary)]">{step.summary}</p>

                  {step.tool_calls.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      {step.tool_calls.map((tc) => (
                        <span
                          key={tc}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                        >
                          {tc}
                        </span>
                      ))}
                    </div>
                  )}

                  {step.challenges.length > 0 && (
                    <div className="p-2.5 rounded border border-[var(--amber-border)] bg-[var(--amber-bg)] space-y-1">
                      <div className="font-bold text-[11px] text-[var(--amber-fg)] uppercase">
                        Adversarial Challenges Raised ({step.challenges.length})
                      </div>
                      {step.challenges.map((ch) => (
                        <div key={ch} className="text-[var(--text-primary)]">
                          ⚡ {ch}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Click &ldquo;Execute 4-Agent Supervisor Run&rdquo; to generate a fresh trace.
          </div>
        )}
      </div>
    </div>
  );
}
