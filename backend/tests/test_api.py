from datetime import datetime, timedelta, timezone
from sqlmodel import Session, select
from app import main
from app.models import AuthSession, Challenge, Workout, now


def test_health_and_auth_required(client):
    assert client.get('/health').json()['status'] == 'ok'
    assert client.get('/me').status_code in (401, 403)
    assert client.get('/me', headers={'Authorization': 'Bearer invalid'}).status_code == 401


def test_campus_email_and_resend_limit(client):
    for email in ['student@example.com', 'student@fakeusm.edu', 'student@usm.edu.example.com']:
        assert client.post('/auth/request-code', json={'email': email}).status_code == 422
    assert client.post('/auth/request-code', json={'email': 'student@usm.edu'}).status_code == 200
    assert client.post('/auth/request-code', json={'email': 'student@usm.edu'}).status_code == 429


def test_one_time_code_and_logout(client):
    email = 'student@usm.edu'
    code = client.post('/auth/request-code', json={'email': email}).json()['development_code']
    body = {'email': email, 'code': code}
    token = client.post('/auth/verify', json=body).json()['access_token']
    assert client.post('/auth/verify', json=body).status_code == 400
    headers = {'Authorization': f'Bearer {token}'}
    assert client.get('/me', headers=headers).json()['email'] == email
    assert client.post('/auth/logout', headers=headers).status_code == 204
    assert client.get('/me', headers=headers).status_code == 401


def test_code_attempt_limit(client):
    email = 'student@usm.edu'
    code = client.post('/auth/request-code', json={'email': email}).json()['development_code']
    wrong = '000000' if code != '000000' else '111111'
    for _ in range(5):
        assert client.post('/auth/verify', json={'email': email, 'code': wrong}).status_code == 400
    assert client.post('/auth/verify', json={'email': email, 'code': code}).status_code == 400


def test_expired_code(client):
    email = 'student@usm.edu'
    code = client.post('/auth/request-code', json={'email': email}).json()['development_code']
    with Session(main.engine) as db:
        challenge = db.get(Challenge, email)
        challenge.expires_at = now() - timedelta(seconds=1)
        db.add(challenge)
        db.commit()
    assert client.post('/auth/verify', json={'email': email, 'code': code}).status_code == 400


def test_expired_session(client, sign_in):
    headers = sign_in()
    with Session(main.engine) as db:
        session = db.exec(select(AuthSession)).one()
        session.expires_at = now() - timedelta(seconds=1)
        db.add(session)
        db.commit()
    assert client.get('/me', headers=headers).status_code == 401


def test_profile_validation_and_replacement(client, sign_in, profile_body):
    headers = sign_in()
    assert client.get('/matches', headers=headers).status_code == 409
    assert client.put('/me', headers=headers, json=profile_body).status_code == 200
    for availability in [
        [{'day': 0, 'start': 100, 'end': 200}, {'day': 0, 'start': 150, 'end': 250}],
        [{'day': 7, 'start': 100, 'end': 200}],
        [{'day': 0, 'start': 200, 'end': 100}],
    ]:
        assert client.put('/me', headers=headers, json={**profile_body, 'availability': availability}).status_code == 422
    assert client.get('/me', headers=headers).json()['availability'] == profile_body['availability']
    profile_body['availability'] = []
    assert client.put('/me', headers=headers, json=profile_body).json()['availability'] == []


def test_match_filters_and_private_fields(client, sign_in, profile_body):
    headers, other = sign_in(), sign_in('other@usm.edu')
    client.put('/me', headers=headers, json=profile_body)
    client.put('/me', headers=other, json={**profile_body, 'name': 'Jordan'})
    result = client.get('/matches', headers=headers).json()
    assert len(result) == 1
    assert result[0]['score'] == 100
    assert result[0]['overlap_minutes'] == 90
    assert 'email' not in result[0]['profile']
    client.put('/me', headers=other, json={**profile_body, 'discoverable': False})
    assert client.get('/matches', headers=headers).json() == []
    client.put('/me', headers=other, json={**profile_body, 'availability': [{'day': 1, 'start': 1020, 'end': 1110}]})
    assert client.get('/matches', headers=headers).json() == []


def test_partner_to_checkin_flow_and_authorization(client, sign_in, profile_body):
    a, b, outsider = sign_in('a@usm.edu'), sign_in('b@usm.edu'), sign_in('c@usm.edu')
    client.put('/me', headers=a, json=profile_body)
    partner = client.put('/me', headers=b, json={**profile_body, 'name': 'Jordan'}).json()
    request = client.post('/connections', headers=a, json={'profile_id': partner['id']})
    assert request.status_code == 201, request.text
    connection_id = request.json()['id']
    assert client.post('/connections', headers=a, json={'profile_id': partner['id']}).status_code == 409
    assert client.get('/matches', headers=a).json() == []
    assert client.patch(f'/connections/{connection_id}', headers=a, json={'status': 'accepted'}).status_code == 409
    assert client.patch(f'/connections/{connection_id}', headers=outsider, json={'status': 'accepted'}).status_code == 404
    workout = {'connection_id': connection_id, 'title': 'Strength day', 'location': 'Rec center',
               'starts_at': (datetime.now(timezone.utc) + timedelta(hours=4)).isoformat()}
    assert client.post('/sessions', headers=a, json=workout).status_code == 409
    assert client.patch(f'/connections/{connection_id}', headers=b, json={'status': 'accepted'}).status_code == 200
    assert client.post('/sessions', headers=outsider, json=workout).status_code == 404
    response = client.post('/sessions', headers=a, json=workout)
    assert response.status_code == 201, response.text
    workout_id = response.json()['id']
    with Session(main.engine) as db:
        row = db.get(Workout, workout_id)
        row.starts_at = now() + timedelta(minutes=15)
        db.add(row)
        db.commit()
    assert client.post(f'/sessions/{workout_id}/check-in', headers=outsider).status_code == 404
    assert client.get('/sessions', headers=outsider).json() == []
    for _ in range(2):
        assert client.post(f'/sessions/{workout_id}/check-in', headers=a).json()['checked_in']
    assert client.get('/sessions', headers=a).json()[0]['checked_in']
    assert not client.get('/sessions', headers=b).json()[0]['checked_in']
    workout['starts_at'] = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    future_id = client.post('/sessions', headers=a, json=workout).json()['id']
    assert client.post(f'/sessions/{future_id}/check-in', headers=a).status_code == 409
    workout['starts_at'] = '2030-01-01T12:00:00'
    assert client.post('/sessions', headers=a, json=workout).status_code == 422


def test_demo_isolation_and_production_guard(client, sign_in, monkeypatch, profile_body):
    token = client.post('/auth/demo').json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    assert client.get('/me', headers=headers).json()['is_demo']
    assert len(client.get('/matches', headers=headers).json()) == 2
    assert len(client.get('/connections', headers=headers).json()) == 2
    assert len(client.get('/sessions', headers=headers).json()) == 1
    real = sign_in()
    client.put('/me', headers=real, json=profile_body)
    assert client.get('/matches', headers=real).json() == []
    demo_id = client.get('/me', headers=headers).json()['id']
    assert client.post('/connections', headers=real, json={'profile_id': demo_id}).status_code == 404
    monkeypatch.setattr(main.settings, 'environment', 'production')
    assert client.post('/auth/demo').status_code == 404
    assert client.post('/auth/request-code', json={'email': 'new@usm.edu'}).status_code == 503
