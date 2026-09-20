"""Shared helpers for OpenWA API field names (they differ from our internal names)."""


def session_phone(session: dict) -> str | None:
    phone = session.get("phoneNumber") or session.get("phone")
    if phone:
        return str(phone).lstrip("+")
    return None


def phone_from_chat_id(chat_id: str) -> str | None:
    if not chat_id:
        return None
    if chat_id.endswith("@c.us"):
        return chat_id.replace("@c.us", "")
    if chat_id.endswith("@s.whatsapp.net"):
        return chat_id.replace("@s.whatsapp.net", "")
    return None


def ack_to_status(data: dict) -> str | None:
    status = data.get("status")
    if status:
        return str(status).lower()
    ack = data.get("ack")
    if ack is not None:
        return {0: "pending", 1: "sent", 2: "delivered", 3: "read", -1: "failed"}.get(
            int(ack), "sent"
        )
    return None


def inbound_sender_name(data: dict) -> str | None:
    contact = data.get("contact") or {}
    return (
        data.get("senderName")
        or data.get("pushName")
        or contact.get("pushName")
        or contact.get("name")
        or data.get("notifyName")
    )


def inbound_body(data: dict) -> str | None:
    return data.get("body") or data.get("text") or data.get("content")
