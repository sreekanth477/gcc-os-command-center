"use client";

import React, { useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import type { RoamStatus, RoleOption, SafeBoardResponse } from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { RoamBadge } from "./Badges";

interface Props {
  board: SafeBoardResponse;
  highlightedId: string | null;
  role: RoleOption;
  onRefresh: () => Promise<void>;
  onNotify: (kind: "ok" | "err", msg: string) => void;
}

const ROAM_CHOICES: RoamStatus[] = ["RESOLVED", "OWNED", "ACCEPTED", "MITIGATED"];

export function TabSafeBoard({ board, highlightedId, role, onRefresh, onNotify }: Props) {
  const [updatingRisk, setUpdatingRisk] = useState<string | null>(null);
  const readOnly = role.actor_role === "RISK_AUDIT";

  async function handleRoamChange(riskId: string, nextStatus: RoamStatus) {
    setUpdatingRisk(riskId);
    try {
      await api.patchRisk(riskId, {
        roam_status: nextStatus,
        note: `Updated to ${nextStatus} by ${role.actor_id}`,
        actor_id: role.actor_id,
        actor_role: role.actor_role,
      });
      await onRefresh();
      onNotify("ok", `Risk ${riskId} ROAM updated to ${nextStatus}`);
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setUpdatingRisk(null);
    }
  }

  const featureAccent: Record<string, string> = {
    DONE: "border-l-[var(--emerald-fg)]",
    IN_PROGRESS: "border-l-[var(--indigo-fg)]",
    BLOCKED: "border-l-[var(--rose-fg)] bg-[var(--rose-bg)]/50",
    PLANNED: "border-l-[var(--border-strong)]",
  };

  const thresholdPosPct = (100 / 130) * 100;

  return (
    <div className="space-y-5">
      {/* Row 1: Capacity vs. 100% Threshold Bar Chart + ART Predictability */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Horizontal Capacity vs 100% Threshold Chart */}
        <div className="xl:col-span-7 surface-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Squad Capacity vs. 100% PI Threshold
              </h2>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                Spotlighting over-allocated squads (&gt;100% capacity) alongside SAFe Flow Metrics
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--emerald-fg)]" /> ≤100%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--amber-fg)]" /> 101–110%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--rose-fg)]" /> &gt;110% Overflow
              </span>
            </div>
          </div>

          <div className="relative space-y-3 pt-1">
            {board.capacity_vs_load.map((c) => {
              const isOverflow = c.load_pct > 110;
              const isOver = c.load_pct > 100;
              const barColor = isOverflow
                ? "var(--rose-fg)"
                : isOver
                ? "var(--amber-fg)"
                : "var(--emerald-fg)";
              const widthPct = Math.min(100, (c.load_pct / 130) * 100);

              return (
                <div key={c.squad_id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-semibold text-[var(--indigo-fg)] shrink-0">
                        {c.squad_id}
                      </span>
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {c.name}
                      </span>
                      {isOverflow && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold text-[var(--rose-fg)] bg-[var(--rose-bg)] border border-[var(--rose-border)]">
                          OVERFLOW
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-[11.5px] shrink-0">
                      <span className="hidden sm:inline text-[var(--text-muted)]">
                        Vel {c.flow.flow_velocity} · {c.flow.flow_time_days}d · Eff{" "}
                        {c.flow.flow_efficiency_pct}%
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {c.load_pts}/{c.capacity_pts}p
                      </span>
                      <strong
                        className={`w-13 text-right ${
                          isOverflow
                            ? "text-[var(--rose-fg)]"
                            : isOver
                            ? "text-[var(--amber-fg)]"
                            : "text-[var(--emerald-fg)]"
                        }`}
                      >
                        {c.load_pct.toFixed(1)}%
                      </strong>
                    </div>
                  </div>

                  <div className="relative h-2.5 rounded bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded transition-all"
                      style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                    />
                    <span
                      className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] opacity-75"
                      style={{ left: `${thresholdPosPct}%` }}
                      title="100% PI Capacity Limit"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SAFe 6.0 ART Predictability Measure */}
        <div className="xl:col-span-5 surface-panel p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                ART Predictability Measure
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border border-[var(--emerald-border)]">
                {board.predictability.program_pct.toFixed(1)}% Program
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
              Committed PI Business Value achieved across{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {board.predictability.committed_objectives}
              </strong>{" "}
              committed objectives (
              <strong className="font-mono text-[var(--text-primary)]">
                {board.predictability.excluded_uncommitted}
              </strong>{" "}
              uncommitted stretch objectives strictly excluded).
            </p>

            <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
              {Object.values(board.predictability.arts).map((art) => (
                <div
                  key={art.art_id}
                  className={`py-3 space-y-2 ${
                    highlightedId === art.art_id ? "ring-highlight rounded px-2" : ""
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      <span className="font-mono text-[var(--indigo-fg)]">{art.art_id}</span> ·{" "}
                      {art.name}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[var(--emerald-fg)]">
                      {art.predictability_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--indigo-solid)]"
                      style={{ width: `${Math.min(100, art.predictability_pct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {art.teams.map((t) => (
                      <span key={t.squad_id}>
                        {t.squad_id}:{" "}
                        <strong className="text-[var(--text-secondary)]">
                          {t.achievement_pct.toFixed(1)}%
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Crisp Multi-Continent Iteration Swimlanes (I1–I5 + IP) */}
      <div className="surface-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Iteration Planning Swimlanes ({board.pi} · I1–I5 + IP)
            </h2>
          </div>
          {board.bottlenecks.length > 0 && (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--amber-bg)] border border-[var(--amber-border)] text-[11px] text-[var(--amber-fg)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono">
                Bottleneck:{" "}
                {board.bottlenecks
                  .map(
                    (b) =>
                      `${b.provider} blocks ${b.count} deliverables in ${b.iteration} (${b.dependency_ids.join(", ")})`
                  )
                  .join(" · ")}
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 text-left text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2.5 px-4 w-52 font-semibold">Squad / Location</th>
                {board.iterations.map((it) => {
                  const isCurrent = it === board.current_iteration;
                  return (
                    <th
                      key={it}
                      className={`py-2.5 px-3 font-mono font-semibold ${
                        isCurrent ? "text-[var(--indigo-fg)] bg-[var(--indigo-bg)]/40" : ""
                      }`}
                    >
                      {it === "IP" ? "IP Buffer" : `Iter ${it.slice(1)}`}
                      {isCurrent ? " · Active" : ""}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {board.rows.map((row) => (
                <tr
                  key={row.squad_id}
                  className={`align-top ${
                    highlightedId === row.squad_id ? "ring-highlight" : ""
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="font-mono text-[11px] font-semibold text-[var(--indigo-fg)]">
                      {row.squad_id} · {row.art}
                    </div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                      {row.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {row.site} · {row.per_iteration_capacity_pts}p/iter
                    </div>
                  </td>

                  {board.iterations.map((it) => {
                    const cell = row.cells[it];
                    const isCurrent = it === board.current_iteration;
                    const over = cell.load_pct !== null && cell.load_pct > 100;
                    return (
                      <td
                        key={it}
                        className={`py-2.5 px-2.5 w-40 ${
                          isCurrent ? "bg-[var(--indigo-bg)]/20" : ""
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                            <span>{cell.points}p</span>
                            {cell.load_pct !== null && (
                              <span
                                className={
                                  over ? "text-[var(--rose-fg)] font-bold" : ""
                                }
                              >
                                {cell.load_pct.toFixed(0)}%
                              </span>
                            )}
                          </div>
                          {cell.features.map((f) => (
                            <div
                              key={f.id}
                              className={`pl-2 pr-2 py-1.5 rounded-r bg-[var(--bg-elevated)] border border-[var(--border-hairline)] border-l-2 text-[11px] leading-snug ${
                                featureAccent[f.status] ?? ""
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                                <span className="font-semibold text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                                  {f.id}
                                </span>
                                <span className="whitespace-nowrap">
                                  {f.points}p ·{" "}
                                  <span
                                    className={
                                      f.status === "BLOCKED"
                                        ? "text-[var(--rose-fg)] font-semibold"
                                        : ""
                                    }
                                  >
                                    {f.status === "IN_PROGRESS" ? "ACTIVE" : f.status}
                                  </span>
                                </span>
                              </div>
                              <div className="font-medium text-[var(--text-primary)] mt-0.5">
                                {f.title}
                              </div>
                              {f.depends_on && (
                                <div className="text-[10px] font-mono text-[var(--amber-fg)] mt-0.5">
                                  ↳ {f.depends_on}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 3: Cross-ART Dependencies + Executive ROAM Risk Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Dependencies Ledger */}
        <div className="xl:col-span-6 surface-panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Cross-ART &amp; HQ Dependencies
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {board.dependencies.length} Tracked
            </span>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {board.dependencies.map((d) => (
              <div
                key={d.id}
                className={`px-5 py-3 text-xs space-y-1 ${
                  highlightedId === d.id ? "ring-highlight bg-[var(--indigo-bg)]/30" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <span className="font-bold text-[var(--indigo-fg)]">{d.id}</span>
                    <span className="text-[var(--text-secondary)]">{d.from_squad}</span>
                    <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" />
                    <span className="text-[var(--text-secondary)]">{d.to_squad}</span>
                    {d.cross_art && (
                      <span className="px-1.5 py-0.2 rounded text-[9.5px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                        CROSS-ART
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    {d.slip_days > 0 && (
                      <span className="text-[11px] font-semibold text-[var(--rose-fg)]">
                        +{d.slip_days}d slip
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        d.status === "BLOCKED"
                          ? "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                          : d.status === "AT_RISK"
                          ? "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                          : "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                </div>
                <div className="font-medium text-[var(--text-primary)]">{d.feature}</div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  Needed {d.needed_iteration} · Planned {d.planned_iteration} · {d.from_label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Executive ROAM Risk Table */}
        <div className="xl:col-span-6 surface-panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Executive ROAM Risk Board
            </h3>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Inline Governance Ownership
            </span>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {board.risks.map((r) => {
              const sevDot =
                r.severity === "HIGH"
                  ? "bg-[var(--rose-fg)]"
                  : r.severity === "MEDIUM"
                  ? "bg-[var(--amber-fg)]"
                  : "bg-[var(--emerald-fg)]";

              return (
                <div
                  key={r.id}
                  className="px-5 py-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className={`w-1.5 h-1.5 rounded-full ${sevDot}`} aria-hidden="true" />
                      <span className="font-semibold text-[var(--indigo-fg)]">{r.id}</span>
                      <span className="text-[var(--text-muted)]">
                        {r.squad_id} · {r.severity}
                      </span>
                    </div>
                    <div className="font-medium text-[var(--text-primary)]">{r.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{r.owner}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <RoamBadge status={r.roam_status} />
                    <select
                      aria-label={`ROAM status for ${r.id}`}
                      value={r.roam_status}
                      disabled={readOnly || updatingRisk === r.id}
                      onChange={(e) => handleRoamChange(r.id, e.target.value as RoamStatus)}
                      className="px-2 py-1 rounded-md text-[11px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
                    >
                      {ROAM_CHOICES.map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
