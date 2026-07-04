from typing import Literal

from pydantic import BaseModel


LedgerEntryType = Literal["reserve", "deduct", "release"]


class ResourceLedger(BaseModel):
    """One row in the ResourceLedger table.

    total_available_stock is denormalized for fast reads by the adjudicator.
    deducted is NOT stored here — it can be derived from sum of 'deduct'
    entries in LedgerEntries when needed.
    """

    resource_type: str
    total_stock: float
    reserved_stock: float
    total_available_stock: float


class LedgerEntry(BaseModel):
    case_ref_id: str
    entry_id: str
    entry_type: LedgerEntryType
    amount: float
    timestamp: str
