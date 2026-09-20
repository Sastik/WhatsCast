from typing import Any

import httpx

from app.config import get_settings
from app.core.exceptions import OpenWANotAvailableError

settings = get_settings()


class OpenWAClient:
    """HTTP client for the OpenWA gateway with a shared connection pool."""

    def __init__(self) -> None:
        self.base_url = settings.openwa_base_url.rstrip("/")
        self._client: httpx.AsyncClient | None = None

    @property
    def headers(self) -> dict[str, str]:
        return {"X-API-Key": settings.openwa_api_key, "Content-Type": "application/json"}

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=self.base_url,
                headers=self.headers,
                timeout=httpx.Timeout(60.0, connect=10.0),
            )
        return self._client

    async def close(self) -> None:
        if self._client and not self._client.is_closed:
            await self._client.aclose()
            self._client = None

    async def is_available(self) -> bool:
        try:
            await self.health_check()
            return True
        except OpenWANotAvailableError:
            return False

    async def health_check(self) -> dict:
        return await self._request("GET", "/health")

    async def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        client = await self._get_client()
        try:
            response = await client.request(method, path, **kwargs)
        except (httpx.ConnectError, httpx.RemoteProtocolError) as exc:
            raise OpenWANotAvailableError(self.base_url) from exc
        except httpx.TimeoutException as exc:
            raise OpenWANotAvailableError(self.base_url) from exc

        if response.status_code >= 400:
            detail = response.text
            try:
                detail = response.json()
            except Exception:
                pass
            raise httpx.HTTPStatusError(
                f"OpenWA error {response.status_code}: {detail}",
                request=response.request,
                response=response,
            )
        if response.status_code == 204:
            return None
        return response.json()

    async def create_session(self, name: str) -> dict:
        return await self._request("POST", "/sessions", json={"name": name})

    async def start_session(self, session_id: str) -> dict:
        return await self._request("POST", f"/sessions/{session_id}/start")

    async def get_session(self, session_id: str) -> dict:
        return await self._request("GET", f"/sessions/{session_id}")

    async def get_qr(self, session_id: str) -> dict:
        return await self._request("GET", f"/sessions/{session_id}/qr")

    async def stop_session(self, session_id: str) -> None:
        await self._request("POST", f"/sessions/{session_id}/stop")

    async def delete_session(self, session_id: str) -> None:
        await self._request("DELETE", f"/sessions/{session_id}")

    async def send_text(self, session_id: str, chat_id: str, text: str) -> dict:
        return await self._request(
            "POST",
            f"/sessions/{session_id}/messages/send-text",
            json={"chatId": chat_id, "text": text},
        )

    async def send_bulk(self, session_id: str, messages: list[dict]) -> dict:
        return await self._request(
            "POST",
            f"/sessions/{session_id}/messages/send-bulk",
            json={"messages": messages},
        )

    async def create_webhook(self, session_id: str, url: str, events: list[str], secret: str) -> dict:
        return await self._request(
            "POST",
            f"/sessions/{session_id}/webhooks",
            json={"url": url, "events": events, "secret": secret},
        )

    async def get_chats(self, session_id: str, limit: int = 50) -> list:
        result = await self._request("GET", f"/sessions/{session_id}/chats", params={"limit": limit})
        return result if isinstance(result, list) else result.get("data", [])

    async def get_messages(self, session_id: str, chat_id: str, limit: int = 50) -> list:
        result = await self._request(
            "GET",
            f"/sessions/{session_id}/chats/{chat_id}/messages",
            params={"limit": limit},
        )
        return result if isinstance(result, list) else result.get("data", [])


openwa_client = OpenWAClient()
