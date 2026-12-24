from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from typing import List
from uuid import UUID
from app.db.session import get_db
from app.db.models.progress import Progress
from app.db.models.user import User
from app.schemas.progress import ProgressResponse, ProgressCreate
from app.api.deps import get_current_user

router = APIRouter(prefix="/progress", tags=["progress"])

@router.get("/{user_id}", response_model=List[ProgressResponse])
async def get_user_progress(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all progress for the authenticated user."""
    if current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot access another user's progress",
        )
    result = await db.execute(
        select(Progress).where(Progress.user_id == current_user.id)
    )
    progress = result.scalars().all()
    return progress

@router.post("/", response_model=ProgressResponse, status_code=status.HTTP_201_CREATED)
async def create_or_update_progress(
    progress_data: ProgressCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark a section as complete for the authenticated user."""

    # Read the id up front: a rollback expires current_user, and reloading it lazily
    # is not possible in async code.
    user_id = current_user.id
    query = select(Progress).where(
        Progress.user_id == user_id,
        Progress.section == progress_data.section
    )

    result = await db.execute(query)
    progress = result.scalar_one_or_none()

    if not progress:
        progress = Progress(
            user_id=user_id,
            section=progress_data.section,
            completed=progress_data.completed
        )
        db.add(progress)
        try:
            await db.commit()
        except IntegrityError:
            # A concurrent request created the row (uq_user_section): update that one.
            await db.rollback()
            result = await db.execute(query)
            progress = result.scalar_one()

    progress.completed = progress_data.completed
    await db.commit()
    await db.refresh(progress)

    return progress
