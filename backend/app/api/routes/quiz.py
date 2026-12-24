from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func, select
from typing import List, Optional
from uuid import UUID
from app.db.session import get_db
from app.db.models.quiz_result import QuizResult
from app.db.models.user import User
from app.schemas.quiz import (
    QuizQuestion, 
    QuizSubmit, 
    QuizFeedback, 
    QuizResultResponse,
    QuizSummary
)
from app.services.quiz_service import get_questions, get_question_by_id, check_answer
from app.core.limiter import limiter
from app.api.deps import get_current_user, get_optional_user

router = APIRouter(prefix="/quiz", tags=["quiz"])

@router.get("/questions", response_model=List[QuizQuestion])
async def get_quiz_questions(db: AsyncSession = Depends(get_db)):
    """Get all quiz questions (without correct answers)."""
    return await get_questions(db)

# Per IP, and a whole classroom may share one: high enough for people, not for scripts.
@router.post("/submit", response_model=QuizFeedback)
@limiter.limit("120/minute")
async def submit_quiz_answer(
    request: Request,
    submission: QuizSubmit,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """Check a quiz answer. Guests get the feedback too, but only users have it stored."""

    question = await get_question_by_id(db, submission.question_id)
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )
    if submission.selected not in {option["id"] for option in question.options}:
        # Literal code: the starlette constant for 422 was renamed between versions.
        raise HTTPException(
            status_code=422,
            detail="Selected option does not belong to this question",
        )

    result = check_answer(question, submission.selected)

    if current_user:
        # Always bind the result to the authenticated user — never trust the payload.
        db.add(QuizResult(
            user_id=current_user.id,
            question_id=submission.question_id,
            selected=submission.selected,
            is_correct=result["is_correct"],
            score=result["score"]
        ))
        await db.commit()

    return QuizFeedback(**result)

@router.get("/results/{user_id}", response_model=List[QuizResultResponse])
async def get_quiz_results(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all quiz results for the authenticated user."""
    if current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot access another user's quiz results",
        )
    result = await db.execute(
        select(QuizResult)
        .where(QuizResult.user_id == current_user.id)
        .order_by(QuizResult.submitted_at.desc())
    )
    results = result.scalars().all()
    return results

@router.get("/summary/{user_id}", response_model=QuizSummary)
async def get_quiz_summary(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get quiz summary statistics for the authenticated user."""
    if current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot access another user's quiz summary",
        )

    # Latest answer of each question. The database picks them: the history grows
    # with every retake, and loading all of it here would stall the event loop.
    recency = func.row_number().over(
        partition_by=QuizResult.question_id,
        order_by=QuizResult.submitted_at.desc(),
    )
    answers = (
        select(QuizResult.is_correct, QuizResult.score, recency.label("recency"))
        .where(QuizResult.user_id == current_user.id)
        .subquery()
    )
    result = await db.execute(select(answers).where(answers.c.recency == 1))
    latest_results = result.all()

    if not latest_results:
        return QuizSummary(
            total_questions=0,
            correct_answers=0,
            total_score=0,
            percentage=0.0
        )
    
    total = len(latest_results)
    correct = sum(1 for r in latest_results if r.is_correct)
    score = sum(r.score for r in latest_results)
    percentage = (correct / total * 100) if total > 0 else 0
    
    return QuizSummary(
        total_questions=total,
        correct_answers=correct,
        total_score=score,
        percentage=percentage
    )
