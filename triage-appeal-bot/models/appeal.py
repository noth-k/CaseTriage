from enum import Enum
from typing import Optional

from pydantic import BaseModel


class PriorityTier(str, Enum):
    HIGH = "high"
    NORMAL = "normal"


class AppealStatus(str, Enum):
    SUBMITTED = "submitted"
    AI_RECOMMENDED = "ai_recommended"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    REJECTED = "rejected"


class Appeal(BaseModel):
    case_ref_id: str
    uen: str
    entity_name: Optional[str] = None
    ssic: Optional[str] = None
    ssic_description: Optional[str] = None
    requested_quantity: Optional[int] = None
    reason_for_appeal: str
    num_employees: int
    submitted_at: str
    contracted_agency: Optional[str] = None
    priority_tier: PriorityTier
    status: AppealStatus
