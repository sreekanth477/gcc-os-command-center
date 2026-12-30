"use client";

import React from "react";
import {
  Activity,
  AlertOctagon,
  Eye,
  Flame,
  Moon,
  Plus,
  Power,
  RotateCcw,
  Shield,
  Sun,
  UserCheck,
} from "lucide-react";
import type { OverviewResponse, RoleOption } from "@/lib/types";
import { ROLE_OPTIONS } from "@/lib/types";

interface Props {
  overview: OverviewResponse;
  role: RoleOption;
  onRoleChange: (r: RoleOption) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onOpenShock: () => void;
  onOpenIngest: () => void;
  onToggleKillSwitch: () => void;
  onToggleShadowMode: () => void;
  onResetDemo: () => void;
  busy: boolean;
}

export function TopGovernanceBar({
  overview,
  role,
  onRoleChange,
  theme,
  onToggleTheme,
  onOpenShock,
  onOpenIngest,
  onToggleKillSwitch,
  onToggleShadowMode,
  onResetDemo,
  busy,
}: Props) {
  const { program, kpis, controls, llm } = overview;
  const readOnly = role.actor_role === "RISK_AUDIT";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
      <div className="max-w-[1600px] mx-auto px-4 py-2.5 flex flex-col gap-2.5">
        {/* Row 1: Program badge + 4 KPI pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--accent-soft)] border border-[var(--border-strong)]">
              <Shield className="w-4 h-4 text-[var(--accent)]" />
              <span className="font-bold text-xs tracking-wide uppercase text-[var(--accent)]">
                GCC-OS
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {program.short_name}
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {program.pi} · Iter {program.current_iteration} · {program.hq} / {program.ops_hub} →{" "}
              {program.gcc_sites.join(" & ")} ({kpis.fte_onboarded}/{kpis.fte_planned} FTE)
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
              {controls.kill_switch
                ? "MODE: DETERMINISTIC_ONLY"
                : llm.mock
                ? "MOCK_LLM=true"
                : `LIVE:${llm.adapter.toUpperCase()}`}
            </span>
          </div>

          {/* 4 Mandatory KPI Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="panel-elevated px-3 py-1 flex items-center gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">GCC Maturity</span>
              <span className="text-xs font-bold font-mono text-[var(--accent)]">
                {kpis.gcc_maturity.label} ({kpis.gcc_maturity.score.toFixed(1)})
              </span>
            </div>
            <div className="panel-elevated px-3 py-1 flex items-center gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">ART Predictability</span>
              <span className="text-xs font-bold font-mono text-[var(--green-fg)]">
                {kpis.art_predictability_pct.toFixed(1)}%
              </span>
            </div>
            <div className="panel-elevated px-3 py-1 flex items-center gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">Avg KT Readiness</span>
              <span className="text-xs font-bold font-mono text-[var(--text-primary)]">
                {kpis.avg_readiness_pct.toFixed(1)}%
              </span>
            </div>
            <div className="px-3 py-1 rounded-md border flex items-center gap-2 bg-[var(--red-bg)] border-[var(--red-border)]">
              <AlertOctagon className="w-3.5 h-3.5 text-[var(--red-fg)]" />
              <span className="text-[11px] text-[var(--red-fg)] font-medium">Escalations</span>
              <span className="text-xs font-bold font-mono text-[var(--red-fg)]">
                {kpis.red_escalations} RED · {kpis.watermelon_count} Watermelon
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Role View Switcher + Action & Control buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--accent)]" />
            <label htmlFor="role-switcher" className="text-xs font-medium text-[var(--text-muted)]">
              Active Governance Role:
            </label>
            <select
              id="role-switcher"
              value={role.actor_role}
              onChange={(e) => {
                const next = ROLE_OPTIONS.find((r) => r.actor_role === e.target.value);
                if (next) onRoleChange(next);
              }}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.actor_role} value={opt.actor_role}>
                  {opt.label} [{opt.actor_id}]
                </option>
              ))}
            </select>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent)]">
              {role.badge} · {role.actor_id}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenShock}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-fg)] hover:opacity-90 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              What-If Shock Simulator
            </button>

            <button
              type="button"
              onClick={onOpenIngest}
              disabled={readOnly}
              title={readOnly ? "Read-only role cannot ingest operational updates" : "Ingest live KT notes, slip, or P1 update"}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              Ingest Update
            </button>

            <button
              type="button"
              onClick={onToggleKillSwitch}
              disabled={busy || readOnly}
              aria-pressed={controls.kill_switch}
              title="Server-enforced Global Kill Switch (forces deterministic-only execution)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                controls.kill_switch
                  ? "bg-[var(--red-bg)] border-[var(--red-border)] text-[var(--red-fg)]"
                  : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              Kill Switch: {controls.kill_switch ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={onToggleShadowMode}
              disabled={busy || readOnly}
              aria-pressed={controls.shadow_mode}
              title="Server-enforced Shadow Mode (runs 4-agent trace without mutating persisted RAG/ROAM)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                controls.shadow_mode
                  ? "bg-[var(--amber-bg)] border-[var(--amber-border)] text-[var(--amber-fg)]"
                  : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Shadow Mode: {controls.shadow_mode ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Dark/Light Theme"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              disabled={busy || readOnly}
              title="Restore golden Project Meridian seed baseline"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>

            {busy && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--accent)]">
                <Activity className="w-3.5 h-3.5 animate-pulse" />
                sync
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
