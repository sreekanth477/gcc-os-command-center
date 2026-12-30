"""Pydantic request contracts. Responses are plain dicts produced by the deterministic spine."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, model_validator

Role = Literal["SITE_HEAD", "RTE", "CSUITE_SPONSOR", "RISK_AUDIT", "SYSTEM"]
Stage = Literal["ONBOARDING", "SHADOW", "REVERSE_SHADOW", "STEADY_STATE_AUTONOMOUS"]
RoamStatus = Literal["RESOLVED", "OWNED", "ACCEPTED", "MITIGATED"]

MAKER_ROLES = {"SITE_HEAD", "RTE"}
CHECKER_ROLES = {"CSUITE_SPONSOR"}
READ_ONLY_ROLES = {"RISK_AUDIT"}


class Actor(BaseModel):
    actor_id: str = Field(default="director_hyd", min_length=2, max_length=64)
    actor_role: Role = "SITE_HEAD"


class KTIngestRequest(Actor):
    text: str = Field(min_length=10, max_length=20000)
    update_type: Literal["AUTO", "KT_NOTES", "DEPENDENCY_SLIP", "P1_INCIDENT"] = "AUTO"


class PhaseGateSubmit(BaseModel):
    target_stage: Stage
    maker_id: str = Field(min_length=2, max_length=64)
    maker_role: Role = "SITE_HEAD"
    rationale: str = Field(default="", max_length=2000)


class PhaseGateDecision(BaseModel):
    checker_id: str = Field(min_length=2, max_length=64)
    checker_role: Role = "CSUITE_SPONSOR"
    decision: Literal["APPROVE", "REJECT"] = "APPROVE"
    comment: str = Field(default="", max_length=2000)


class RiskPatch(Actor):
    roam_status: RoamStatus
    owner: Optional[str] = Field(default=None, max_length=120)
    note: str = Field(default="", max_length=1000)


class OrchestratorRunRequest(Actor):
    actor_id: str = "rte_meridian"
    actor_role: Role = "RTE"


class AttritionShock(BaseModel):
    squad_id: str = "SQD-02"
    ftes: int = Field(default=2, ge=1, le=6)


class SharedServiceDelayShock(BaseModel):
    provider_squad_id: str = "SQD-06"
    days: int = Field(default=14, ge=7, le=21)


class P1IncidentShock(BaseModel):
    squad_id: str = "SQD-01"


class ShockRequest(Actor):
    attrition: Optional[AttritionShock] = None
    shared_service_delay: Optional[SharedServiceDelayShock] = None
    p1_incident: Optional[P1IncidentShock] = None

    @model_validator(mode="after")
    def _at_least_one(self) -> "ShockRequest":
        if not (self.attrition or self.shared_service_delay or self.p1_incident):
            raise ValueError("At least one shock (attrition, shared_service_delay, p1_incident) is required")
        return self


class ControlsUpdate(Actor):
    kill_switch: Optional[bool] = None
    shadow_mode: Optional[bool] = None
