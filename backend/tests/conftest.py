import os
import pytest
import pytest_asyncio
from typing import AsyncGenerator
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import NullPool, StaticPool

SQLITE_URL = "sqlite+aiosqlite:///:memory:"

# The suite drops every table, so it only ever connects to TEST_DATABASE_URL.
# DATABASE_URL may be a real development database and is never read here.
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL") or SQLITE_URL
IS_SQLITE = TEST_DATABASE_URL.startswith("sqlite")

# Set test environment before any app imports. DATABASE_URL is overridden so that
# not even the app's own engine can reach the development database.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["SECRET_KEY"] = "threads-test-secret-key-at-least-32-chars-long-2026-safe"
os.environ["DEBUG"] = "True"

from app.main import app
from app.db.session import Base, get_db
from app.db.base import User, Progress, QuizResult, QuizQuestion
from app.db.seed import seed_quiz_questions
from app.core.limiter import limiter
from app.core.security import get_password_hash, create_access_token

if IS_SQLITE:
    # StaticPool: all connections share the same in-memory DB.
    test_engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
else:
    # NullPool: asyncpg connections can't outlive the event loop of a single test.
    test_engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)

TestAsyncSessionLocal = async_sessionmaker(
    test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

@pytest_asyncio.fixture(scope="function")
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Create a fresh database and seed quiz questions for each test function."""
    async with test_engine.begin() as conn:
        # An interrupted run leaves tables behind in a persistent database.
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    
    async with TestAsyncSessionLocal() as session:
        await seed_quiz_questions(session)
        yield session
    
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

@pytest.fixture(autouse=True)
def reset_rate_limiter() -> None:
    """Keep the per-IP counters of one test from throttling the next."""
    limiter.reset()

@pytest_asyncio.fixture(scope="function")
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Async test client with overridden database dependency."""
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    
    app.dependency_overrides.clear()

@pytest_asyncio.fixture
async def concurrent_client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Client whose requests each get their own session, as in production."""
    if IS_SQLITE:
        pytest.skip(
            "needs independent connections: in-memory SQLite shares a single one, "
            "set TEST_DATABASE_URL to a disposable Postgres database"
        )

    async def override_get_db():
        async with TestAsyncSessionLocal() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    # Report unhandled errors as 500 instead of raising them out of asyncio.gather.
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()

@pytest_asyncio.fixture
async def test_user(db_session: AsyncSession) -> User:
    """Create and return a test user."""
    user = User(
        email="testuser@example.com",
        username="testuser",
        hashed_password=get_password_hash("Password123")
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user

@pytest_asyncio.fixture
def auth_headers(test_user: User) -> dict:
    """Generate authorization headers for test_user."""
    token = create_access_token(data={"sub": str(test_user.id)})
    return {"Authorization": f"Bearer {token}"}
