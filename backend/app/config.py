from typing import Self

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AttendTrack"
    app_env: str = "development"
    debug: bool = False
    api_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./attendtrack.db"
    jwt_secret_key: str = "development-only-change-me-before-deploying-32chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    business_timezone: str = "Asia/Kolkata"
    max_location_batch_size: int = 100
    max_location_accuracy_meters: float = 100
    max_location_age_seconds: int = 300
    location_stale_threshold_minutes: int = 15
    allow_provisional_offline_checkin: bool = False
    office_latitude: float | None = None
    office_longitude: float | None = None
    office_radius_meters: float = 150
    work_start_time: str = "09:30"
    work_end_time: str = "18:30"
    grace_minutes: int = 15

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_postgres_url(cls, value: str) -> str:
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value.removeprefix("postgres://")
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value.removeprefix("postgresql://")
        return value

    @model_validator(mode="after")
    def production_secrets_are_configured(self) -> Self:
        if self.app_env.lower() == "production":
            if self.debug:
                raise ValueError("DEBUG must be false in production")
            if self.jwt_secret_key.startswith("development-only-") or len(self.jwt_secret_key) < 32:
                raise ValueError("Set a unique JWT_SECRET_KEY with at least 32 characters in production")
        return self


settings = Settings()
