"""Runtime configuration for GCC-OS (environment-driven, offline-safe defaults)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _flag(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    db_path: str = field(default_factory=lambda: os.getenv("GCC_OS_DB_PATH", str(BASE_DIR / "data" / "gcc_os.db")))
    seed_path: str = field(default_factory=lambda: str(BASE_DIR / "data" / "seed_meridian.json"))
    # MOCK_LLM=true (default) => fully deterministic, offline. Set MOCK_LLM=false + an API key for the live adapter.
    mock_llm: bool = field(default_factory=lambda: _flag("MOCK_LLM", "true"))
    llm_provider: str = field(default_factory=lambda: os.getenv("LLM_PROVIDER", "openai").lower())
    openai_api_key: str = field(default_factory=lambda: os.getenv("OPENAI_API_KEY", ""))
    openai_model: str = field(default_factory=lambda: os.getenv("OPENAI_MODEL", "gpt-4o-mini"))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.0-flash"))
    llm_timeout_s: float = field(default_factory=lambda: float(os.getenv("LLM_TIMEOUT_S", "12")))
    cors_origins: tuple[str, ...] = ("http://localhost:3000", "http://127.0.0.1:3000")


def get_settings() -> Settings:
    return Settings()
