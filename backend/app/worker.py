from arq.connections import RedisSettings

from app.config import get_settings
from app.services.campaign_worker import process_campaign_job

settings = get_settings()


async def process_campaign(ctx: dict, campaign_id: str) -> None:
    import uuid

    await process_campaign_job(uuid.UUID(campaign_id))


class WorkerSettings:
    functions = [process_campaign]
    redis_settings = RedisSettings.from_dsn(settings.redis_url)


if __name__ == "__main__":
    from arq.worker import run_worker

    run_worker(WorkerSettings)
