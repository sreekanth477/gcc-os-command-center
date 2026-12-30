export type Role = "SITE_HEAD" | "RTE" | "CSUITE_SPONSOR" | "RISK_AUDIT";
export type Stage = "ONBOARDING" | "SHADOW" | "REVERSE_SHADOW" | "STEADY_STATE_AUTONOMOUS";
export type Rag = "GREEN" | "AMBER" | "RED";
export type RoamStatus = "RESOLVED" | "OWNED" | "ACCEPTED" | "MITIGATED";

export interface RoleOption {
  label: string;
  actor_id: string;
  actor_role: Role;
  badge: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  { label: "Site Head (Maker)", actor_id: "director_hyd", actor_role: "SITE_HEAD", badge: "MAKER" },
  { label: "RTE (Maker)", actor_id: "rte_meridian", actor_role: "RTE", badge: "MAKER" },
  { label: "C-Suite Sponsor (Checker)", actor_id: "vp_toronto", actor_role: "CSUITE_SPONSOR", badge: "CHECKER" },
  { label: "Risk & Audit (Read-Only)", actor_id: "audit_risk", actor_role: "RISK_AUDIT", badge: "READ-ONLY" },
];

export interface ProgramInfo {
  id: string;
  code: string;
  name: string;
  short_name: string;
  as_of: string;
  hq: string;
  ops_hub: string;
  gcc_sites: string[];
  fte_planned: number;
  fte_onboarded: number;
  pi: string;
  current_iteration: string;
  next_pi: string;
  arts: { id: string; name: string; rte: string; hq_owner: string }[];
  budget: {
    currency: string;
    quarterly_usd: number;
    spent_to_date_usd: number;
    quarter_elapsed_pct: number;
  };
}

export interface KpiBlock {
  gcc_maturity: { score: number; level: number; label: string; formula: string };
  art_predictability_pct: number;
  avg_readiness_pct: number;
  red_escalations: number;
  watermelon_count: number;
  amber_count: number;
  gate_eligible_count: number;
  steady_state_share_pct: number;
  fte_onboarded: number;
  fte_planned: number;
  fte_ratio_pct: number;
  overloaded_squads: number;
}

export interface BudgetMetrics {
  quarterly_usd: number;
  spent_to_date_usd: number;
  spent_pct: number;
  quarter_elapsed_pct: number;
  projected_quarter_spend_usd: number;
  projected_variance_usd: number;
  projected_variance_pct: number;
  cost_of_delay: {
    dependency_id: string;
    squad_id: string;
    slip_days: number;
    dual_run_cost_per_day_usd: number;
    cost_of_delay_usd: number;
  }[];
  cost_of_delay_total_usd: number;
  dual_run_cost_per_day_usd: number;
}

export interface ControlsState {
  kill_switch: boolean;
  shadow_mode: boolean;
  meta: Record<string, { updated_at: string; updated_by: string }>;
}

export interface GateCheck {
  rule: string;
  field: string;
  operator: string;
  threshold: number | boolean;
  actual: number | boolean;
  passed: boolean;
  message: string | null;
}

export interface GateEvaluation {
  squad_id: string;
  from_stage: Stage;
  to_stage: Stage;
  status: "ELIGIBLE" | "BLOCKED_BY_POLICY" | "INVALID_TRANSITION";
  passed: boolean;
  checks: GateCheck[];
  failed_checks: string[];
}

export interface PhaseGateRecord {
  id: string;
  squad_id: string;
  from_stage: Stage;
  to_stage: Stage;
  status: "PENDING_CHECKER" | "APPROVED" | "REJECTED" | "BLOCKED_BY_POLICY";
  maker_id: string;
  maker_role: string;
  checker_id: string | null;
  checker_role: string | null;
  rationale: string;
  comment: string | null;
  evaluation: GateEvaluation | null;
  created_at: string;
  decided_at: string | null;
}

export interface KTArtifact {
  artifact_id: string;
  created_at: string;
  squad_id: string;
  source: string;
  sentences_parsed: number;
  runbook_sections: { section: string; title: string; captured: number; gaps: number }[];
  runbook_checklist: {
    id: string;
    section: string;
    section_title: string;
    text: string;
    status: "CAPTURED" | "GAP" | "MISSING";
    source: string;
  }[];
  reverse_kt_questions: {
    id: string;
    section: string;
    section_title: string;
    question: string;
    pass_criteria: string;
    linked_item: string;
  }[];
  knowledge_gaps: {
    id: string;
    severity: "HIGH" | "MEDIUM";
    section: string;
    section_title: string;
    text: string;
    linked_item: string;
    recommended_action: string;
  }[];
  captured_count: number;
  high_gap_count: number;
  metric_effect: { runbook_coverage_pct: number; shadow_resolution_pct: number };
}

export interface SquadDetail {
  id: string;
  name: string;
  site: string;
  art: string;
  hq_counterpart: string;
  stage: Stage;
  self_rag: Rag;
  governed_rag: Rag;
  computed_rag: Rag;
  effective_rag: Rag;
  rag_gap: "WATERMELON" | "OPTIMISM_GAP" | null;
  watermelon: boolean;
  watermelon_flagged: boolean;
  rag_drift: boolean;
  rag_reasons: { code: string; message: string }[];
  runbook_coverage_pct: number;
  reverse_kt_pass_pct: number;
  shadow_resolution_pct: number;
  env_readiness_pct: number;
  readiness_score: number;
  readiness_breakdown: {
    component: string;
    label: string;
    weight: number;
    value: number;
    contribution: number;
  }[];
  open_p1_blockers: number;
  dora_dr_drill_passed: boolean;
  capacity_pts: number;
  load_pts: number;
  load_pct: number;
  fte_planned: number;
  fte_onboarded: number;
  unfilled_senior_roles: number;
  is_shared_service: boolean;
  is_bottleneck: boolean;
  inbound_slip_days: number;
  target_cutover: string;
  dual_run_cost_per_day_usd: number;
  telemetry: {
    sla_pct: number;
    sla_target_pct: number;
    incidents_30d: number;
    dora_classification: { drill_status: string; minutes_to_classify: number | null };
  };
  flow_metrics: {
    flow_velocity: number;
    flow_time_days: number;
    flow_load: number;
    flow_efficiency_pct: number;
    capacity_load_pct: number;
  };
  open_actions: string[];
  shadowing_notes: string;
  next_stage: Stage | null;
  next_gate: GateEvaluation | null;
  team_achievement_pct: number | null;
  breach_runway_days: number | null;
  kt_artifact?: KTArtifact;
  gates: PhaseGateRecord[];
}

export interface OverviewResponse {
  program: ProgramInfo;
  as_of: string;
  snapshot_hash: string;
  kpis: KpiBlock;
  budget: BudgetMetrics;
  controls: ControlsState;
  llm: { adapter: string; mock: boolean };
  pending_gates: PhaseGateRecord[];
  latest_run: {
    run_id: string;
    created_at: string;
    mode: string;
    shadow_mode: boolean;
    kill_switch: boolean;
    actor_id: string;
  } | null;
}

export interface SafeFeature {
  id: string;
  squad_id: string;
  title: string;
  iteration: string;
  points: number;
  status: "DONE" | "IN_PROGRESS" | "BLOCKED" | "PLANNED";
  depends_on?: string;
}

export interface SafeDependency {
  id: string;
  from_squad: string;
  from_label: string;
  to_squad: string;
  to_label: string;
  from_art: string;
  to_art: string;
  cross_art: boolean;
  feature: string;
  needed_iteration: string;
  planned_iteration: string;
  status: "ON_TRACK" | "AT_RISK" | "BLOCKED" | "DONE";
  slip_days: number;
}

export interface RoamRisk {
  id: string;
  title: string;
  squad_id: string;
  roam_status: RoamStatus;
  owner: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  source: string;
}

export interface PlannerProposal {
  id: string;
  type: "TRANSFER" | "SEQUENCE";
  from_squad: string;
  to_squad: string | null;
  feature_id: string | null;
  feature: string;
  points: number | null;
  from_load_post_pct: number | null;
  to_load_post_pct: number | null;
  rationale: string;
}

export interface ProposalReview {
  proposal_id: string;
  verdict: "ACCEPTED" | "CHALLENGED";
  reason: string;
  counter_proposal: string | null;
}

export interface SafeBoardResponse {
  pi: string;
  current_iteration: string;
  iterations: string[];
  rows: {
    squad_id: string;
    name: string;
    site: string;
    art: string;
    per_iteration_capacity_pts: number;
    cells: Record<string, { features: SafeFeature[]; points: number; load_pct: number | null }>;
  }[];
  capacity_vs_load: {
    squad_id: string;
    name: string;
    capacity_pts: number;
    load_pts: number;
    load_pct: number;
    flow: SquadDetail["flow_metrics"];
  }[];
  predictability: {
    program_pct: number;
    arts: Record<
      string,
      {
        art_id: string;
        name: string;
        predictability_pct: number;
        teams: { squad_id: string; achievement_pct: number }[];
      }
    >;
    teams: Record<string, number>;
    committed_objectives: number;
    excluded_uncommitted: number;
    method: string;
  };
  dependencies: SafeDependency[];
  bottlenecks: {
    provider: string;
    iteration: string;
    count: number;
    dependency_ids: string[];
    consumers: string[];
  }[];
  risks: RoamRisk[];
  proposals: PlannerProposal[];
  proposal_reviews: ProposalReview[];
}

export interface CitationTag {
  tag: string;
  ref_type: "squad" | "dependency" | "art" | "program";
  ref_id: string;
  metrics: Record<string, string | number>;
}

export interface TraceStep {
  step: number;
  agent_id: string;
  agent_name: string;
  status: string;
  started_at: string;
  latency_ms: number;
  tool_calls: string[];
  summary: string;
  challenges: string[];
}

export interface CriticOutputs {
  watermelons: {
    squad_id: string;
    name: string;
    self_rag: Rag;
    governed_rag: Rag;
    watermelon_flagged: boolean;
    readiness_pct: number;
    load_pct: number;
    reverse_kt_pass_pct: number;
    sla_pct: number;
    reasons: { code: string; message: string }[];
    citation: CitationTag;
  }[];
  escalations: {
    ticket_id: string;
    squad_id: string;
    name: string;
    severity: "SEV-1" | "SEV-2";
    title: string;
    breach_runway_days: number | null;
    triggers: { code: string; message: string }[];
    mitigation_options: string[];
    citation: CitationTag;
  }[];
  dora_readiness: {
    squad_id: string;
    drill_status: string;
    minutes_to_classify: number | null;
    limit_minutes: number;
    within_4h: boolean;
    dr_drill_passed: boolean;
    ready: boolean;
  }[];
  proposal_reviews: ProposalReview[];
}

export interface OrchestratorRun {
  run_id: string;
  created_at: string;
  actor_id: string;
  actor_role: string;
  mode: "GOVERNED_MULTI_AGENT" | "DETERMINISTIC_ONLY";
  kill_switch: boolean;
  shadow_mode: boolean;
  llm_adapter: string;
  snapshot_hash: string;
  agents_executed: number;
  trace: TraceStep[];
  outputs: {
    kt?: { squads: { squad_id: string; high_gaps: number; top_gap: string | null }[]; total_high_gaps: number };
    safe?: { proposals: PlannerProposal[] };
    critic?: CriticOutputs;
  };
  mutations: {
    rag_changes: { squad_id: string; from: Rag; to: Rag; watermelon: boolean }[];
    new_risks: string[];
  };
  mutations_applied: boolean;
  brief_id: string | null;
  total_latency_ms: number;
}

export interface PersonaBrief {
  persona: string;
  headline: string;
  bullets: { text: string; citations: CitationTag[] }[];
}

export interface BriefRecord {
  brief_id: string;
  run_id: string;
  generated_at: string;
  snapshot_hash: string;
  shadow: boolean;
  generated_by: string;
  llm_adapter: string;
  citation_coverage_pct: number;
  briefs: {
    cto: PersonaBrief;
    cfo: PersonaBrief;
    vp_ops: PersonaBrief;
  };
}

export interface AuditEvent {
  seq: number;
  id: string;
  ts: string;
  actor_id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  hash: string;
}

export interface ShockResponse {
  shocks_applied: string[];
  baseline_hash: string;
  post_hash: string;
  persisted: boolean;
  kpi_deltas: {
    metric: string;
    label: string;
    baseline: number;
    post: number;
    delta: number;
    unit: string;
    direction: "better" | "worse" | "flat";
  }[];
  squad_deltas: {
    squad_id: string;
    name: string;
    readiness: [number, number];
    load_pct: [number, number];
    rag: [Rag, Rag];
    gate: [string, string];
    achievement_pct: [number | null, number | null];
    runway_days: [number | null, number | null];
    new_reasons: { code: string; message: string }[];
  }[];
  recovery_plan: string[];
}
