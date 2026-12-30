"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Flame, Play, ShieldCheck, X } from "lucide-react";
import type { RoleOption, ShockResponse, SquadDetail } from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { RagBadge, formatUsd } from "./Badges";

interface Props {
  open: boolean;
  onClose: () => void;
  squads: SquadDetail[];
  role: RoleOption;
  onAuditRefresh: () => Promise<void>;
  onNotify: (kind: "ok" | "err", msg: string) => void;
}

export function ShockSimulatorModal({
  open,
  onClose,
  squads,
  role,
  onAuditRefresh,
  onNotify,
}: Props) {
  const [useAttrition, setUseAttrition] = useState(true);
  const [attritionSquad, setAttritionSquad] = useState("SQD-02");
  const [attritionFtes, setAttritionFtes] = useState(2);

  const [useDelay, setUseDelay] = useState(true);
  const [delayDays, setDelayDays] = useState(14);

  const [useP1, setUseP1] = useState(true);
  const [p1Squad, setP1Squad] = useState("SQD-01");

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ShockResponse | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSimulate() {
    if (!useAttrition && !useDelay && !useP1) {
      onNotify("err", "Enable at least one shock vector to simulate.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.simulateShock({
        actor_id: role.actor_id,
        actor_role: role.actor_role,
        attrition: useAttrition ? { squad_id: attritionSquad, ftes: attritionFtes } : undefined,
        shared_service_delay: useDelay
          ? { provider_squad_id: "SQD-06", days: delayDays }
          : undefined,
        p1_incident: useP1 ? { squad_id: p1Squad } : undefined,
      });
      setResult(res);
      await onAuditRefresh();
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      onNotify("err", msg);
    } finally {
      setLoading(false);
    }
  }

  const fmtVal = (val: number, unit: string) =>
    unit === "USD" ? formatUsd(val) : `${val.toFixed(unit === "" ? 0 : 1)}${unit}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shock-drawer-title"
        className="animate-drawer-in w-full max-w-2xl h-dvh bg-[var(--bg-panel)] border-l border-[var(--border-strong)] flex flex-col"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--indigo-bg)] border border-[var(--indigo-border)] text-[var(--indigo-fg)] flex items-center justify-center shrink-0 mt-0.5">
              <Flame className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="shock-drawer-title" className="text-sm font-bold text-[var(--text-primary)]">
                What-If Operational Shock Simulator
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                In-memory counterfactual sandbox (<code className="font-mono">copy.deepcopy</code>)
                — zero mutation to persisted SQLite baseline tables.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close What-If Shock Simulator"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 3 Shock Vector Controls */}
          <div className="space-y-2.5 text-xs">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Configure Shock Vectors
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="surface-elevated p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useAttrition}
                    onChange={(e) => setUseAttrition(e.target.checked)}
                  />
                  <span>Attrition (-FTE)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Attrition target squad"
                    value={attritionSquad}
                    disabled={!useAttrition}
                    onChange={(e) => setAttritionSquad(e.target.value)}
                    className="px-2 py-1 rounded bg-[var(--bg-panel)] border border-[var(--border-hairline)] flex-1 min-w-0 font-mono text-[11px]"
                  >
                    {squads.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Attrition FTE count"
                    value={attritionFtes}
                    disabled={!useAttrition}
                    onChange={(e) => setAttritionFtes(Number(e.target.value))}
                    className="px-2 py-1 rounded bg-[var(--bg-panel)] border border-[var(--border-hairline)] font-mono text-[11px]"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        -{n} FTE
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="surface-elevated p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useDelay}
                    onChange={(e) => setUseDelay(e.target.checked)}
                  />
                  <span>SQD-06 Slip</span>
                </label>
                <select
                  aria-label="Shared service delay days"
                  value={delayDays}
                  disabled={!useDelay}
                  onChange={(e) => setDelayDays(Number(e.target.value))}
                  className="w-full px-2 py-1 rounded bg-[var(--bg-panel)] border border-[var(--border-hairline)] font-mono text-[11px]"
                >
                  {[7, 14, 21].map((d) => (
                    <option key={d} value={d}>
                      +{d} days slip
                    </option>
                  ))}
                </select>
              </div>

              <div className="surface-elevated p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useP1}
                    onChange={(e) => setUseP1(e.target.checked)}
                  />
                  <span>P1 DORA Event</span>
                </label>
                <select
                  aria-label="P1 incident target squad"
                  value={p1Squad}
                  disabled={!useP1}
                  onChange={(e) => setP1Squad(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[var(--bg-panel)] border border-[var(--border-hairline)] font-mono text-[11px]"
                >
                  {squads.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSimulate}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 h-9 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {loading
                    ? "Simulating Counterfactual..."
                    : "Run Baseline vs. Post-Shock Simulation"}
                </span>
              </button>

              {result && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold bg-[var(--emerald-bg)] text-[var(--emerald-fg)] border border-[var(--emerald-border)]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  persisted={String(result.persisted)} · {result.baseline_hash} →{" "}
                  {result.post_hash}
                </span>
              )}
            </div>
          </div>

          {/* Simulation Delta Output */}
          {result && (
            <div className="space-y-5 pt-3 border-t border-[var(--border-hairline)]">
              {/* 6 Baseline -> Post-Shock Delta Cards */}
              <div className="space-y-2">
                <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Baseline → Post-Shock Program Deltas
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {result.kpi_deltas.map((d) => {
                    const worse = d.direction === "worse";
                    const better = d.direction === "better";
                    return (
                      <div key={d.metric} className="surface-elevated p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] text-[var(--text-muted)] truncate">
                            {d.label}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums font-bold ${
                              worse
                                ? "text-[var(--rose-fg)] bg-[var(--rose-bg)]"
                                : better
                                ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)]"
                                : "text-[var(--text-muted)]"
                            }`}
                          >
                            {d.delta > 0 ? "+" : ""}
                            {fmtVal(d.delta, d.unit)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs">
                          <span className="text-[var(--text-muted)]">
                            {fmtVal(d.baseline, d.unit)}
                          </span>
                          <ArrowRight
                            className="w-3 h-3 text-[var(--text-muted)] shrink-0"
                            aria-hidden="true"
                          />
                          <strong className="text-[var(--text-primary)] text-sm">
                            {fmtVal(d.post, d.unit)}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Impacted Squads Gate Transitions */}
              <div className="space-y-2">
                <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Impacted Squad Gate &amp; RAG Shifts ({result.squad_deltas.length})
                </h3>
                <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] overflow-hidden">
                  {result.squad_deltas.map((s) => (
                    <div
                      key={s.squad_id}
                      className="p-3 bg-[var(--bg-elevated)]/40 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          <span className="font-mono text-[var(--indigo-fg)]">{s.squad_id}</span> ·{" "}
                          {s.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <RagBadge rag={s.rag[0]} compact />
                          <ArrowRight
                            className="w-3 h-3 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                          <RagBadge rag={s.rag[1]} compact />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                        <span>
                          Readiness: {s.readiness[0]}% → <strong>{s.readiness[1]}%</strong>
                        </span>
                        <span>
                          Load: {s.load_pct[0]}% → <strong>{s.load_pct[1]}%</strong>
                        </span>
                        <span>
                          Gate: {s.gate[0]} →{" "}
                          <strong
                            className={
                              s.gate[1] === "BLOCKED_BY_POLICY" ? "text-[var(--rose-fg)]" : ""
                            }
                          >
                            {s.gate[1]}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SteerCo Recovery Plan */}
              <div className="p-3.5 rounded-lg bg-[var(--indigo-bg)] border border-[var(--indigo-border)] text-xs space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--indigo-fg)]">
                  Deterministic SteerCo Recovery Plan
                </div>
                <ul className="space-y-1 text-[var(--text-primary)]">
                  {result.recovery_plan.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
