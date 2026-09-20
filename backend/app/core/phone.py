import re


def normalize_phone(phone: str) -> str | None:
    """Normalize phone to digits-only international format."""
    if not phone:
        return None
    cleaned = re.sub(r"[^\d+]", "", phone.strip())
    if cleaned.startswith("+"):
        cleaned = cleaned[1:]
    cleaned = re.sub(r"\D", "", cleaned)
    if len(cleaned) < 8 or len(cleaned) > 15:
        return None
    return cleaned


def to_whatsapp_chat_id(phone: str) -> str:
    normalized = normalize_phone(phone)
    if not normalized:
        raise ValueError(f"Invalid phone number: {phone}")
    return f"{normalized}@c.us"
