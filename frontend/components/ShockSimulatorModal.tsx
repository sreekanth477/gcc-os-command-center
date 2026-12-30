"use client";

import React, { useState } from "react";
import { Flame, Play, ShieldCheck, X } from "lucide-react";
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

  if (!open) return null;

  async function handleSimulate() {
    if (!useAttrition && !useDelay && !useP1) {
      onNotify("err", "Enable at least one shock scenario to simulate.");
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
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
      <div className="panel max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[var(--amber-fg)]" />
            <div>
              <h2 className="text-base font-bold">
                What-If Operational Shock Simulator (In-Memory Sandbox)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Deep-copies live SQLite state, applies multi-vector shocks, and computes Baseline
                vs. Post-Shock deltas without mutating operational tables.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shock Simulator"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shock Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="panel-elevated p-3 space-y-2">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={useAttrition}
                onChange={(e) => setUseAttrition(e.target.checked)}
              />
              1. GCC Attrition Shock (-N FTEs)
            </label>
            <div className="flex items-center gap-2">
              <select
                value={attritionSquad}
                disabled={!useAttrition}
                onChange={(e) => setAttritionSquad(e.target.value)}
                className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex-1"
              >
                {squads.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.name}
                  </option>
                ))}
              </select>
              <select
                value={attritionFtes}
                disabled={!useAttrition}
                onChange={(e) => setAttritionFtes(Number(e.target.value))}
                className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    -{n} FTE
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="panel-elevated p-3 space-y-2">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={useDelay}
                onChange={(e) => setUseDelay(e.target.checked)}
              />
              2. Shared-Service Delay (SQD-06)
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">InfoSec / DevSecOps slip:</span>
              <select
                value={delayDays}
                disabled={!useDelay}
                onChange={(e) => setDelayDays(Number(e.target.value))}
                className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono"
              >
                {[7, 14, 21].map((d) => (
                  <option key={d} value={d}>
                    +{d} days
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="panel-elevated p-3 space-y-2">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={useP1}
                onChange={(e) => setUseP1(e.target.checked)}
              />
              3. P1 DORA Major Incident
            </label>
            <select
              value={p1Squad}
              disabled={!useP1}
              onChange={(e) => setP1Squad(e.target.value)}
              className="w-full px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            >
              {squads.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {loading ? "Computing Counterfactual..." : "Run Baseline vs. Post-Shock Simulation"}
          </button>
          {result && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono bg-[var(--green-bg)] text-[var(--green-fg)] border border-[var(--green-border)]">
              <ShieldCheck className="w-3.5 h-3.5" />
              SQLite Baseline Untouched (persisted={String(result.persisted)} ·{" "}
              {result.baseline_hash} → {result.post_hash})
            </span>
          )}
        </div>

        {result && (
          <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
            {/* Baseline vs Post-Shock Delta Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
              {result.kpi_deltas.map((d) => {
                const worse = d.direction === "worse";
                const better = d.direction === "better";
                return (
                  <div key={d.metric} className="panel-elevated p-3 text-xs space-y-1">
                    <div className="text-[11px] text-[var(--text-muted)] font-medium">
                      {d.label}
                    </div>
                    <div className="flex items-baseline justify-between gap-2 font-mono">
                      <span className="text-[var(--text-muted)]">
                        {fmtVal(d.baseline, d.unit)} →{" "}
                        <strong className="text-[var(--text-primary)]">
                          {fmtVal(d.post, d.unit)}
                        </strong>
                      </span>
                      <span
                        className={`font-bold ${
                          worse
                            ? "text-[var(--red-fg)]"
                            : better
                            ? "text-[var(--green-fg)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {d.delta > 0 ? "+" : ""}
                        {fmtVal(d.delta, d.unit)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Squad Delta Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Impacted Squads ({result.squad_deltas.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.squad_deltas.map((s) => (
                  <div key={s.squad_id} className="panel-elevated p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">
                        <span className="font-mono text-[var(--accent)]">{s.squad_id}</span> ·{" "}
                        {s.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <RagBadge rag={s.rag[0]} />
                        <span className="font-mono">→</span>
                        <RagBadge rag={s.rag[1]} />
                      </div>
                    </div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)] flex flex-wrap gap-3">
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
                            s.gate[1] === "BLOCKED_BY_POLICY" ? "text-[var(--red-fg)]" : ""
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

            {/* Deterministic Recovery Plan */}
            <div className="p-3 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-xs space-y-1">
              <div className="font-bold uppercase tracking-wider text-[var(--accent)]">
                Recommended SteerCo Recovery Plan
              </div>
              {result.recovery_plan.map((item) => (
                <div key={item}>• {item}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
