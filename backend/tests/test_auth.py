import asyncio
import json
import threading
import bcrypt
import pytest
from httpx import AsyncClient
from fastapi import status
from sqlalchemy import select, func
from app.core.security import create_access_token
from app.db.models.user import User
from datetime import timedelta

async def test_register_user_success(client: AsyncClient):
    """Test successful user registration."""
    payload = {
        "email": "newuser@example.com",
        "username": "newuser",
        "password": "SecurePassword123"
    }
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data["email"] == payload["email"]
    assert data["username"] == payload["username"]
    assert "id" in data
    assert "hashed_password" not in data

async def test_register_duplicate_email(client: AsyncClient, test_user):
    """Test that registering with an existing email returns 400 Bad Request."""
    payload = {
        "email": test_user.email,
        "username": "anothername",
        "password": "SecurePassword123"
    }
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "Email already registered" in response.json()["detail"]

async def test_register_concurrent_same_email(concurrent_client: AsyncClient, db_session):
    """Test that simultaneous registrations of one email create a single user."""
    payload = {
        "email": "race@example.com",
        "username": "racer",
        "password": "SecurePassword123"
    }
    responses = await asyncio.gather(
        *(concurrent_client.post("/api/auth/register", json=payload) for _ in range(5))
    )
    assert sorted(r.status_code for r in responses) == [201, 400, 400, 400, 400]
    for r in responses:
        if r.status_code == status.HTTP_400_BAD_REQUEST:
            assert r.json()["detail"] == "Email already registered"

    count = await db_session.scalar(
        select(func.count(User.id)).where(User.email == payload["email"])
    )
    assert count == 1

async def test_register_weak_password(client: AsyncClient):
    """Test that registering with password lacking uppercase/numbers returns 422."""
    payload = {
        "email": "weak@example.com",
        "username": "weakuser",
        "password": "weakpassword"
    }
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

async def test_login_success(client: AsyncClient, test_user):
    """Test login with correct credentials returns a valid JWT."""
    payload = {
        "email": test_user.email,
        "password": "Password123"
    }
    response = await client.post("/api/auth/login", json=payload)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

async def test_login_incorrect_password(client: AsyncClient, test_user):
    """Test login with incorrect password returns 401 Unauthorized."""
    payload = {
        "email": test_user.email,
        "password": "WrongPassword123"
    }
    response = await client.post("/api/auth/login", json=payload)
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "Incorrect email or password" in response.json()["detail"]

async def test_login_nonexistent_email(client: AsyncClient):
    """Test login with unregistered email returns 401 Unauthorized."""
    payload = {
        "email": "nobody@example.com",
        "password": "Password123"
    }
    response = await client.post("/api/auth/login", json=payload)
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "Incorrect email or password" in response.json()["detail"]

async def test_get_me_authenticated(client: AsyncClient, test_user, auth_headers):
    """Test /api/auth/me returns the current user profile when authenticated."""
    response = await client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["id"] == str(test_user.id)
    assert data["email"] == test_user.email
    assert data["username"] == test_user.username

async def test_get_me_unauthenticated(client: AsyncClient):
    """Test /api/auth/me rejects requests without token with 401 or 403."""
    response = await client.get("/api/auth/me")
    assert response.status_code in [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN]

async def test_get_me_invalid_token(client: AsyncClient):
    """Test /api/auth/me rejects invalid token with 401 Unauthorized."""
    headers = {"Authorization": "Bearer invalid.jwt.token"}
    response = await client.get("/api/auth/me", headers=headers)
    assert response.status_code == status.HTTP_401_UNAUTHORIZED

async def test_get_me_expired_token(client: AsyncClient, test_user):
    """Test /api/auth/me rejects expired token."""
    expired_token = create_access_token(
        data={"sub": str(test_user.id)},
        expires_delta=timedelta(minutes=-10)
    )
    headers = {"Authorization": f"Bearer {expired_token}"}
    response = await client.get("/api/auth/me", headers=headers)
    assert response.status_code == status.HTTP_401_UNAUTHORIZED

async def test_email_ignores_case(client: AsyncClient):
    """Test that the same address in another case is the same account."""
    payload = {"email": "Ana@Example.com", "username": "ana", "password": "SecurePassword123"}
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()["email"] == "ana@example.com"

    response = await client.post("/api/auth/register", json={**payload, "email": "ana@example.com"})
    assert response.status_code == status.HTTP_400_BAD_REQUEST

    response = await client.post(
        "/api/auth/login", json={"email": "ANA@example.com", "password": payload["password"]}
    )
    assert response.status_code == status.HTTP_200_OK

@pytest.mark.parametrize("username", ["ab\0cd", "ab\ud800cd"])
async def test_register_rejects_text_the_database_cannot_store(client: AsyncClient, username):
    """Test that a NUL or a broken emoji is invalid input, not a server error."""
    # json.dumps escapes both, as any client can; httpx's json= can't encode the second
    body = json.dumps({"email": "a@example.com", "username": username, "password": "SecurePassword123"})
    response = await client.post(
        "/api/auth/register", content=body, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "username"]

async def test_validation_errors_do_not_repeat_the_input(client: AsyncClient):
    """Test that a rejected password is not sent back in the response."""
    response = await client.post("/api/auth/register", json={
        "email": "a@example.com", "username": "ana", "password": "nouppercase1"
    })
    assert response.status_code == 422
    assert "nouppercase1" not in response.text

@pytest.mark.parametrize("route, function, expected", [
    ("login", "checkpw", status.HTTP_200_OK),
    ("register", "hashpw", status.HTTP_201_CREATED),
])
async def test_password_hashing_does_not_block_other_requests(
    client: AsyncClient, test_user, monkeypatch, route, function, expected
):
    """Test that the API answers other requests while a password is being hashed."""
    hashing, other_answered = threading.Event(), threading.Event()
    real = getattr(bcrypt, function)

    def slow(*args):
        hashing.set()
        # On the event loop this would time out: nothing else could run meanwhile
        assert other_answered.wait(timeout=2), "the event loop was blocked"
        return real(*args)

    monkeypatch.setattr(bcrypt, function, slow)
    email = test_user.email if route == "login" else "new@example.com"
    request = asyncio.create_task(client.post(
        f"/api/auth/{route}", json={"email": email, "username": "ana", "password": "Password123"}
    ))
    while not hashing.is_set():
        await asyncio.sleep(0.001)
    assert (await client.get("/")).status_code == status.HTTP_200_OK
    other_answered.set()

    assert (await request).status_code == expected
