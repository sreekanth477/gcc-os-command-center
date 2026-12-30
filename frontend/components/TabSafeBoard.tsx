"use client";

import React, { useState } from "react";
import { AlertTriangle, ArrowRight, GitBranch, Layers, ShieldAlert } from "lucide-react";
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

  const featureStatusColor: Record<string, string> = {
    DONE: "text-[var(--green-fg)] border-[var(--green-border)] bg-[var(--green-bg)]",
    IN_PROGRESS: "text-[var(--accent)] border-[var(--border-strong)] bg-[var(--accent-soft)]",
    BLOCKED: "text-[var(--red-fg)] border-[var(--red-border)] bg-[var(--red-bg)]",
    PLANNED: "text-[var(--text-muted)] border-[var(--border-subtle)] bg-[var(--bg-elevated)]",
  };

  return (
    <div className="space-y-4">
      {/* Bottleneck alert banner */}
      {board.bottlenecks.length > 0 && (
        <div className="p-3 rounded-lg border border-[var(--amber-border)] bg-[var(--amber-bg)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--amber-fg)] shrink-0" />
            <span>
              <strong className="text-[var(--amber-fg)]">Shared-Service Bottleneck Detected:</strong>{" "}
              {board.bottlenecks.map((b) => (
                <span key={`${b.provider}-${b.iteration}`} className="font-mono">
                  {b.provider} blocks {b.count} downstream deliverables in {b.iteration} (
                  {b.dependency_ids.join(", ")} → {b.consumers.join(", ")})
                </span>
              ))}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {board.pi} · Active Iteration {board.current_iteration}
          </span>
        </div>
      )}

      {/* Multi-Continent Iteration Planning Board (Iter 1–5 + IP) */}
      <div className="panel p-4 space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[var(--accent)]" />
            Multi-Continent SAFe 6.0 Iteration Planning Board ({board.pi}: I1–I5 + IP)
          </h2>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            DONE · IN_PROGRESS · BLOCKED · PLANNED
          </span>
        </div>

        <table className="w-full min-w-[980px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-left text-[11px] uppercase text-[var(--text-muted)]">
              <th className="py-2 pr-3 w-52">Squad / Site / ART</th>
              {board.iterations.map((it) => (
                <th
                  key={it}
                  className={`py-2 px-2 font-mono ${
                    it === board.current_iteration ? "text-[var(--accent)] font-bold" : ""
                  }`}
                >
                  {it === "IP" ? "IP (Innovation)" : `Iter ${it.slice(1)}`}
                  {it === board.current_iteration ? " ★" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.rows.map((row) => (
              <tr
                key={row.squad_id}
                className={`border-b border-[var(--border-subtle)] align-top ${
                  highlightedId === row.squad_id ? "ring-highlight" : ""
                }`}
              >
                <td className="py-2.5 pr-3">
                  <div className="font-mono font-bold text-[var(--accent)]">
                    {row.squad_id} · {row.art}
                  </div>
                  <div className="font-semibold">{row.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {row.site} · {row.per_iteration_capacity_pts} pts/iter
                  </div>
                </td>
                {board.iterations.map((it) => {
                  const cell = row.cells[it];
                  const over = cell.load_pct !== null && cell.load_pct > 100;
                  return (
                    <td key={it} className="py-2 px-1.5 w-40">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                          <span>{cell.points} pts</span>
                          {cell.load_pct !== null && (
                            <span className={over ? "text-[var(--red-fg)] font-bold" : ""}>
                              {cell.load_pct.toFixed(0)}%
                            </span>
                          )}
                        </div>
                        {cell.features.map((f) => (
                          <div
                            key={f.id}
                            className={`p-1.5 rounded border text-[11px] leading-snug ${
                              featureStatusColor[f.status] ?? ""
                            }`}
                          >
                            <div className="flex items-center justify-between font-mono text-[10px]">
                              <span className="font-bold">{f.id}</span>
                              <span>{f.points}p · {f.status}</span>
                            </div>
                            <div className="font-medium mt-0.5 text-[var(--text-primary)]">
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

      {/* Capacity vs Load SVG Chart + ART Predictability */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Squad Capacity vs. Load % & SAFe Flow Metrics
            </h3>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              100% PI Capacity Threshold
            </span>
          </div>

          <div className="space-y-2.5">
            {board.capacity_vs_load.map((c) => {
              const over = c.load_pct > 100;
              const barColor =
                c.load_pct > 110
                  ? "var(--red-fg)"
                  : over
                  ? "var(--amber-fg)"
                  : "var(--green-fg)";
              const scaled = Math.min(100, (c.load_pct / 130) * 100);
              const thresholdPos = (100 / 130) * 100;
              return (
                <div key={c.squad_id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[var(--accent)]">{c.squad_id}</strong>{" "}
                      {c.name}
                    </span>
                    <span className="font-mono">
                      {c.load_pts}/{c.capacity_pts} pts ·{" "}
                      <strong className={over ? "text-[var(--red-fg)]" : "text-[var(--green-fg)]"}>
                        {c.load_pct.toFixed(1)}%
                      </strong>{" "}
                      <span className="text-[11px] text-[var(--text-muted)]">
                        (Vel {c.flow.flow_velocity} · Time {c.flow.flow_time_days}d · Eff{" "}
                        {c.flow.flow_efficiency_pct}%)
                      </span>
                    </span>
                  </div>
                  <svg className="w-full h-3.5" viewBox="0 0 100 8" preserveAspectRatio="none">
                    <rect x="0" y="1" width="100" height="6" rx="2" fill="var(--bg-subtle)" />
                    <rect x="0" y="1" width={scaled} height="6" rx="2" fill={barColor} />
                    <line
                      x1={thresholdPos}
                      y1="0"
                      x2={thresholdPos}
                      y2="8"
                      stroke="var(--text-primary)"
                      strokeWidth="0.6"
                      strokeDasharray="1.5,1"
                    />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              SAFe 6.0 ART Predictability Measure
            </h3>
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[var(--green-bg)] text-[var(--green-fg)] border border-[var(--green-border)]">
              Program: {board.predictability.program_pct.toFixed(1)}%
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {board.predictability.method} ({board.predictability.committed_objectives} committed
            objectives counted;{" "}
            <strong className="text-[var(--text-primary)]">
              {board.predictability.excluded_uncommitted} uncommitted objectives excluded
            </strong>
            ).
          </p>
          <div className="space-y-2">
            {Object.values(board.predictability.arts).map((art) => (
              <div
                key={art.art_id}
                className={`panel-elevated p-3 space-y-1.5 ${
                  highlightedId === art.art_id ? "ring-highlight" : ""
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    <span className="font-mono text-[var(--accent)]">{art.art_id}</span> ·{" "}
                    {art.name}
                  </span>
                  <span className="font-mono font-bold text-[var(--green-fg)]">
                    {art.predictability_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {art.teams.map((t) => (
                    <span
                      key={t.squad_id}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                    >
                      {t.squad_id}: {t.achievement_pct.toFixed(1)}%
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cross-ART Dependency Tracker + Interactive ROAM Risk Board */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="panel p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <GitBranch className="w-4 h-4 text-[var(--accent)]" />
            Cross-ART & HQ Dependency Tracker ({board.dependencies.length})
          </h3>
          <div className="space-y-2">
            {board.dependencies.map((d) => (
              <div
                key={d.id}
                className={`panel-elevated p-2.5 text-xs space-y-1 ${
                  highlightedId === d.id ? "ring-highlight" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-[var(--accent)]">{d.id}</span>
                    <span>{d.from_squad}</span>
                    <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" />
                    <span>{d.to_squad}</span>
                    {d.cross_art && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-[var(--accent-soft)] text-[var(--accent)]">
                        CROSS-ART
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    {d.slip_days > 0 && (
                      <span className="text-[var(--red-fg)] font-bold">+{d.slip_days}d slip</span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        d.status === "BLOCKED"
                          ? "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                          : d.status === "AT_RISK"
                          ? "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                          : "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                </div>
                <div className="font-medium">{d.feature}</div>
                <div className="text-[11px] text-[var(--text-muted)] font-mono">
                  Needed {d.needed_iteration} · Planned {d.planned_iteration} · Provider:{" "}
                  {d.from_label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[var(--accent)]" />
              Interactive ROAM Risk Board ({board.risks.length})
            </h3>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              RESOLVED · OWNED · ACCEPTED · MITIGATED
            </span>
          </div>

          <div className="space-y-2">
            {board.risks.map((r) => (
              <div key={r.id} className="panel-elevated p-2.5 text-xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[var(--accent)]">
                      {r.id} · {r.squad_id} · {r.severity}
                    </span>
                    <div className="font-medium mt-0.5">{r.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Owner: {r.owner}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <RoamBadge status={r.roam_status} />
                    <select
                      aria-label={`ROAM status for ${r.id}`}
                      value={r.roam_status}
                      disabled={readOnly || updatingRisk === r.id}
                      onChange={(e) => handleRoamChange(r.id, e.target.value as RoamStatus)}
                      className="px-1.5 py-1 rounded text-[11px] font-mono bg-[var(--bg-surface)] border border-[var(--border-strong)] cursor-pointer disabled:opacity-45"
                    >
                      {ROAM_CHOICES.map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
