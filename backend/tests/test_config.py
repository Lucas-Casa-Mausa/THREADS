from pathlib import Path
import pytest
from pydantic import ValidationError
from app.core.config import Settings

ENV_EXAMPLE = Path(__file__).resolve().parent.parent / ".env.example"
VALID_KEY = "0123456789abcdef" * 4

@pytest.fixture(autouse=True)
def clean_environment(monkeypatch):
    """Environment variables win over env files, so clear the ones under test."""
    for name in ("DATABASE_URL", "SECRET_KEY", "DEBUG", "CORS_ORIGINS"):
        monkeypatch.delenv(name, raising=False)

def write_env(tmp_path, secret_key: str) -> Path:
    """Copy .env.example replacing its SECRET_KEY, as the README instructs."""
    lines = [
        f"SECRET_KEY={secret_key}" if line.startswith("SECRET_KEY=") else line
        for line in ENV_EXAMPLE.read_text().splitlines()
    ]
    env_file = tmp_path / ".env"
    env_file.write_text("\n".join(lines))
    return env_file

def test_env_example_with_generated_key_loads(tmp_path):
    """Test that a copy of .env.example works once a key is set."""
    settings = Settings(_env_file=write_env(tmp_path, VALID_KEY))
    assert settings.SECRET_KEY == VALID_KEY
    assert settings.CORS_ORIGINS == ["http://localhost:5173", "http://localhost:3000"]

def test_env_example_without_key_is_rejected():
    """Test that an untouched copy of .env.example says how to generate a key."""
    with pytest.raises(ValidationError) as exc_info:
        Settings(_env_file=ENV_EXAMPLE)
    errors = exc_info.value.errors()
    assert [e["loc"] for e in errors] == [("SECRET_KEY",)]
    assert "openssl rand -hex 32" in errors[0]["msg"]

@pytest.mark.parametrize(
    "secret_key",
    [
        "short",
        # Published in earlier versions of this repository.
        "your-secret-key-change-in-production-use-openssl-rand-hex-32",
        "your-secret-key-here-change-in-production",
    ],
)
def test_weak_secret_key_is_rejected(monkeypatch, secret_key):
    """Test that short or publicly known keys are rejected with instructions."""
    monkeypatch.setenv("SECRET_KEY", secret_key)
    with pytest.raises(ValidationError, match="openssl rand -hex 32"):
        Settings(_env_file=None)

@pytest.mark.parametrize(
    "value, expected",
    [
        ("http://a.com,http://b.com", ["http://a.com", "http://b.com"]),
        (" http://a.com , http://b.com, ", ["http://a.com", "http://b.com"]),
        ("http://a.com", ["http://a.com"]),
        ('["http://a.com", "http://b.com"]', ["http://a.com", "http://b.com"]),
    ],
)
def test_cors_origins_formats(monkeypatch, value, expected):
    """Test that CORS_ORIGINS accepts a comma-separated string or a JSON list."""
    monkeypatch.setenv("SECRET_KEY", VALID_KEY)
    monkeypatch.setenv("CORS_ORIGINS", value)
    assert Settings(_env_file=None).CORS_ORIGINS == expected

def test_cors_origins_invalid_json_is_rejected(monkeypatch):
    """Test that a malformed JSON list fails instead of becoming a bogus origin."""
    monkeypatch.setenv("SECRET_KEY", VALID_KEY)
    monkeypatch.setenv("CORS_ORIGINS", '["http://a.com"')
    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        Settings(_env_file=None)
