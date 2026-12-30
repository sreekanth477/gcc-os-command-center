"use client";

import React, { useState } from "react";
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
    label: "Preset 1: KT Shadowing Notes (SQD-05 Treasury)",
    squad_id: "SQD-05",
    update_type: "KT_NOTES",
    text:
      "Provisioned treasury UAT CyberArk PAM entitlements for all 5 Bengaluru engineers. " +
      "Shadowed Toronto desk on the 05:30 IST Control-M intraday liquidity position batch and nostro reconciliation. " +
      "Change release for liquidity rules now follows the Tuesday CAB pipeline with SOX evidence. " +
      "Failover escalation for intraday LCR haircut table corruption is still undocumented tribal knowledge.",
  },
  {
    label: "Preset 2: Cross-ART Dependency Slip (DEP-02 +7d)",
    squad_id: "SQD-02",
    update_type: "DEPENDENCY_SLIP",
    text:
      "Cross-ART dependency DEP-02 (InfoSec pacs.008 sandbox approval from SQD-06) slipped an additional +7d pending Toronto firewall pen-test sign-off.",
  },
  {
    label: "Preset 3: P1 Clearing Incident (SQD-02 DORA Clock)",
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
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="panel max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <h2 className="text-base font-bold">+ Ingest Live Operational Update</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Routes KT notes through Agent 1 or applies deterministic dependency-slip / P1
                telemetry updates in SQLite.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ingest Modal"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 One-Click Realistic Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            One-Click Golden Presets
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setSquadId(p.squad_id);
                  setUpdateType(p.update_type);
                  setText(p.text);
                }}
                className="panel-elevated p-2.5 text-left text-xs hover:border-[var(--accent)] cursor-pointer"
              >
                <div className="font-semibold text-[var(--accent)]">{p.label}</div>
                <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                  {p.squad_id} · {p.update_type}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <label htmlFor="ingest-squad" className="font-semibold text-[var(--text-secondary)]">
              Target Squad
            </label>
            <select
              id="ingest-squad"
              value={squadId}
              onChange={(e) => setSquadId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            >
              {squads.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.name} ({s.stage})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="ingest-type" className="font-semibold text-[var(--text-secondary)]">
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
              className="w-full px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono"
            >
              <option value="AUTO">AUTO (Classifier)</option>
              <option value="KT_NOTES">KT_NOTES (Agent 1 Runbook Builder)</option>
              <option value="DEPENDENCY_SLIP">DEPENDENCY_SLIP (+Nd Schedule Slip)</option>
              <option value="P1_INCIDENT">P1_INCIDENT (DORA Clock & Blocker)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <label htmlFor="ingest-textarea" className="font-semibold text-[var(--text-secondary)]">
            Shadowing Notes / Operational Event Payload
          </label>
          <textarea
            id="ingest-textarea"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full p-2.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Actor: {role.actor_id} ({role.actor_role})
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[var(--accent-strong)] text-white hover:opacity-90 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? "Ingesting..." : "Ingest & Recalculate State"}
          </button>
        </div>
      </form>
    </div>
  );
}
