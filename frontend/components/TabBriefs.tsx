"use client";

import React, { useState } from "react";
import { CheckCircle2, Download, ExternalLink, FileSpreadsheet, FileText } from "lucide-react";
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
      <div className="panel p-6 text-xs text-[var(--text-muted)]">
        No executive brief synthesized yet. Run the 4-Agent Orchestrator (with Kill Switch OFF) to
        generate CTO, CFO, and VP Operations briefs.
      </div>
    );
  }

  const active = brief.briefs[persona];

  return (
    <div className="space-y-4">
      {/* Financial & Dual-Run Telemetry Strip + SteerCo Pack Downloads */}
      <div className="panel p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-bold">
              C-Suite Executive Briefs & SteerCo Pack Exporter
            </h2>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--green-bg)] text-[var(--green-fg)] border border-[var(--green-border)] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {brief.citation_coverage_pct.toFixed(0)}% Evidence-Cited · Snapshot{" "}
              {brief.snapshot_hash}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-mono text-[var(--text-muted)]">
            <span>
              Quarterly Budget: <strong className="text-[var(--text-primary)]">{formatUsd(budget.quarterly_usd)}</strong>
            </span>
            <span>
              Spent: <strong className="text-[var(--text-primary)]">{formatUsd(budget.spent_to_date_usd)}</strong> ({budget.spent_pct}%)
            </span>
            <span>
              Projected: <strong className="text-[var(--amber-fg)]">{formatUsd(budget.projected_quarter_spend_usd)}</strong>
            </span>
            <span>
              Cost of Delay: <strong className="text-[var(--red-fg)]">{formatUsd(budget.cost_of_delay_total_usd)}</strong>
            </span>
            <span>
              Dual-Run Burn: <strong className="text-[var(--text-primary)]">{formatUsd(budget.dual_run_cost_per_day_usd)}/day</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={api.steercoExportUrl("md")}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" />
            Download SteerCo Pack (.md)
          </a>
          <a
            href={api.steercoExportUrl("json")}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Download SteerCo Pack (.json)
          </a>
        </div>
      </div>

      {/* Persona Switcher Tabs */}
      <div className="panel p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["cto", "CTO Brief (Architecture, Gates & Bottlenecks)"],
                ["cfo", "CFO Brief (Run-Rate, Dual-Run & Cost of Delay)"],
                ["vp_ops", "VP Operations Brief (SLA, DORA & ART Predictability)"],
              ] as [PersonaKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPersona(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                  persona === key
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {brief.brief_id} · Click any citation tag to inspect live entity
          </span>
        </div>

        {/* Headline */}
        <div className="panel-elevated p-3.5 border-l-4 border-l-[var(--accent)]">
          <div className="text-[11px] uppercase tracking-wider font-bold text-[var(--accent)]">
            {active.persona} Executive Headline
          </div>
          <p className="text-sm font-semibold mt-0.5">{active.headline}</p>
        </div>

        {/* Evidence-Cited Bullets */}
        <div className="space-y-2.5">
          {active.bullets.map((b, idx) => (
            <div key={`${persona}-${idx}`} className="panel-elevated p-3.5 space-y-2 text-xs">
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">• {b.text}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {b.citations.map((c) => (
                  <button
                    key={c.tag}
                    type="button"
                    onClick={() => onJumpCitation(c)}
                    title={`Jump to ${c.ref_type} ${c.ref_id}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {c.tag}
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
