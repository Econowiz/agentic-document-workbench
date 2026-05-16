from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Agentic Document-to-Action Workbench"
    app_env: str = "local"
    database_url: str = "postgresql+psycopg://workbench:workbench@localhost:5432/workbench"
    redis_url: str = "redis://localhost:6379/0"
    model_provider: str = "fake"
    gemini_api_key: str | None = None
    demo_operator_name: str = "Demo Operator"
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

