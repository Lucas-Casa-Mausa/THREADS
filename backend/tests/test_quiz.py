import json
import pytest
from httpx import AsyncClient
from fastapi import status
from datetime import datetime, timedelta, timezone
from sqlalchemy import event, func, select
from app.db.models.quiz_question import QuizQuestion
from app.db.models.quiz_result import QuizResult
from app.db.seed import INITIAL_QUESTIONS, seed_quiz_questions
from app.db.models.user import User
from app.core.security import get_password_hash

SECTIONS = {"hero", "timeline", "race", "deadlock", "code"}

async def test_get_quiz_questions_sanitized(client: AsyncClient):
    """Test that quiz questions do not expose correct answers or secret feedbacks."""
    response = await client.get("/api/quiz/questions")
    assert response.status_code == status.HTTP_200_OK
    questions = response.json()
    assert [q["id"] for q in questions] == [q["id"] for q in INITIAL_QUESTIONS]
    for q in questions:
        assert "id" in q
        assert "question" in q
        assert "options" in q
        assert len(q["options"]) == 4
        assert q["section"] in SECTIONS
        # Security assertion: Gabarito and feedback must not leak in question fetch
        assert "correct" not in q
        assert "feedback" not in q

async def test_submit_quiz_answer_correct(client: AsyncClient, test_user: User, auth_headers: dict):
    """Test submitting a correct quiz answer."""
    payload = {
        "question_id": "q1",
        "selected": "b"
    }
    response = await client.post("/api/quiz/submit", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["is_correct"] is True
    assert data["score"] == 1
    assert data["correct_answer"] == "b"
    assert "Exato!" in data["message"]

async def test_submit_quiz_answer_incorrect(client: AsyncClient, test_user: User, auth_headers: dict):
    """Test submitting an incorrect quiz answer."""
    payload = {
        "question_id": "q1",
        "selected": "a"
    }
    response = await client.post("/api/quiz/submit", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["is_correct"] is False
    assert data["score"] == 0
    assert data["correct_answer"] == "b"
    assert "Quase!" in data["message"]

@pytest.mark.parametrize(
    "payload, expected_status",
    [
        ({"question_id": "nope", "selected": "a"}, status.HTTP_404_NOT_FOUND),
        ({"question_id": "q1", "selected": "z"}, 422),
        ({"question_id": "q1", "selected": ""}, 422),
    ],
)
async def test_submit_invalid_answer_stores_nothing(
    client: AsyncClient, test_user: User, auth_headers: dict, payload: dict, expected_status: int
):
    """Test that an unknown question or option is rejected without storing a result."""
    response = await client.post("/api/quiz/submit", json=payload, headers=auth_headers)
    assert response.status_code == expected_status

    res_results = await client.get(f"/api/quiz/results/{test_user.id}", headers=auth_headers)
    assert res_results.json() == []

async def test_quiz_results_and_summary(client: AsyncClient, test_user: User, auth_headers: dict):
    """Test fetching quiz results history and score summary."""
    # Submit 3 answers: 2 correct, 1 wrong
    await client.post("/api/quiz/submit", json={"question_id": "q1", "selected": "b"}, headers=auth_headers)
    await client.post("/api/quiz/submit", json={"question_id": "q2", "selected": "c"}, headers=auth_headers)
    await client.post("/api/quiz/submit", json={"question_id": "q3", "selected": "a"}, headers=auth_headers)

    # 1. Test results list
    res_results = await client.get(f"/api/quiz/results/{test_user.id}", headers=auth_headers)
    assert res_results.status_code == status.HTTP_200_OK
    results = res_results.json()
    assert len(results) == 3

    # 2. Test summary
    res_summary = await client.get(f"/api/quiz/summary/{test_user.id}", headers=auth_headers)
    assert res_summary.status_code == status.HTTP_200_OK
    summary = res_summary.json()
    assert summary["total_questions"] == 3
    assert summary["correct_answers"] == 2
    assert summary["total_score"] == 2
    assert round(summary["percentage"], 1) == 66.7

async def test_quiz_idor_protection(client: AsyncClient, test_user: User, auth_headers: dict, db_session):
    """Test that a user cannot access another user's quiz results or summary."""
    other_user = User(
        email="other_quiz@example.com",
        username="otherquiz",
        hashed_password=get_password_hash("Password123")
    )
    db_session.add(other_user)
    await db_session.commit()
    await db_session.refresh(other_user)

    # Results IDOR check
    res_results = await client.get(f"/api/quiz/results/{other_user.id}", headers=auth_headers)
    assert res_results.status_code == status.HTTP_403_FORBIDDEN

    # Summary IDOR check
    res_summary = await client.get(f"/api/quiz/summary/{other_user.id}", headers=auth_headers)
    assert res_summary.status_code == status.HTTP_403_FORBIDDEN

async def test_seed_quiz_questions_idempotent(db_session):
    """Test that running seed_quiz_questions multiple times does not duplicate questions."""
    # Run seed again
    await seed_quiz_questions(db_session)
    await seed_quiz_questions(db_session)

    result = await db_session.execute(select(func.count(QuizQuestion.id)))
    count = result.scalar()
    assert count == len(INITIAL_QUESTIONS)

async def test_seed_updates_questions_already_stored(db_session):
    """Test that editing a question in the seed reaches databases seeded before."""
    stored = await db_session.get(QuizQuestion, "q1")
    stored.question = "texto antigo"
    stored.position = 99
    await db_session.commit()

    await seed_quiz_questions(db_session)

    await db_session.refresh(stored)
    assert stored.question == INITIAL_QUESTIONS[0]["question"]
    assert stored.position == 0

async def test_seed_removes_questions_no_longer_in_the_file(db_session):
    """Test that a question taken out of the seed leaves the quiz."""
    removed = {**INITIAL_QUESTIONS[0], "id": "removed", "position": 99}
    db_session.add(QuizQuestion(**removed))
    await db_session.commit()

    await seed_quiz_questions(db_session)

    ids = (await db_session.execute(select(QuizQuestion.id))).scalars().all()
    assert sorted(ids) == sorted(q["id"] for q in INITIAL_QUESTIONS)

def test_seed_content_is_consistent():
    """Test that every question can be answered, and that every lesson has one."""
    assert {q["section"] for q in INITIAL_QUESTIONS} == SECTIONS
    ids = [q["id"] for q in INITIAL_QUESTIONS]
    assert len(set(ids)) == len(ids)
    for q in INITIAL_QUESTIONS:
        options = [o["id"] for o in q["options"]]
        assert options == ["a", "b", "c", "d"], q["id"]
        assert q["correct"] in options, q["id"]
        assert q["section"] in SECTIONS, q["id"]
        assert q["feedback"]["correct"] and q["feedback"]["incorrect"], q["id"]
    # The position of the right answer must not give it away
    assert {q["correct"] for q in INITIAL_QUESTIONS} == {"a", "b", "c", "d"}

async def test_guest_gets_feedback_and_nothing_is_stored(client: AsyncClient, db_session):
    """Test that the quiz works without an account, without storing the answer."""
    response = await client.post("/api/quiz/submit", json={"question_id": "q1", "selected": "b"})
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["is_correct"] is True
    assert response.json()["correct_answer"] == "b"
    assert (await db_session.execute(select(func.count(QuizResult.id)))).scalar() == 0

async def test_submit_with_invalid_token_is_rejected(client: AsyncClient):
    """Test that a bad token is an error, not a silent fallback to guest."""
    response = await client.post(
        "/api/quiz/submit",
        json={"question_id": "q1", "selected": "b"},
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert response.status_code == status.HTTP_401_UNAUTHORIZED

async def test_summary_counts_the_latest_answer_of_each_question(
    client: AsyncClient, test_user: User, auth_headers: dict, db_session
):
    """Test that retakes replace earlier answers and every question counts."""
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    history = [("q1", False), ("q2", True), ("q3", True), ("q4", False), ("q1", True)]
    for minute, (question_id, is_correct) in enumerate(history):
        db_session.add(QuizResult(
            user_id=test_user.id, question_id=question_id, selected="a",
            is_correct=is_correct, score=int(is_correct),
            submitted_at=start + timedelta(minutes=minute),
        ))
    await db_session.commit()

    summary = (await client.get(f"/api/quiz/summary/{test_user.id}", headers=auth_headers)).json()
    assert summary == {"total_questions": 4, "correct_answers": 3, "total_score": 3, "percentage": 75.0}

@pytest.mark.parametrize("question_id", ["q1\0", "\ud800"])
async def test_submit_rejects_text_the_database_cannot_store(client: AsyncClient, question_id):
    """Test that a NUL or a broken emoji is invalid input, not a server error."""
    response = await client.post(
        "/api/quiz/submit",
        content=json.dumps({"question_id": question_id, "selected": "a"}),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422

async def test_submit_is_rate_limited(client: AsyncClient):
    """Test that a script can't flood the only write route open to guests."""
    answer = {"question_id": "q1", "selected": "b"}
    codes = [(await client.post("/api/quiz/submit", json=answer)).status_code for _ in range(121)]
    assert set(codes[:120]) == {status.HTTP_200_OK}
    assert codes[120] == status.HTTP_429_TOO_MANY_REQUESTS

async def test_summary_does_not_load_the_whole_history(
    client: AsyncClient, test_user: User, auth_headers: dict, db_session
):
    """Test that the cost of the summary does not grow with the number of retakes."""
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    for minute in range(20):
        db_session.add(QuizResult(
            user_id=test_user.id, question_id=f"q{minute % 2 + 1}", selected="a",
            is_correct=True, score=1, submitted_at=start + timedelta(minutes=minute),
        ))
    await db_session.commit()
    db_session.expunge_all()

    loaded = []
    count_load = lambda result, _context: loaded.append(result)
    event.listen(QuizResult, "load", count_load)
    try:
        response = await client.get(f"/api/quiz/summary/{test_user.id}", headers=auth_headers)
    finally:
        event.remove(QuizResult, "load", count_load)

    assert response.json()["total_questions"] == 2
    assert len(loaded) <= 2
