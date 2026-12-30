"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";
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
import { SidebarRail, type TabId } from "./SidebarRail";
import { TopHeaderBar } from "./TopHeaderBar";
import { ExecutiveKpiStrip } from "./ExecutiveKpiStrip";
import { TabKtGates } from "./TabKtGates";
import { TabSafeBoard } from "./TabSafeBoard";
import { TabRiskTrace } from "./TabRiskTrace";
import { TabBriefs } from "./TabBriefs";
import { TabAudit } from "./TabAudit";
import { ShockSimulatorModal } from "./ShockSimulatorModal";
import { IngestUpdateModal } from "./IngestUpdateModal";

const VIEW_META: Record<TabId, { title: string; subtitle: string }> = {
  kt: {
    title: "Knowledge Transfer & Hard Phase Gates",
    subtitle: "Deterministic readiness math, Agent 1 runbooks & Four-Eyes promotions",
  },
  safe: {
    title: "SAFe 6.0 ART Planning & ROAM Governance",
    subtitle: "Iteration swimlanes (I1–I5 + IP), 100% capacity thresholds & ROAM risks",
  },
  critic: {
    title: "Adversarial Risk Critic & 4-Agent Trace",
    subtitle: "Telemetry Watermelon overrides, EU DORA 4-hr SLA & supervisor trace",
  },
  briefs: {
    title: "C-Suite Steering Committee Briefs",
    subtitle: "CTO, CFO & VP Ops narratives with 100% deterministic evidence citations",
  },
  audit: {
    title: "Immutable SHA-256 Audit Ledger",
    subtitle: "SQLite WAL append-only ledger with cryptographic hash-chain verification",
  },
};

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
      notify(
        "ok",
        `${key === "kill_switch" ? "Global Kill Switch" : "Shadow Mode"} set to ${
          nextVal ? "ON" : "OFF"
        }`
      );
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
      notify(
        "ok",
        `Project Meridian reset to golden seed (${res.squads} squads, run ${res.bootstrap_run_id})`
      );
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
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="surface-panel px-6 py-4 text-xs font-mono text-[var(--text-secondary)]">
          Initializing GCC-OS Control Plane &amp; Deterministic Policy Spine...
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="surface-panel max-w-lg w-full p-6 space-y-3">
          <h1 className="text-sm font-bold text-[var(--rose-fg)]">
            Backend Control Plane Unreachable
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Ensure FastAPI is listening on <code className="font-mono">http://localhost:8000</code>.
          </p>
          <pre className="surface-elevated p-2.5 text-xs font-mono text-[var(--rose-fg)]">
            {error}
          </pre>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="px-3.5 py-1.5 rounded-md bg-[var(--indigo-solid)] text-white text-xs font-semibold cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!overview || !board) return null;

  const meta = VIEW_META[tab];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[var(--bg-canvas)]">
      {/* Left Fixed Navigation Rail */}
      <SidebarRail
        activeTab={tab}
        onSelectTab={setTab}
        overview={overview}
        riskCount={board.risks.length}
        auditCount={auditChain.length}
        auditValid={auditChain.valid}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Right Main App Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeaderBar
          title={meta.title}
          subtitle={meta.subtitle}
          controls={overview.controls}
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

        <main className="flex-1 px-6 py-4 space-y-4 max-w-[1440px] w-full mx-auto">
          {/* Accessible Live Feedback Banner */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs ${
                toast.kind === "ok"
                  ? "bg-[var(--emerald-bg)] border-[var(--emerald-border)] text-[var(--emerald-fg)]"
                  : "bg-[var(--rose-bg)] border-[var(--rose-border)] text-[var(--rose-fg)]"
              }`}
            >
              <div className="flex items-center gap-2 font-medium min-w-0">
                {toast.kind === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{toast.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded hover:opacity-80 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 4-KPI Executive Strip */}
          <ExecutiveKpiStrip kpis={overview.kpis} budget={overview.budget} />

          {/* Active Workspace View */}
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
      </div>

      {/* Contextual Right-Hand Slide-Over Drawers */}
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
