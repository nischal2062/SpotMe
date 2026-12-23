import re
from unittest.mock import patch

from app.main import settings


def test_smtp_sign_in_sends_code_to_mailbox_instead_of_http_response(client, monkeypatch):
    monkeypatch.setattr(settings, 'smtp_host', 'smtp.example.com')
    monkeypatch.setattr(settings, 'mail_from', 'SpotMe <login@example.com>')
    email = 'student@usm.edu'

    with patch('app.main.smtplib.SMTP') as smtp_factory:
        smtp = smtp_factory.return_value.__enter__.return_value
        response = client.post('/auth/request-code', json={'email': email})

    assert response.status_code == 200
    assert 'development_code' not in response.json()
    smtp.starttls.assert_called_once()
    message = smtp.send_message.call_args.args[0]
    assert message['To'] == email
    code = re.search(r'\b[0-9]{6}\b', message.get_content()).group()
    verified = client.post('/auth/verify', json={'email': email, 'code': code})
    assert verified.status_code == 200
    assert 'access_token' in verified.json()
