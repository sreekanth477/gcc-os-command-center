"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  FileClock,
  Kanban,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  AuditEvent,
  BriefRecord,
  CitationTag,
  OrchestratorRun,
  OverviewResponse,
  RoleOption,
  SafeBoardResponse,
  SquadDetail,
} from "@/lib/types";
import { ROLE_OPTIONS } from "@/lib/types";
import { TopGovernanceBar } from "./TopGovernanceBar";
import { TabKtGates } from "./TabKtGates";
import { TabSafeBoard } from "./TabSafeBoard";
import { TabRiskTrace } from "./TabRiskTrace";
import { TabBriefs } from "./TabBriefs";
import { TabAudit } from "./TabAudit";
import { ShockSimulatorModal } from "./ShockSimulatorModal";
import { IngestUpdateModal } from "./IngestUpdateModal";

type TabId = "kt" | "safe" | "critic" | "briefs" | "audit";

export function Workbench() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [role, setRole] = useState<RoleOption>(ROLE_OPTIONS[0]);
  const [tab, setTab] = useState<TabId>("kt");
  const [selectedSquadId, setSelectedSquadId] = useState<string>("SQD-01");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [squads, setSquads] = useState<SquadDetail[]>([]);
  const [board, setBoard] = useState<SafeBoardResponse | null>(null);
  const [latestRun, setLatestRun] = useState<OrchestratorRun | null>(null);
  const [brief, setBrief] = useState<BriefRecord | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [auditChain, setAuditChain] = useState<{
    valid: boolean;
    broken_at: string | null;
    length: number;
    head: string;
  }>({ valid: true, broken_at: null, length: 0, head: "" });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const [shockOpen, setShockOpen] = useState(false);
  const [ingestOpen, setIngestOpen] = useState(false);

  // Sync initial theme from pre-paint attribute without hydration mismatch
  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") {
      setTheme(attr);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.style.colorScheme = next;
      try {
        localStorage.setItem("gcc-os-theme", next);
      } catch {
        // storage unavailable
      }
      return next;
    });
  }, []);

  const notify = useCallback((kind: "ok" | "err", msg: string) => {
    setToast({ kind, msg });
  }, []);

  const refreshAll = useCallback(async () => {
    setBusy(true);
    try {
      const [ov, sq, sb, rn, br, au] = await Promise.all([
        api.overview(),
        api.squads(),
        api.safeBoard(),
        api.latestRun(),
        api.latestBrief(),
        api.audit(),
      ]);
      setOverview(ov);
      setSquads(sq.squads);
      setBoard(sb);
      setLatestRun(rn.run);
      setBrief(br.brief);
      setAuditEvents(au.events);
      setAuditChain(au.chain);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setBusy(false);
    }
  }, []);

  const refreshAuditOnly = useCallback(async () => {
    const au = await api.audit();
    setAuditEvents(au.events);
    setAuditChain(au.chain);
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function handleToggleControl(key: "kill_switch" | "shadow_mode") {
    if (!overview) return;
    setBusy(true);
    try {
      const nextVal = !overview.controls[key];
      await api.setControls({
        [key]: nextVal,
        actor_id: role.actor_id,
        actor_role: role.actor_role,
      });
      await refreshAll();
      notify("ok", `${key === "kill_switch" ? "Global Kill Switch" : "Shadow Mode"} → ${nextVal ? "ON" : "OFF"}`);
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      notify("err", msg);
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      const res = await api.resetDemo({
        actor_id: role.actor_id,
        actor_role: role.actor_role,
      });
      await refreshAll();
      setSelectedSquadId("SQD-01");
      notify("ok", `Project Meridian reset to golden seed (${res.squads} squads, run ${res.bootstrap_run_id})`);
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.status}: ${e.message}` : String(e);
      notify("err", msg);
      setBusy(false);
    }
  }

  function handleJumpCitation(c: CitationTag) {
    setHighlightedId(c.ref_id);
    if (c.ref_type === "squad") {
      setSelectedSquadId(c.ref_id);
      setTab("kt");
    } else if (c.ref_type === "dependency" || c.ref_type === "art") {
      setTab("safe");
    } else {
      setTab("kt");
    }
    setTimeout(() => setHighlightedId(null), 3500);
  }

  if (loading && !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="panel p-6 text-sm font-mono text-[var(--text-secondary)]">
          Initializing GCC-OS Control Plane & Deterministic Policy Spine...
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="panel max-w-lg w-full p-6 space-y-3">
          <h1 className="text-base font-bold text-[var(--red-fg)]">
            Backend Control Plane Unreachable
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Ensure FastAPI is running on <code className="font-mono">http://localhost:8000</code>.
          </p>
          <pre className="panel-elevated p-2.5 text-xs font-mono text-[var(--red-fg)]">{error}</pre>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="px-3.5 py-1.5 rounded bg-[var(--accent-strong)] text-white text-xs font-semibold cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!overview || !board) return null;

  const tabs: { id: TabId; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: "kt",
      label: "1. KT & Phase Gates",
      icon: <BookOpenCheck className="w-4 h-4" />,
      badge:
        overview.pending_gates.length > 0
          ? `${overview.pending_gates.length} PENDING`
          : `${overview.kpis.gate_eligible_count} ELIGIBLE`,
    },
    {
      id: "safe",
      label: "2. SAFe 6.0 ART & ROAM",
      icon: <Kanban className="w-4 h-4" />,
      badge: `${board.risks.length} RISKS`,
    },
    {
      id: "critic",
      label: "3. Risk Critic & Agent Trace",
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: `${overview.kpis.watermelon_count} WATERMELON`,
    },
    {
      id: "briefs",
      label: "4. C-Suite Briefs",
      icon: <Briefcase className="w-4 h-4" />,
      badge: "CTO · CFO · OPS",
    },
    {
      id: "audit",
      label: "5. Immutable Audit Trail",
      icon: <FileClock className="w-4 h-4" />,
      badge: `${auditChain.length}`,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <TopGovernanceBar
        overview={overview}
        role={role}
        onRoleChange={setRole}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenShock={() => setShockOpen(true)}
        onOpenIngest={() => setIngestOpen(true)}
        onToggleKillSwitch={() => void handleToggleControl("kill_switch")}
        onToggleShadowMode={() => void handleToggleControl("shadow_mode")}
        onResetDemo={() => void handleResetDemo()}
        busy={busy}
      />

      <main className="max-w-[1600px] w-full mx-auto px-4 py-4 flex-1 space-y-4">
        {/* Toast feedback banner */}
        {toast && (
          <div
            role="status"
            className={`p-3 rounded-lg border flex items-center justify-between gap-3 text-xs ${
              toast.kind === "ok"
                ? "bg-[var(--green-bg)] border-[var(--green-border)] text-[var(--green-fg)]"
                : "bg-[var(--red-bg)] border-[var(--red-border)] text-[var(--red-fg)]"
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {toast.kind === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="font-mono text-[11px] underline cursor-pointer"
            >
              dismiss
            </button>
          </div>
        )}

        {/* 5 Workspace Tabs Navigation */}
        <nav aria-label="Workspace Tabs" className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.badge && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Tab View */}
        {tab === "kt" && (
          <TabKtGates
            squads={squads}
            selectedSquadId={selectedSquadId}
            onSelectSquad={setSelectedSquadId}
            highlightedId={highlightedId}
            role={role}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}
        {tab === "safe" && (
          <TabSafeBoard
            board={board}
            highlightedId={highlightedId}
            role={role}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}
        {tab === "critic" && (
          <TabRiskTrace
            run={latestRun}
            squads={squads}
            controls={overview.controls}
            role={role}
            onJumpCitation={handleJumpCitation}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}
        {tab === "briefs" && (
          <TabBriefs
            brief={brief}
            budget={overview.budget}
            onJumpCitation={handleJumpCitation}
          />
        )}
        {tab === "audit" && <TabAudit events={auditEvents} chain={auditChain} />}
      </main>

      <ShockSimulatorModal
        open={shockOpen}
        onClose={() => setShockOpen(false)}
        squads={squads}
        role={role}
        onAuditRefresh={refreshAuditOnly}
        onNotify={notify}
      />

      <IngestUpdateModal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        squads={squads}
        defaultSquadId={selectedSquadId}
        role={role}
        onRefresh={refreshAll}
        onNotify={notify}
      />
    </div>
  );
}
