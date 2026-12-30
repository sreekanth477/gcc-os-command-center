"use client";

import React from "react";
import {
  BookOpenCheck,
  Briefcase,
  FileClock,
  Kanban,
  Moon,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from "lucide-react";
import type { OverviewResponse } from "@/lib/types";

export type TabId = "kt" | "safe" | "critic" | "briefs" | "audit";

interface Props {
  activeTab: TabId;
  onSelectTab: (id: TabId) => void;
  overview: OverviewResponse;
  riskCount: number;
  auditCount: number;
  auditValid: boolean;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}

export function SidebarRail({
  activeTab,
  onSelectTab,
  overview,
  riskCount,
  auditCount,
  auditValid,
  theme,
  onToggleTheme,
}: Props) {
  const { program, kpis, controls, llm, pending_gates } = overview;

  const navItems: {
    id: TabId;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    tone?: "neutral" | "rose" | "amber" | "emerald";
  }[] = [
    {
      id: "kt",
      label: "KT & Phase Gates",
      icon: <BookOpenCheck className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badge:
        pending_gates.length > 0
          ? `${pending_gates.length} Pend`
          : `${kpis.gate_eligible_count} Ready`,
      tone: pending_gates.length > 0 ? "amber" : "emerald",
    },
    {
      id: "safe",
      label: "SAFe 6.0 & ROAM",
      icon: <Kanban className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badge: `${riskCount}`,
      tone: "neutral",
    },
    {
      id: "critic",
      label: "Risk Critic & Trace",
      icon: <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badge:
        kpis.watermelon_count > 0
          ? `${kpis.watermelon_count} WM`
          : `${kpis.red_escalations} RED`,
      tone: kpis.watermelon_count > 0 || kpis.red_escalations > 0 ? "rose" : "neutral",
    },
    {
      id: "briefs",
      label: "C-Suite Briefs",
      icon: <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badge: "CTO·CFO",
      tone: "neutral",
    },
    {
      id: "audit",
      label: "Audit Trail",
      icon: <FileClock className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badge: `${auditCount}`,
      tone: "neutral",
    },
  ];

  const badgeTone: Record<"neutral" | "rose" | "amber" | "emerald", string> = {
    neutral: "text-[var(--text-muted)] bg-[var(--bg-elevated)] border-[var(--border-hairline)]",
    rose: "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]",
    amber: "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]",
    emerald: "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]",
  };

  return (
    <aside
      aria-label="Primary Workspace Navigation"
      className="w-full lg:w-64 shrink-0 bg-[var(--bg-rail)] border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] flex flex-col justify-between lg:sticky lg:top-0 lg:h-dvh"
    >
      <div className="p-4 space-y-5">
        {/* Institutional Brand Identity */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--indigo-solid)] text-white flex items-center justify-center shadow-sm">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight leading-none">GCC-OS</div>
              <div className="text-[10.5px] font-medium text-[var(--text-muted)] mt-0.5">
                Banking Control Plane
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-muted)]">
            {controls.kill_switch
              ? "DET-ONLY"
              : llm.mock
              ? "MOCK_LLM"
              : llm.adapter.toUpperCase()}
          </span>
        </div>

        {/* Compact Program Context Block */}
        <div className="p-3 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-hairline)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {program.short_name}
            </span>
            <span className="text-[10.5px] font-mono font-medium text-[var(--indigo-fg)] shrink-0">
              {program.pi}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
            {program.hq} &amp; {program.ops_hub} → {program.gcc_sites.join(" · ")}
          </div>
          <div className="flex items-center justify-between pt-1 text-[10.5px] font-mono tabular-nums text-[var(--text-secondary)] border-t border-[var(--border-hairline)]">
            <span>Iter {program.current_iteration}</span>
            <span>
              {kpis.fte_onboarded}/{kpis.fte_planned} FTE
            </span>
            <span className="text-[var(--rose-fg)] font-semibold">{kpis.red_escalations} RED</span>
          </div>
        </div>

        {/* Workspace Views */}
        <nav className="space-y-1" aria-label="Workspace Views">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Governance Views
          </div>
          <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative group w-auto lg:w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    active
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel)]"
                  }`}
                >
                  {active && (
                    <span
                      className="hidden lg:block absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-[var(--indigo-solid)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className={active ? "text-[var(--indigo-fg)]" : "text-[var(--text-muted)]"}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums border shrink-0 ${
                        badgeTone[item.tone ?? "neutral"]
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Bottom Rail Footer: Chain Integrity + Quick Theme Switch */}
      <div className="hidden lg:flex flex-col gap-2.5 p-4 border-t border-[var(--border-hairline)]">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck
              className={`w-3.5 h-3.5 ${
                auditValid ? "text-[var(--emerald-fg)]" : "text-[var(--rose-fg)]"
              }`}
              aria-hidden="true"
            />
            <span>SHA-256 Ledger</span>
          </span>
          <span className="font-mono text-[10.5px] text-[var(--emerald-fg)] font-semibold">
            {auditValid ? "VERIFIED" : "BROKEN"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            {theme === "dark" ? (
              <Sun className="w-3.5 h-3.5 text-[var(--amber-fg)]" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[var(--indigo-fg)]" aria-hidden="true" />
            )}
            <span>{theme === "dark" ? "Light Appearance" : "Dark Appearance"}</span>
          </span>
          <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
            {theme}
          </span>
        </button>
      </div>
    </aside>
  );
}
