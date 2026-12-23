from datetime import timedelta
from sqlmodel import Session
from app import main
from app.models import CheckIn, Workout, now


def test_activity_privacy_unlocks_only_after_both_attend(client, sign_in, profile_body):
    a, b, stranger = sign_in('a@usm.edu'), sign_in('b@usm.edu'), sign_in('c@usm.edu')
    client.put('/me', headers=a, json={**profile_body, 'name': 'Taylor Smith', 'bio': 'Private intro'})
    person = client.put('/me', headers=b, json={**profile_body, 'name': 'Jordan Ellis', 'bio': 'Private Jordan intro',
        'major': 'Dance', 'socials': {'instagram': 'https://instagram.com/jordan'}}).json()
    match = client.get('/matches', headers=a).json()[0]['profile']
    assert match['name'] == 'Jordan' and match['bio'] == '' and match['major'] == ''
    connection = client.post('/connections', headers=a, json={'profile_id': person['id']}).json()
    connection_id = connection['id']
    path = f'/connections/{connection_id}/profile'
    client.patch(f'/connections/{connection_id}', headers=b, json={'status': 'accepted'})
    assert client.get(path, headers=a).status_code == 403
    workout_id = client.post('/sessions', headers=a, json={'connection_id': connection_id,
        'title': 'Run together', 'location': 'Payne', 'starts_at': (now() + timedelta(hours=4)).isoformat()}).json()['id']
    log_path = f'/sessions/{workout_id}/activity'
    log = {'activity': 'Running', 'minutes': 25, 'distance_km': 3, 'effort': 5}
    assert client.put(log_path, headers=a, json=log).status_code == 409
    with Session(main.engine) as db:
        workout = db.get(Workout, workout_id)
        workout.starts_at = now() - timedelta(minutes=30)
        db.add(workout)
        db.commit()
    client.post(f'/sessions/{workout_id}/check-in', headers=a)
    assert client.get(path, headers=a).status_code == 403
    client.post(f'/sessions/{workout_id}/check-in', headers=b)
    profile = client.get(path, headers=a).json()
    assert profile['name'] == 'Jordan Ellis' and profile['bio'] == 'Private Jordan intro'
    assert profile['socials']['instagram'] == 'https://www.instagram.com/jordan'
    assert client.get(path, headers=stranger).status_code == 404
    assert client.put(log_path, headers=a, json=log).status_code == 200
    assert client.put(log_path, headers=a, json={**log, 'minutes': 30}).status_code == 200
    entries = client.get('/me/activity', headers=a).json()
    assert len(entries) == 1 and entries[0]['minutes'] == 30
    assert client.get('/me/activity', headers=b).json() == []
    assert client.put(log_path, headers=stranger, json=log).status_code == 404
    assert client.put(log_path, headers=a, json={**log, 'minutes': -1}).status_code == 422
