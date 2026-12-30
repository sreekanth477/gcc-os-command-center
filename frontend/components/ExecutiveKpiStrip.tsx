"use client";

import React from "react";
import type { BudgetMetrics, KpiBlock } from "@/lib/types";
import { formatUsd } from "./Badges";

interface Props {
  kpis: KpiBlock;
  budget: BudgetMetrics;
}

export function ExecutiveKpiStrip({ kpis, budget }: Props) {
  const maturityPct = Math.min(100, Math.max(0, kpis.gcc_maturity.score));
  const predPct = Math.min(100, Math.max(0, kpis.art_predictability_pct));
  const readyPct = Math.min(100, Math.max(0, kpis.avg_readiness_pct));

  return (
    <section
      aria-label="Program Key Performance Indicators"
      className="surface-panel grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]"
    >
      {/* KPI 1: GCC Maturity */}
      <div className="px-4 py-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            GCC Maturity Index
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--indigo-bg)] text-[var(--indigo-fg)] border border-[var(--indigo-border)]">
            {kpis.gcc_maturity.label}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {kpis.gcc_maturity.score.toFixed(1)}
            <span className="text-xs font-normal text-[var(--text-muted)]"> / 100</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            L4 Target: 75.0
          </span>
        </div>
        <div className="relative h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--indigo-solid)]"
            style={{ width: `${maturityPct}%` }}
          />
          <span
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] opacity-60"
            style={{ left: "75%" }}
            title="L4 Optimize threshold (75.0)"
          />
        </div>
      </div>

      {/* KPI 2: ART Predictability */}
      <div className="px-4 py-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
            SAFe Predictability
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap shrink-0 ${
              predPct >= 80
                ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                : "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
            }`}
          >
            {predPct >= 80 ? "Target ≥80%" : "<80% Target"}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {kpis.art_predictability_pct.toFixed(1)}%
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            Committed BV Only
          </span>
        </div>
        <div className="relative h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--emerald-fg)]"
            style={{ width: `${predPct}%` }}
          />
          <span
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] opacity-60"
            style={{ left: "80%" }}
            title="SAFe 80% healthy predictability threshold"
          />
        </div>
      </div>

      {/* KPI 3: Avg KT Readiness */}
      <div className="px-4 py-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Avg KT Readiness
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
            {kpis.gate_eligible_count} Gate-Eligible
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums tracking-tight">
            {kpis.avg_readiness_pct.toFixed(1)}%
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {kpis.fte_onboarded}/{kpis.fte_planned} FTE ({kpis.fte_ratio_pct.toFixed(1)}%)
          </span>
        </div>
        <div className="relative h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--amber-fg)]"
            style={{ width: `${readyPct}%` }}
          />
          <span
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] opacity-60"
            style={{ left: "85%" }}
            title="85.0% Autonomous Steady-State Gate Threshold"
          />
        </div>
      </div>

      {/* KPI 4: Active Escalations & Dual-Run Burn */}
      <div className="px-4 py-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
            Active Escalations
          </span>
          {kpis.watermelon_count > 0 ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-[var(--rose-fg)] bg-[var(--rose-bg)] border border-[var(--rose-border)] whitespace-nowrap shrink-0">
              {kpis.watermelon_count} Watermelon
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border border-[var(--emerald-border)] whitespace-nowrap shrink-0">
              0 Watermelons
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-[var(--rose-fg)] whitespace-nowrap">
            {kpis.red_escalations} RED
            <span className="text-xs font-normal text-[var(--text-muted)]">
              {" "}
              · {kpis.amber_count} AMB
            </span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
            {formatUsd(budget.dual_run_cost_per_day_usd)}/d burn
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-0.5">
          <span className="whitespace-nowrap">Cost of Delay Exposure</span>
          <span className="font-mono tabular-nums font-semibold text-[var(--rose-fg)] whitespace-nowrap">
            {formatUsd(budget.cost_of_delay_total_usd)}
          </span>
        </div>
      </div>
    </section>
  );
}
