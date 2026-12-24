from typing import Literal
from pydantic import BaseModel
from uuid import UUID
from datetime import datetime

class ProgressBase(BaseModel):
    section: str
    completed: bool = False

class ProgressCreate(ProgressBase):
    # Only input is restricted: older rows may hold other values and must stay readable.
    section: Literal["hero", "timeline", "race", "deadlock", "code", "quiz"]

class ProgressUpdate(BaseModel):
    completed: bool

class ProgressResponse(ProgressBase):
    id: UUID
    user_id: UUID
    updated_at: datetime

    class Config:
        from_attributes = True
