from typing import Annotated
from pydantic import AfterValidator, EmailStr, Field

# Text that PostgreSQL can store: it refuses NUL. Having a pattern also makes
# pydantic refuse lone surrogates (half of an emoji), which can't be encoded.
# For input only, so that rows stored before this rule stay readable.
StorableText = Annotated[str, Field(pattern=r"^[^\x00]+$")]

# Emails identify accounts, and people type them in any case.
AccountEmail = Annotated[EmailStr, AfterValidator(str.lower)]
