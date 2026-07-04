from pydantic import BaseModel


class AppealDocument(BaseModel):
    case_ref_id: str
    document_id: str
    s3_bucket: str
    s3_key: str
    document_type: str
    uploaded_at: str
