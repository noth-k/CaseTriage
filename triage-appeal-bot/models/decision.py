from typing import Literal, Optional

from pydantic import BaseModel, Field


Recommendation = Literal["approve", "reject", "partial"]


class AIRecommendation(BaseModel):
    """Validated structured output returned by the Bedrock submit_appeal_decision tool.

    Not a DynamoDB row — this is purely the schema we use to validate the
    tool-use input the model sends back. Fields are then copied onto
    AppealDecision (which IS the DDB row) along with reviewer fields.
    """

    recommendation: Recommendation
    allocated_amount: float = Field(ge=0)
    summary: str
    reasoning: str
    confidence: float = Field(ge=0.0, le=1.0)
    escalate: bool
    escalate_reason: str = ""


class AppealDecision(BaseModel):
    """One row in the AppealDecisions table.

    AI fields are written by this script. Reviewer fields stay null until a
    human acts in the (future) reviewer dashboard.
    """

    case_ref_id: str
    ai_reasoning: str
    ai_allocated_amount: float
    ai_confidence: float
    ai_recommendation: Recommendation
    ai_summary: Optional[str] = None
    ai_escalate: Optional[bool] = None
    ai_escalate_reason: Optional[str] = None
    reviewer_decision: Optional[str] = None
    reviewer_notes: Optional[str] = None
    final_amount: Optional[float] = None
    decided_at: str
