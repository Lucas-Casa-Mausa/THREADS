from typing import Annotated
from pydantic import AfterValidator, EmailStr

# Emails identify accounts, and people type them in any case.
AccountEmail = Annotated[EmailStr, AfterValidator(str.lower)]
