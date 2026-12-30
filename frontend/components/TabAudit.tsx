"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Search, ShieldCheck } from "lucide-react";
import type { AuditEvent } from "@/lib/types";

interface Props {
  events: AuditEvent[];
  chain: { valid: boolean; broken_at: string | null; length: number; head: string };
}

export function TabAudit({ events, chain }: Props) {
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const actions = useMemo(() => {
    const set = new Set(events.map((e) => e.action));
    return ["ALL", ...Array.from(set).sort()];
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (actionFilter !== "ALL" && e.action !== actionFilter) return false;
      if (!q) return true;
      return (
        e.action.toLowerCase().includes(q) ||
        e.actor_id.toLowerCase().includes(q) ||
        e.actor_role.toLowerCase().includes(q) ||
        e.entity_id.toLowerCase().includes(q) ||
        JSON.stringify(e.payload).toLowerCase().includes(q)
      );
    });
  }, [events, query, actionFilter]);

  return (
    <div className="space-y-4">
      {/* Hash-Chain Verification Header */}
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[var(--green-fg)]" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold">Immutable Append-Only Audit Ledger</h2>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border inline-flex items-center gap-1 ${
                  chain.valid
                    ? "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
                    : "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                SHA-256 CHAIN {chain.valid ? "VERIFIED" : `BROKEN AT ${chain.broken_at}`} ·{" "}
                {chain.length} EVENTS
              </span>
            </div>
            <p className="text-xs font-mono text-[var(--text-muted)]">
              SQLite BEFORE UPDATE/DELETE triggers enforced · Head:{" "}
              {chain.head.slice(0, 24)}...
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter actor, entity, rule..."
              className="pl-8 pr-3 py-1.5 rounded text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-56"
            />
          </div>
          <select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          >
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Chronological Ledger */}
      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-left text-[11px] uppercase text-[var(--text-muted)]">
                <th className="py-2.5 px-3 w-10">#</th>
                <th className="py-2.5 px-3">UTC Timestamp</th>
                <th className="py-2.5 px-3">Actor / Role</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity</th>
                <th className="py-2.5 px-3">SHA-256 Chain</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ev) => {
                const isOpen = !!expanded[ev.id];
                const isBlocked =
                  ev.action.includes("BLOCKED") || ev.action.includes("DENIED");
                return (
                  <React.Fragment key={ev.id}>
                    <tr
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [ev.id]: !prev[ev.id] }))
                      }
                      className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          {ev.seq}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[var(--text-secondary)]">
                        {ev.ts}
                      </td>
                      <td className="py-2 px-3 font-mono">
                        <strong>{ev.actor_id}</strong>{" "}
                        <span className="text-[var(--text-muted)]">({ev.actor_role})</span>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold border ${
                            isBlocked
                              ? "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]"
                              : "text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--border-strong)]"
                          }`}
                        >
                          {ev.action}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {ev.entity_id || ev.entity_type || "—"}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-muted)]">
                        {ev.prev_hash.slice(0, 8)} →{" "}
                        <span className="text-[var(--text-primary)]">{ev.hash.slice(0, 10)}</span>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                        <td colSpan={6} className="p-3">
                          <pre className="text-[11px] font-mono overflow-x-auto text-[var(--text-secondary)]">
                            {JSON.stringify(ev.payload, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
