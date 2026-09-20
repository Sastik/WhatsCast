import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_and_login(client: AsyncClient):
    register_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "testpass123", "full_name": "Test User"},
    )
    assert register_res.status_code == 201
    assert register_res.json()["email"] == "test@example.com"

    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "testpass123"},
    )
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

    token = login_res.json()["access_token"]
    me_res = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "test@example.com"


@pytest.mark.asyncio
async def test_duplicate_register(client: AsyncClient):
    data = {"email": "dup@example.com", "password": "testpass123"}
    await client.post("/api/v1/auth/register", json=data)
    res = await client.post("/api/v1/auth/register", json=data)
    assert res.status_code == 400
