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
    <div className="surface-panel overflow-hidden">
      {/* Verification & Filter Toolbar */}
      <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--emerald-fg)]" aria-hidden="true" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Immutable Audit Ledger
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-mono tabular-nums font-semibold border ${
              chain.valid
                ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                : "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
            }`}
          >
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            SHA-256 {chain.valid ? "VERIFIED" : `BROKEN AT ${chain.broken_at}`} · {chain.length}{" "}
            Events
          </span>

          <span className="hidden xl:inline text-[11px] font-mono text-[var(--text-muted)]">
            Head {chain.head.slice(0, 16)}…
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5"
              aria-hidden="true"
            />
            <label htmlFor="audit-search" className="sr-only">
              Search audit trail
            </label>
            <input
              id="audit-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search actor, entity, rule..."
              className="pl-8 pr-3 h-8 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] w-56"
            />
          </div>

          <select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-2.5 h-8 rounded-md text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
          >
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Dense Institutional Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 text-left text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
              <th className="py-2.5 px-4 w-14 font-semibold">Seq</th>
              <th className="py-2.5 px-4 font-semibold">UTC Timestamp</th>
              <th className="py-2.5 px-4 font-semibold">Actor / Role</th>
              <th className="py-2.5 px-4 font-semibold">Governance Event</th>
              <th className="py-2.5 px-4 font-semibold">Entity</th>
              <th className="py-2.5 px-4 text-right font-semibold">SHA-256 Chain Link</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filtered.map((ev) => {
              const isOpen = !!expanded[ev.id];
              const isBlocked = ev.action.includes("BLOCKED") || ev.action.includes("DENIED");
              const isApproved = ev.action.includes("APPROVED");

              return (
                <React.Fragment key={ev.id}>
                  <tr
                    onClick={() => setExpanded((prev) => ({ ...prev, [ev.id]: !prev[ev.id] }))}
                    className="hover:bg-[var(--bg-elevated)]/60 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {ev.seq}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap">
                      {ev.ts}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11.5px] whitespace-nowrap">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {ev.actor_id}
                      </span>{" "}
                      <span className="text-[var(--text-muted)]">· {ev.actor_role}</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-semibold border whitespace-nowrap ${
                          isBlocked
                            ? "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]"
                            : isApproved
                            ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
                            : "text-[var(--indigo-fg)] bg-[var(--indigo-bg)] border-[var(--indigo-border)]"
                        }`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11.5px] text-[var(--text-secondary)]">
                      {ev.entity_id || ev.entity_type || "—"}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[11px] text-right text-[var(--text-muted)] whitespace-nowrap">
                      {ev.prev_hash.slice(0, 8)} →{" "}
                      <span className="text-[var(--text-primary)] font-semibold">
                        {ev.hash.slice(0, 10)}
                      </span>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-[var(--bg-elevated)]/70">
                      <td colSpan={6} className="px-6 py-3">
                        <pre className="text-[11px] font-mono overflow-x-auto text-[var(--text-secondary)] leading-relaxed">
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
  );
}
