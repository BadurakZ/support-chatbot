from httpx import AsyncClient


async def register_and_login(
    client: AsyncClient,
    email: str = "anna@example.com",
    name: str = "Анна",
    password: str = "secret123",
) -> dict:
    response = await client.post(
        "/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert response.status_code == 201

    login = await client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200
    return login.json()


async def test_register_login_and_create_session(client: AsyncClient):
    register = await client.post(
        "/auth/register",
        json={"name": "Иван", "email": "ivan@example.com", "password": "qwerty123"},
    )
    assert register.status_code == 201
    assert register.json()["email"] == "ivan@example.com"
    assert "password" not in register.json()

    duplicate = await client.post(
        "/auth/register",
        json={"name": "Иван", "email": "ivan@example.com", "password": "qwerty123"},
    )
    assert duplicate.status_code == 409

    bad_login = await client.post(
        "/auth/login",
        json={"email": "ivan@example.com", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    auth = await register_and_login(client, email="maria@example.com", name="Мария")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    me = await client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "maria@example.com"

    session = await client.post("/chat/session", headers=headers)
    assert session.status_code == 201
    assert session.json()["id"] == 1

    unauthorized = await client.post("/chat/session")
    assert unauthorized.status_code == 401


async def test_send_message_saves_both_messages_and_history(client: AsyncClient):
    auth = await register_and_login(client)
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    session = await client.post("/chat/session", headers=headers)
    session_id = session.json()["id"]

    response = await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Сколько идёт доставка?"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == "delivery"
    assert data["user_message"]["sender"] == "user"
    assert data["user_message"]["text"] == "Сколько идёт доставка?"
    assert data["bot_message"]["sender"] == "bot"
    assert "Доставка по России" in data["bot_message"]["text"]
    assert isinstance(data["suggestions"], list)

    history = await client.get(f"/chat/history/{session_id}", headers=headers)
    assert history.status_code == 200
    messages = history.json()["messages"]
    assert len(messages) == 2
    assert messages[0]["sender"] == "user"
    assert messages[1]["sender"] == "bot"
    assert messages[0]["text"] == "Сколько идёт доставка?"
    assert messages[1]["text"] == data["bot_message"]["text"]

    fallback = await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "абракадабра"},
    )
    assert fallback.status_code == 200
    assert fallback.json()["intent"] == "fallback"
    assert "Не понял вопрос" in fallback.json()["bot_message"]["text"]

    order = await client.post(
        "/chat/message",
        headers=headers,
        json={"session_id": session_id, "text": "Где заказ VLT-123456?"},
    )
    assert order.status_code == 200
    assert order.json()["intent"] == "order_status"

    history = await client.get(f"/chat/history/{session_id}", headers=headers)
    assert len(history.json()["messages"]) == 6


async def test_history_access_and_validation_errors(client: AsyncClient):
    first = await register_and_login(client, email="first@example.com", name="Первый")
    second = await register_and_login(client, email="second@example.com", name="Второй")
    first_headers = {"Authorization": f"Bearer {first['access_token']}"}
    second_headers = {"Authorization": f"Bearer {second['access_token']}"}

    session = await client.post("/chat/session", headers=first_headers)
    session_id = session.json()["id"]

    other_history = await client.get(f"/chat/history/{session_id}", headers=second_headers)
    assert other_history.status_code == 404

    other_message = await client.post(
        "/chat/message",
        headers=second_headers,
        json={"session_id": session_id, "text": "Привет"},
    )
    assert other_message.status_code == 404

    empty = await client.post(
        "/chat/message",
        headers=first_headers,
        json={"session_id": session_id, "text": "   "},
    )
    assert empty.status_code == 422

    too_long = await client.post(
        "/chat/message",
        headers=first_headers,
        json={"session_id": session_id, "text": "а" * 501},
    )
    assert too_long.status_code == 422

    invalid_id = await client.get("/chat/history/abc", headers=first_headers)
    assert invalid_id.status_code == 422

    missing = await client.get("/chat/history/99999", headers=first_headers)
    assert missing.status_code == 404

    bad_token = await client.get(
        "/chat/history/1",
        headers={"Authorization": "Bearer invalid.token.value"},
    )
    assert bad_token.status_code == 401

    no_session = await client.post(
        "/chat/message",
        headers=first_headers,
        json={"session_id": 99999, "text": "Привет"},
    )
    assert no_session.status_code == 404


async def test_bot_keywords_and_order_status(client: AsyncClient):
    auth = await register_and_login(client)
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    session_id = (await client.post("/chat/session", headers=headers)).json()["id"]

    checks = [
        ("Привет", "greeting"),
        ("Как вернуть товар?", "returns"),
        ("Какая гарантия?", "warranty"),
        ("Как связаться с оператором?", "operator"),
    ]
    for text, intent in checks:
        response = await client.post(
            "/chat/message",
            headers=headers,
            json={"session_id": session_id, "text": text},
        )
        assert response.status_code == 200
        assert response.json()["intent"] == intent
