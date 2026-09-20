class OpenWANotAvailableError(Exception):
    """Raised when the OpenWA gateway cannot be reached."""

    def __init__(self, base_url: str) -> None:
        self.base_url = base_url
        super().__init__(
            f"WhatsApp gateway is not reachable at {base_url}. "
            "Start it with: docker compose -f docker-compose.dev.yml up -d"
        )
