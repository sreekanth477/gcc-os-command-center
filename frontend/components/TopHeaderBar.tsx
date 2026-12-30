"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  ChevronDown,
  Eye,
  Flame,
  Moon,
  Plus,
  Power,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  UserCheck,
} from "lucide-react";
import type { ControlsState, RoleOption } from "@/lib/types";
import { ROLE_OPTIONS } from "@/lib/types";

interface Props {
  title: string;
  subtitle: string;
  controls: ControlsState;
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

export function TopHeaderBar({
  title,
  subtitle,
  controls,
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const readOnly = role.actor_role === "RISK_AUDIT";
  const hasActiveOverride = controls.kill_switch || controls.shadow_mode;

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  return (
    <div className="sticky top-0 z-30 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-hairline)]">
      {/* Ultra-clean 56px Top Header Bar */}
      <header className="h-14 px-6 flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
                {title}
              </h1>
              {busy && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[var(--indigo-fg)]">
                  <Activity className="w-3 h-3 animate-pulse" aria-hidden="true" />
                  syncing
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[var(--text-muted)] truncate hidden sm:block">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Right Toolbar: Role Pill + Secondary Ingest + Primary What-If Shock + Governance Popover */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Compact Role Switcher Pill */}
          <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-md bg-[var(--bg-panel)] border border-[var(--border-hairline)]">
            <UserCheck className="w-3.5 h-3.5 text-[var(--indigo-fg)] shrink-0" aria-hidden="true" />
            <label htmlFor="role-switcher" className="sr-only">
              Active Governance Role
            </label>
            <select
              id="role-switcher"
              value={role.actor_role}
              onChange={(e) => {
                const next = ROLE_OPTIONS.find((r) => r.actor_role === e.target.value);
                if (next) onRoleChange(next);
              }}
              className="bg-transparent text-xs font-medium text-[var(--text-primary)] pr-1 cursor-pointer focus:outline-none"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option
                  key={opt.actor_role}
                  value={opt.actor_role}
                  className="bg-[var(--bg-panel)] text-[var(--text-primary)]"
                >
                  {opt.label} ({opt.actor_id})
                </option>
              ))}
            </select>
            <span className="hidden md:inline-flex px-1.5 py-0.2 rounded text-[9.5px] font-mono font-semibold bg-[var(--indigo-bg)] text-[var(--indigo-fg)] border border-[var(--indigo-border)]">
              {role.badge}
            </span>
          </div>

          {/* Secondary Action: + Ingest */}
          <button
            type="button"
            onClick={onOpenIngest}
            disabled={readOnly}
            title={
              readOnly
                ? "Read-only role cannot ingest operational updates"
                : "Ingest live KT notes, dependency slip, or P1 incident"
            }
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Ingest</span>
          </button>

          {/* Primary Action: What-If Shock */}
          <button
            type="button"
            onClick={onOpenShock}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white shadow-xs cursor-pointer transition-colors"
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>What-If Shock</span>
          </button>

          {/* Governance Controls Popover Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Governance Controls"
              className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                hasActiveOverride
                  ? "bg-[var(--amber-bg)] border-[var(--amber-border)] text-[var(--amber-fg)]"
                  : "bg-[var(--bg-panel)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Controls</span>
              {hasActiveOverride && (
                <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
              )}
              <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] p-2 space-y-1 z-50"
                style={{ boxShadow: "var(--shadow-float)" }}
              >
                <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Server-Enforced Governance Controls
                </div>

                {/* Global Kill Switch */}
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={controls.kill_switch}
                  disabled={busy || readOnly}
                  onClick={onToggleKillSwitch}
                  className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left text-xs hover:bg-[var(--bg-elevated)] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  <div className="flex items-start gap-2.5">
                    <Power
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        controls.kill_switch ? "text-[var(--rose-fg)]" : "text-[var(--text-muted)]"
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="font-medium text-[var(--text-primary)]">Global Kill Switch</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Force deterministic-only mode
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                      controls.kill_switch
                        ? "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                        : "text-[var(--text-muted)] bg-[var(--bg-elevated)] border-[var(--border-hairline)]"
                    }`}
                  >
                    {controls.kill_switch ? "ON" : "OFF"}
                  </span>
                </button>

                {/* Shadow Mode */}
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={controls.shadow_mode}
                  disabled={busy || readOnly}
                  onClick={onToggleShadowMode}
                  className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left text-xs hover:bg-[var(--bg-elevated)] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  <div className="flex items-start gap-2.5">
                    <Eye
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        controls.shadow_mode ? "text-[var(--amber-fg)]" : "text-[var(--text-muted)]"
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="font-medium text-[var(--text-primary)]">Shadow Mode</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Run 4-agent trace without RAG writes
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                      controls.shadow_mode
                        ? "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]"
                        : "text-[var(--text-muted)] bg-[var(--bg-elevated)] border-[var(--border-hairline)]"
                    }`}
                  >
                    {controls.shadow_mode ? "ON" : "OFF"}
                  </span>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                {/* Theme Toggle */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleTheme();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 font-medium text-[var(--text-primary)]">
                    {theme === "dark" ? (
                      <Sun className="w-4 h-4 text-[var(--amber-fg)]" aria-hidden="true" />
                    ) : (
                      <Moon className="w-4 h-4 text-[var(--indigo-fg)]" aria-hidden="true" />
                    )}
                    <span>Switch to {theme === "dark" ? "Light" : "Dark"} Theme</span>
                  </span>
                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                    {theme}
                  </span>
                </button>

                {/* Destructive-Separated Reset Demo */}
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy || readOnly}
                  onClick={() => {
                    setMenuOpen(false);
                    onResetDemo();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-[var(--rose-fg)] hover:bg-[var(--rose-bg)] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-2.5 font-medium">
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Reset Golden Demo Baseline</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* High-Visibility Active Override Banner — rendered ONLY when Kill Switch or Shadow Mode is ON */}
      {controls.kill_switch && (
        <div className="px-6 py-1.5 bg-[var(--rose-bg)] border-t border-[var(--rose-border)] flex items-center justify-between gap-3 text-xs text-[var(--rose-fg)]">
          <span className="font-medium">
            <strong>GLOBAL KILL SWITCH ENGAGED:</strong> All 4 reasoning agents bypassed — server
            enforces <code className="font-mono">DETERMINISTIC_ONLY</code> policy execution.
          </span>
          <button
            type="button"
            disabled={busy || readOnly}
            onClick={onToggleKillSwitch}
            className="font-mono text-[11px] underline cursor-pointer disabled:opacity-40"
          >
            Disable Kill Switch
          </button>
        </div>
      )}
      {controls.shadow_mode && (
        <div className="px-6 py-1.5 bg-[var(--amber-bg)] border-t border-[var(--amber-border)] flex items-center justify-between gap-3 text-xs text-[var(--amber-fg)]">
          <span className="font-medium">
            <strong>SHADOW MODE ACTIVE:</strong> Full 4-Agent Collaboration Trace executes in
            read-only dry-run (<code className="font-mono">SHADOW_NO_MUTATION</code>); persisted
            RAG &amp; ROAM tables remain locked.
          </span>
          <button
            type="button"
            disabled={busy || readOnly}
            onClick={onToggleShadowMode}
            className="font-mono text-[11px] underline cursor-pointer disabled:opacity-40"
          >
            Disable Shadow Mode
          </button>
        </div>
      )}
    </div>
  );
}
