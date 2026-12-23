from datetime import timedelta
from sqlmodel import Session, select
from app import main
from app.models import Connection, Profile, SpotIntent, Workout, now
import pytest


def students(client, sign_in, profile_body):
    a, b = sign_in('spot-a@usm.edu'), sign_in('spot-b@usm.edu')
    for headers, name in [(a, 'Alex One'), (b, 'Maya Two')]:
        client.put('/me', headers=headers, json={**profile_body, 'name': name, 'availability': []})
    return a, b


BODY = {'mode': 'now', 'activity': 'Running', 'spot': 'fields', 'minutes': 30}


@pytest.mark.parametrize('activity,mode', [('Running', 'now'), ('Walking', 'planned')])
def test_longleaf_trace_match_and_pins(client, sign_in, profile_body, activity, mode):
    a, b = students(client, sign_in, profile_body)
    body = {**BODY, 'spot': 'longleaf-trace', 'activity': activity, 'mode': mode}
    if mode == 'planned':
        body['starts_at'] = (now() + timedelta(hours=5)).isoformat()
    assert client.post('/spot', headers=a, json=body).json()['status'] == 'waiting'
    response = client.post('/spot', headers=b, json=body)
    assert response.status_code == 200, response.text
    matched = response.json()
    assert matched['status'] == 'matched'
    assert matched['location'] == 'Longleaf Trace · USM Gateway'
    workout = client.get('/sessions', headers=a).json()[0]
    assert workout['id'] == matched['workout_id']
    assert workout['location'] == 'Longleaf Trace · USM Gateway'
    pins = client.get(f"/connections/{matched['connection_id']}/meetup", headers=a).json()
    assert pins['yours']['spot'] == pins['partner']['spot'] == 'longleaf-trace'
    assert client.put(f"/connections/{matched['connection_id']}/meetup", headers=a,
                      json={'spot': 'longleaf-trace', 'avatar': 'neutral'}).status_code == 200


def test_longleaf_trace_rejects_other_activities(client, sign_in, profile_body):
    a, _ = students(client, sign_in, profile_body)
    for activity in ['Swimming', 'Strength training']:
        assert client.post('/spot', headers=a, json={**BODY, 'spot': 'longleaf-trace', 'activity': activity}).status_code == 422


def test_instant_match_creates_one_session_and_locks_profiles(client, sign_in, profile_body):
    a, b = students(client, sign_in, profile_body)
    waiting = client.post('/spot', headers=a, json=BODY).json()
    assert waiting['status'] == 'waiting'
    lobby = client.get('/spot', headers=b).json()
    assert len(lobby['openings']) == 1
    assert lobby['openings'][0]['person']['name'] == 'Alex'
    assert 'email' not in lobby['openings'][0]['person']
    matched = client.post('/spot', headers=b, json={**BODY, 'request_id': waiting['id']}).json()
    assert matched['status'] == 'matched' and matched['partner']['name'] == 'Alex'
    assert client.get('/spot', headers=a).json()['mine']['workout_id'] == matched['workout_id']
    # Retrying must not create another workout.
    assert client.post('/spot', headers=b, json=BODY).json()['workout_id'] == matched['workout_id']
    assert len(client.get('/sessions', headers=a).json()) == 1
    assert client.get('/sessions', headers=a).json()[0]['duration_minutes'] == 30
    assert client.get(f"/connections/{matched['connection_id']}/profile", headers=a).status_code == 403
    assert client.post(f"/sessions/{matched['workout_id']}/check-in", headers=a).status_code == 200
    assert client.post(f"/sessions/{matched['workout_id']}/check-in", headers=b).status_code == 200
    assert client.get(f"/connections/{matched['connection_id']}/profile", headers=a).json()['name'] == 'Maya Two'
    client.delete('/spot', headers=a)
    assert client.get('/spot', headers=a).json()['mine'] is None
    assert len(client.get('/sessions', headers=a).json()) == 1
    assert client.get('/sessions', headers=a).json()[0]['duration_minutes'] == 30


def test_planned_requires_three_hours_and_same_time(client, sign_in, profile_body):
    a, b = students(client, sign_in, profile_body)
    early = {**BODY, 'mode': 'planned', 'starts_at': (now() + timedelta(hours=2)).isoformat()}
    assert client.post('/spot', headers=a, json=early).status_code == 422
    assert client.post('/spot', headers=a, json={**early, 'starts_at': '2027-01-01T12:00:00'}).status_code == 422
    start = (now() + timedelta(hours=5)).replace(second=0, microsecond=0)
    plan = {**BODY, 'mode': 'planned', 'starts_at': start.isoformat()}
    one = client.post('/spot', headers=a, json=plan).json()
    wrong = {**plan, 'starts_at': (start + timedelta(hours=1)).isoformat(), 'request_id': one['id']}
    assert client.post('/spot', headers=b, json=wrong).status_code == 409
    assert client.post('/spot', headers=b, json=plan).json()['status'] == 'matched'
    assert client.get('/sessions', headers=a).json()[0]['starts_at'].startswith(start.isoformat()[:16])


def test_expiry_cancellation_and_activity_filter(client, sign_in, profile_body):
    a, b = students(client, sign_in, profile_body)
    first = client.post('/spot', headers=a, json=BODY).json()
    assert client.post('/spot', headers=b, json={**BODY, 'activity': 'Yoga'}).json()['status'] == 'waiting'
    client.delete('/spot', headers=b)
    with Session(main.engine) as db:
        intent = db.exec(select(SpotIntent).where(SpotIntent.id == first['id'])).one()
        intent.expires_at = now() - timedelta(seconds=1)
        db.add(intent)
        db.commit()
    assert client.get('/spot', headers=b).json()['openings'] == []
    assert client.get('/spot', headers=a).json()['mine']['status'] == 'expired'
    assert client.post('/spot', headers=b, json={**BODY, 'request_id': first['id']}).status_code == 409
    assert client.post('/spot', headers=a, json=BODY).json()['id'] != first['id']
    client.delete('/spot', headers=a)
    assert client.get('/spot', headers=b).json()['openings'] == []


def test_first_time_people_prioritized_and_demo_isolated(client, sign_in, profile_body):
    a, b = students(client, sign_in, profile_body)
    c = sign_in('spot-c@usm.edu')
    client.put('/me', headers=c, json={**profile_body, 'name': 'New Person'})
    ida = client.get('/me', headers=a).json()['id']
    idb = client.get('/me', headers=b).json()['id']
    with Session(main.engine) as db:
        con = Connection(sender_id=ida, recipient_id=idb, pair_key=':'.join(sorted([ida, idb])), status='accepted')
        db.add(con)
        db.flush()
        db.add(Workout(connection_id=con.id, creator_id=ida, starts_at=now() - timedelta(days=1), title='Past', location='Payne'))
        db.commit()
    client.post('/spot', headers=b, json=BODY)
    client.post('/spot', headers=c, json=BODY)
    # b and c would match each other, so create a fresh waiting pair for this ranking check.
    for headers in (b, c):
        client.delete('/spot', headers=headers)
    with Session(main.engine) as db:
        for headers in (b, c):
            pid = client.get('/me', headers=headers).json()['id']
            db.add(SpotIntent(profile_id=pid, **{k: v for k, v in BODY.items()}, starts_at=now(), expires_at=now() + timedelta(minutes=15)))
        db.commit()
    result = client.post('/spot', headers=a, json=BODY).json()
    assert result['partner']['name'] == 'New'
    demo_token = client.post('/auth/demo').json()['access_token']
    demo = {'Authorization': f'Bearer {demo_token}'}
    assert all(item['person']['is_demo'] for item in client.get('/spot', headers=demo).json()['openings'])
    assert all(not item['person']['is_demo'] for item in client.get('/spot', headers=a).json()['openings'])


def test_no_hidden_declined_or_closed_requests(client, sign_in, profile_body):
    a, b = students(client, sign_in, profile_body)
    ida, idb = [client.get('/me', headers=h).json()['id'] for h in (a, b)]
    client.post('/spot', headers=a, json=BODY)
    client.put('/me', headers=a, json={**profile_body, 'discoverable': False})
    assert client.get('/spot', headers=b).json()['openings'] == []
    client.put('/me', headers=a, json=profile_body)
    with Session(main.engine) as db:
        db.add(Connection(sender_id=ida, recipient_id=idb, pair_key=':'.join(sorted([ida, idb])), status='declined'))
        db.commit()
    assert client.get('/spot', headers=b).json()['openings'] == []
    assert client.post('/spot', headers=b, json=BODY).json()['status'] == 'waiting'


def test_demo_search_reset_is_development_only(client, sign_in):
    real = sign_in()
    assert client.post('/spot/demo-reset', headers=real).status_code == 404
    token = client.post('/auth/demo').json()['access_token']
    demo = {'Authorization': f'Bearer {token}'}
    result = client.post('/spot/demo-reset', headers=demo)
    assert result.status_code == 200
    assert len(result.json()['openings']) == 3
    assert result.json()['mine'] is None


def test_only_one_person_can_claim_a_spot(client, sign_in, profile_body, tmp_path):
    from concurrent.futures import ThreadPoolExecutor
    from sqlmodel import SQLModel, create_engine
    # Separate connections exercise the conditional claim against a real SQLite file.
    engine = create_engine(f'sqlite:///{tmp_path}/race.db', connect_args={'check_same_thread': False})
    SQLModel.metadata.create_all(engine)
    def database():
        with Session(engine) as db:
            yield db
    previous = main.app.dependency_overrides[main.db_session]
    main.app.dependency_overrides[main.db_session] = database
    try:
        users = [sign_in(f'racer{i}@usm.edu') for i in range(3)]
        for i, headers in enumerate(users):
            client.put('/me', headers=headers, json={**profile_body, 'name': f'Student {i}'})
        opening = client.post('/spot', headers=users[0], json=BODY).json()
        def claim(headers):
            return client.post('/spot', headers=headers, json={**BODY, 'request_id': opening['id']})
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(claim, users[1:]))
        assert sorted(result.status_code for result in results) == [200, 409]
        with Session(engine) as db:
            assert len(db.exec(select(Workout)).all()) == 1
            assert len(db.exec(select(SpotIntent).where(SpotIntent.status == 'matched')).all()) == 2
    finally:
        main.app.dependency_overrides[main.db_session] = previous
        engine.dispose()
