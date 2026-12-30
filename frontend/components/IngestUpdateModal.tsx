"use client";

import React, { useEffect, useRef, useState } from "react";
import { FilePlus2, Send, Sparkles, X } from "lucide-react";
import type { RoleOption, SquadDetail } from "@/lib/types";
import { api, ApiError } from "@/lib/api";

interface Props {
  open: boolean;
  onClose: () => void;
  squads: SquadDetail[];
  defaultSquadId: string;
  role: RoleOption;
  onRefresh: () => Promise<void>;
  onNotify: (kind: "ok" | "err", msg: string) => void;
}

const PRESETS: {
  label: string;
  squad_id: string;
  update_type: "KT_NOTES" | "DEPENDENCY_SLIP" | "P1_INCIDENT";
  text: string;
}[] = [
  {
    label: "KT Shadowing Notes (SQD-05 Treasury)",
    squad_id: "SQD-05",
    update_type: "KT_NOTES",
    text:
      "Provisioned treasury UAT CyberArk PAM entitlements for all 5 Bengaluru engineers. " +
      "Shadowed Toronto desk on the 05:30 IST Control-M intraday liquidity position batch and nostro reconciliation. " +
      "Change release for liquidity rules now follows the Tuesday CAB pipeline with SOX evidence. " +
      "Failover escalation for intraday LCR haircut table corruption is still undocumented tribal knowledge.",
  },
  {
    label: "Cross-ART Dependency Slip (DEP-02 +7d)",
    squad_id: "SQD-02",
    update_type: "DEPENDENCY_SLIP",
    text:
      "Cross-ART dependency DEP-02 (InfoSec pacs.008 sandbox approval from SQD-06) slipped an additional +7d pending Toronto firewall pen-test sign-off.",
  },
  {
    label: "P1 Clearing Incident (SQD-02 DORA Clock)",
    squad_id: "SQD-02",
    update_type: "P1_INCIDENT",
    text:
      "P1 major incident on ISO 20022 pacs.008 outbound clearing gateway: 42 high-value corporate payments queued; DORA 4-hr classification clock initiated.",
  },
];

export function IngestUpdateModal({
  open,
  onClose,
  squads,
  defaultSquadId,
  role,
  onRefresh,
  onNotify,
}: Props) {
  const [squadId, setSquadId] = useState(defaultSquadId || "SQD-05");
  const [updateType, setUpdateType] = useState<
    "AUTO" | "KT_NOTES" | "DEPENDENCY_SLIP" | "P1_INCIDENT"
  >("AUTO");
  const [text, setText] = useState(PRESETS[0].text);
  const [submitting, setSubmitting] = useState(false);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 10) {
      onNotify("err", "Operational update text must be at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.ingestUpdate(squadId, {
        text,
        update_type: updateType,
        actor_id: role.actor_id,
        actor_role: role.actor_role,
      });
      await onRefresh();
      onNotify(
        "ok",
        `Ingested ${res.update_type} on ${res.squad_id}: readiness ${res.readiness_before}% → ${res.readiness_after}% (${res.agent_status})`
      );
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? `${err.status}: ${err.message}` : String(err);
      onNotify("err", msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ingest-drawer-title"
        className="animate-drawer-in w-full max-w-xl h-dvh bg-[var(--bg-panel)] border-l border-[var(--border-strong)] flex flex-col"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--indigo-bg)] border border-[var(--indigo-border)] text-[var(--indigo-fg)] flex items-center justify-center shrink-0 mt-0.5">
              <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="ingest-drawer-title" className="text-sm font-bold text-[var(--text-primary)]">
                Ingest Live Operational Update
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Parse KT shadowing notes via Agent 1 or apply deterministic slip / P1 telemetry.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Ingest Drawer"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {/* 3 Presets */}
          <div className="space-y-2">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--indigo-fg)]" aria-hidden="true" />
              One-Click Scenario Presets
            </div>
            <div className="space-y-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSquadId(p.squad_id);
                    setUpdateType(p.update_type);
                    setText(p.text);
                  }}
                  className="w-full surface-elevated px-3.5 py-2.5 text-left hover:border-[var(--indigo-border)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-[var(--text-primary)]">{p.label}</span>
                  <span className="text-[10.5px] font-mono text-[var(--indigo-fg)] shrink-0">
                    {p.squad_id} · {p.update_type}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ingest-squad" className="font-medium text-[var(--text-secondary)]">
                Target Squad
              </label>
              <select
                id="ingest-squad"
                value={squadId}
                onChange={(e) => setSquadId(e.target.value)}
                className="w-full px-2.5 h-9 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                {squads.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ingest-type" className="font-medium text-[var(--text-secondary)]">
                Classification Mode
              </label>
              <select
                id="ingest-type"
                value={updateType}
                onChange={(e) =>
                  setUpdateType(
                    e.target.value as "AUTO" | "KT_NOTES" | "DEPENDENCY_SLIP" | "P1_INCIDENT"
                  )
                }
                className="w-full px-2.5 h-9 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-[var(--text-primary)]"
              >
                <option value="AUTO">AUTO (Classifier)</option>
                <option value="KT_NOTES">KT_NOTES (Agent 1 Runbook)</option>
                <option value="DEPENDENCY_SLIP">DEPENDENCY_SLIP (+Nd Slip)</option>
                <option value="P1_INCIDENT">P1_INCIDENT (DORA Clock)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ingest-textarea" className="font-medium text-[var(--text-secondary)]">
              Operational Payload / Shadowing Notes
            </label>
            <textarea
              id="ingest-textarea"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs leading-relaxed text-[var(--text-primary)]"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0 bg-[var(--bg-elevated)]/40">
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Actor: {role.actor_id} ({role.actor_role})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 h-8 rounded-md text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 h-8 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] hover:bg-[var(--indigo-hover)] text-white cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{submitting ? "Ingesting..." : "Ingest & Recalculate"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
