"use client";

import React, { useState } from "react";
import { CheckCircle2, Download, ExternalLink, FileSpreadsheet } from "lucide-react";
import type { BriefRecord, BudgetMetrics, CitationTag } from "@/lib/types";
import { api } from "@/lib/api";
import { formatUsd } from "./Badges";

interface Props {
  brief: BriefRecord | null;
  budget: BudgetMetrics;
  onJumpCitation: (c: CitationTag) => void;
}

type PersonaKey = "cto" | "cfo" | "vp_ops";

export function TabBriefs({ brief, budget, onJumpCitation }: Props) {
  const [persona, setPersona] = useState<PersonaKey>("cto");

  if (!brief) {
    return (
      <div className="surface-panel p-8 text-xs text-[var(--text-muted)]">
        No executive brief synthesized yet. Run the 4-Agent Supervisor (with Kill Switch OFF) to
        generate CTO, CFO, and VP of Operations Steering Committee narratives.
      </div>
    );
  }

  const active = brief.briefs[persona];

  return (
    <div className="space-y-5">
      {/* Financial & Dual-Run Telemetry Strip */}
      <div className="surface-panel grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
        <div className="p-4">
          <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Quarterly Budget
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5">
            {formatUsd(budget.quarterly_usd)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Spent to Date
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5">
            {formatUsd(budget.spent_to_date_usd)}{" "}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              ({budget.spent_pct.toFixed(1)}%)
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Projected Run-Rate
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-[var(--amber-fg)] mt-0.5">
            {formatUsd(budget.projected_quarter_spend_usd)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Cost of Delay
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-[var(--rose-fg)] mt-0.5">
            {formatUsd(budget.cost_of_delay_total_usd)}
          </div>
        </div>
        <div className="p-4 col-span-2 sm:col-span-1">
          <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Active Dual-Run Burn
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5">
            {formatUsd(budget.dual_run_cost_per_day_usd)}
            <span className="text-xs font-normal text-[var(--text-muted)]">/day</span>
          </div>
        </div>
      </div>

      {/* Editorial Executive Memo Sheet */}
      <article className="surface-panel overflow-hidden">
        {/* Toolbar: Persona Segmented Tabs + Prominent SteerCo Pack Exports */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-elevated)]/40">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="C-Suite Persona Briefs">
            {(
              [
                ["cto", "CTO · Architecture & Gates"],
                ["cfo", "CFO · Run-Rate & Cost of Delay"],
                ["vp_ops", "VP Operations · SLA, DORA & Flow"],
              ] as [PersonaKey, string][]
            ).map(([key, label]) => {
              const isActive = persona === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPersona(key)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[var(--bg-panel)] text-[var(--text-primary)] font-semibold border border-[var(--border-strong)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={api.steercoExportUrl("md")}
              download
              className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export SteerCo (.md)</span>
            </a>
            <a
              href={api.steercoExportUrl("json")}
              download
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Export (.json)</span>
            </a>
          </div>
        </div>

        {/* Memo Body */}
        <div className="p-6 lg:p-8 max-w-5xl space-y-6">
          {/* Masthead */}
          <div className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
              <span>
                STEERING COMMITTEE MEMORANDUM · {brief.brief_id} · SNAPSHOT {brief.snapshot_hash}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--emerald-bg)] text-[var(--emerald-fg)] border border-[var(--emerald-border)]">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {brief.citation_coverage_pct.toFixed(0)}% Deterministic Evidence-Cited
              </span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              {active.persona} Executive Assessment
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--indigo-solid)] pl-3.5">
              {active.headline}
            </p>
          </div>

          {/* Hairline-Divided Editorial Findings with Clickable Inline Evidence Chips */}
          <ol className="divide-y divide-[var(--border-hairline)]">
            {active.bullets.map((b, idx) => (
              <li key={`${persona}-${idx}`} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                <div className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-muted)] mt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <div className="space-y-2 min-w-0">
                    <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">
                      {b.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.citations.map((c) => (
                        <button
                          key={c.tag}
                          type="button"
                          onClick={() => onJumpCitation(c)}
                          title={`Inspect live ${c.ref_type} ${c.ref_id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono tabular-nums font-medium bg-[var(--indigo-bg)] text-[var(--indigo-fg)] border border-[var(--indigo-border)] hover:opacity-90 cursor-pointer transition-opacity"
                        >
                          <span>{c.tag}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </article>
    </div>
  );
}
