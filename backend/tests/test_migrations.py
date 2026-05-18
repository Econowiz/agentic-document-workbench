from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from app.core.settings import get_settings


def test_alembic_initial_migration_upgrades_empty_database(tmp_path, monkeypatch) -> None:
    database_url = f"sqlite:///{tmp_path / 'migration-test.db'}"
    monkeypatch.setenv("DATABASE_URL", database_url)
    get_settings.cache_clear()
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))

    try:
        command.upgrade(config, "head")
        engine = create_engine(database_url)
        inspector = inspect(engine)

        assert "workflow_runs" in inspector.get_table_names()
        assert "audit_events" in inspector.get_table_names()
        assert "trace_url" in [column["name"] for column in inspector.get_columns("workflow_runs")]
    finally:
        get_settings.cache_clear()
