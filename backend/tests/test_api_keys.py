import pytest
from httpx import AsyncClient


async def _get_token(client: AsyncClient) -> str:
    await client.post(
        "/api/v1/auth/register",
        json={"email": "apikey@example.com", "password": "testpass123"},
    )
    res = await client.post(
        "/api/v1/auth/login",
        json={"email": "apikey@example.com", "password": "testpass123"},
    )
    return res.json()["access_token"]


@pytest.mark.asyncio
async def test_create_api_key(client: AsyncClient):
    token = await _get_token(client)
    res = await client.post(
        "/api/v1/auth/api-keys",
        json={"name": "Test Key"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["name"] == "Test Key"
    assert data["key"].startswith("wps_")

    list_res = await client.get(
        "/api/v1/auth/api-keys",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1
