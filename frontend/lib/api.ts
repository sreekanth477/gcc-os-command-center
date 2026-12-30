import type {
  AuditEvent,
  BriefRecord,
  ControlsState,
  OrchestratorRun,
  OverviewResponse,
  RoamStatus,
  Role,
  SafeBoardResponse,
  ShockResponse,
  SquadDetail,
  Stage,
} from "./types";

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail =
        typeof body.detail === "string"
          ? body.detail
          : JSON.stringify(body.detail ?? body);
    } catch {
      detail = await res.text();
    }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const api = {
  overview: () => request<OverviewResponse>("/api/overview"),
  squads: () => request<{ squads: SquadDetail[]; snapshot_hash: string }>("/api/squads"),
  safeBoard: () => request<SafeBoardResponse>("/api/safe/board"),
  latestRun: () => request<{ run: OrchestratorRun | null }>("/api/orchestrator/latest"),
  latestBrief: () => request<{ brief: BriefRecord | null }>("/api/briefs/latest"),
  audit: () =>
    request<{
      events: AuditEvent[];
      chain: { valid: boolean; broken_at: string | null; length: number; head: string };
    }>("/api/audit?limit=400"),

  setControls: (payload: {
    kill_switch?: boolean;
    shadow_mode?: boolean;
    actor_id: string;
    actor_role: Role;
  }) =>
    request<ControlsState>("/api/controls", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  submitGate: (
    squadId: string,
    payload: { target_stage: Stage; maker_id: string; maker_role: Role; rationale: string }
  ) =>
    request<{
      gate_id: string;
      status: string;
      squad_id: string;
      stage: Stage;
      failed_checks: string[];
    }>(`/api/squads/${squadId}/phase-gate/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  decideGate: (
    gateId: string,
    payload: {
      checker_id: string;
      checker_role: Role;
      decision: "APPROVE" | "REJECT";
      comment: string;
    }
  ) =>
    request<{ gate_id: string; status: string; squad_id: string; stage: Stage }>(
      `/api/phase-gates/${gateId}/decide`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  ingestUpdate: (
    squadId: string,
    payload: {
      text: string;
      update_type: "AUTO" | "KT_NOTES" | "DEPENDENCY_SLIP" | "P1_INCIDENT";
      actor_id: string;
      actor_role: Role;
    }
  ) =>
    request<{
      squad_id: string;
      update_type: string;
      readiness_before: number;
      readiness_after: number;
      agent_status: string;
      applied: boolean;
      changes: string[];
      message?: string;
    }>(`/api/squads/${squadId}/kt-ingest`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  patchRisk: (
    riskId: string,
    payload: { roam_status: RoamStatus; owner?: string; note: string; actor_id: string; actor_role: Role }
  ) =>
    request(`/api/safe/risks/${riskId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  runOrchestrator: (payload: { actor_id: string; actor_role: Role }) =>
    request<OrchestratorRun>("/api/orchestrator/run", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  simulateShock: (payload: {
    actor_id: string;
    actor_role: Role;
    attrition?: { squad_id: string; ftes: number };
    shared_service_delay?: { provider_squad_id: string; days: number };
    p1_incident?: { squad_id: string };
  }) =>
    request<ShockResponse>("/api/simulator/shock", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resetDemo: (payload: { actor_id: string; actor_role: Role }) =>
    request<{ status: string; squads: number; bootstrap_run_id: string }>("/api/demo/reset", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  steercoExportUrl: (format: "json" | "md") => `${API_BASE}/api/export/steerco?format=${format}`,
};
