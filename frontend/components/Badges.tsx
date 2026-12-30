"use client";

import React from "react";
import type { Rag, RoamStatus, Stage } from "@/lib/types";

export function RagBadge({
  rag,
  label,
  compact = false,
}: {
  rag: Rag;
  label?: string;
  compact?: boolean;
}) {
  const styles: Record<Rag, string> = {
    GREEN: "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]",
    AMBER: "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]",
    RED: "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border whitespace-nowrap ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      } ${styles[rag]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
      <span>{label ? `${label} · ${rag}` : rag}</span>
    </span>
  );
}

export function WatermelonBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold border text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)] uppercase tracking-wider whitespace-nowrap ${
        compact ? "px-2 py-0.5 text-[9.5px]" : "px-2.5 py-0.5 text-[10.5px]"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      Watermelon
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  const labels: Record<Stage, string> = {
    ONBOARDING: "Onboarding",
    SHADOW: "Shadow",
    REVERSE_SHADOW: "Reverse Shadow",
    STEADY_STATE_AUTONOMOUS: "Steady-State",
  };
  const isSteady = stage === "STEADY_STATE_AUTONOMOUS";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
        isSteady
          ? "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]"
          : "text-[var(--text-secondary)] bg-[var(--bg-elevated)] border-[var(--border-hairline)]"
      }`}
    >
      {labels[stage] ?? stage}
    </span>
  );
}

export function RoamBadge({ status }: { status: RoamStatus }) {
  const map: Record<RoamStatus, string> = {
    RESOLVED: "text-[var(--emerald-fg)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]",
    MITIGATED: "text-[var(--indigo-fg)] bg-[var(--indigo-bg)] border-[var(--indigo-border)]",
    OWNED: "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]",
    ACCEPTED: "text-[var(--rose-fg)] bg-[var(--rose-bg)] border-[var(--rose-border)]",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap ${map[status]}`}
    >
      {status}
    </span>
  );
}

export function ReadinessGauge({ score }: { score: number }) {
  const radius = 42;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circ - (clamped / 100) * circ;
  const color =
    score >= 85
      ? "var(--emerald-fg)"
      : score >= 70
      ? "var(--amber-fg)"
      : "var(--rose-fg)";

  return (
    <div className="relative inline-flex items-center justify-center w-24 h-24 shrink-0">
      <svg
        className="w-24 h-24 -rotate-90"
        viewBox="0 0 100 100"
        role="img"
        aria-label={`Transition readiness ${score.toFixed(1)} percent`}
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth="7"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold font-mono tabular-nums leading-none" style={{ color }}>
          {score.toFixed(1)}%
        </span>
        <span className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-1">
          Readiness
        </span>
      </div>
    </div>
  );
}

export function formatUsd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}
