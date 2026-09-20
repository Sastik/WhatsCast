from app.core.phone import normalize_phone, to_whatsapp_chat_id


def test_normalize_phone():
    assert normalize_phone("+91 98765 43210") == "919876543210"
    assert normalize_phone("9876543210") == "9876543210"
    assert normalize_phone("123") is None
    assert normalize_phone("") is None


def test_to_whatsapp_chat_id():
    assert to_whatsapp_chat_id("919876543210") == "919876543210@c.us"
