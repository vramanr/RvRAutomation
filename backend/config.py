from pydantic_settings import BaseSettings
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Server configuration. API keys come from user input, not env."""
    host: str = "0.0.0.0"
    port: int = 8000
    headless: bool = True
    max_concurrent_runs: int = 3
    screenshots_dir: str = str(BASE_DIR / "screenshots")
    recordings_dir: str = str(BASE_DIR / "recordings")
    reports_dir: str = str(BASE_DIR / "reports")
    database_path: str = str(BASE_DIR / "data" / "test_runs.db")
    test_run_timeout: int = 600  # 10 minutes max per run

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
