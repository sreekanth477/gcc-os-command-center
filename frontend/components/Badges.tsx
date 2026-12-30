"use client";

import React from "react";
import type { Rag, RoamStatus, Stage } from "@/lib/types";

export function RagBadge({ rag, label }: { rag: Rag; label?: string }) {
  const styles: Record<Rag, string> = {
    GREEN: "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]",
    AMBER: "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]",
    RED: "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border tracking-wide ${styles[rag]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label ? `${label}: ${rag}` : rag}
    </span>
  );
}

export function WatermelonBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)] uppercase tracking-wider">
      Watermelon
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  const short: Record<Stage, string> = {
    ONBOARDING: "ONBOARDING",
    SHADOW: "SHADOW",
    REVERSE_SHADOW: "REVERSE SHADOW",
    STEADY_STATE_AUTONOMOUS: "STEADY-STATE",
  };
  const isSteady = stage === "STEADY_STATE_AUTONOMOUS";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${
        isSteady
          ? "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]"
          : "text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--border-strong)]"
      }`}
    >
      {short[stage] ?? stage}
    </span>
  );
}

export function RoamBadge({ status }: { status: RoamStatus }) {
  const map: Record<RoamStatus, string> = {
    RESOLVED: "text-[var(--green-fg)] bg-[var(--green-bg)] border-[var(--green-border)]",
    MITIGATED: "text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--border-strong)]",
    OWNED: "text-[var(--amber-fg)] bg-[var(--amber-bg)] border-[var(--amber-border)]",
    ACCEPTED: "text-[var(--red-fg)] bg-[var(--red-bg)] border-[var(--red-border)]",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${map[status]}`}>
      {status}
    </span>
  );
}

export function ReadinessGauge({ score }: { score: number }) {
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circ - (clamped / 100) * circ;
  const color =
    score >= 85 ? "var(--green-fg)" : score >= 70 ? "var(--amber-fg)" : "var(--red-fg)";

  return (
    <div className="relative inline-flex items-center justify-center w-28 h-28 shrink-0">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 108 108" aria-label={`Readiness ${score}%`}>
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth="9"
        />
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold font-mono" style={{ color }}>
          {score.toFixed(1)}%
        </span>
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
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
