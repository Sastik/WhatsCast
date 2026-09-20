from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "WhatsApp SaaS Gateway"
    app_url: str = "http://localhost:5173"
    api_url: str = "http://localhost:8000"
    webhook_base_url: str = "http://host.docker.internal:8000"
    database_url: str = "postgresql+asyncpg://wpsaas:wpsaas_secret@localhost:5433/wpsaas"
    redis_url: str = "redis://localhost:6379/0"
    redis_enabled: bool = False
    secret_key: str = "change-me"
    access_token_expire_minutes: int = 1440
    openwa_base_url: str = "http://localhost:2785/api"
    openwa_api_key: str = "dev-admin-key"
    cors_origins: str = "http://localhost:5173"
    campaign_rate_limit_per_minute: int = 20
    max_recipients_per_campaign: int = 5000

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def webhook_public_url(self) -> str:
        """URL OpenWA (in Docker) uses to POST webhooks to this API."""
        return self.webhook_base_url or self.api_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
