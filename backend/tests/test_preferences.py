def test_preferences_rank_matches_and_keep_socials_locked_after_acceptance(client, sign_in, profile_body):
    me = sign_in()
    similar = sign_in('similar@usm.edu')
    different = sign_in('different@usm.edu')
    settings = {
        'major': 'Dance',
        'classification': 'Freshman',
        'activities': ['Dance'],
        'socials': {'strava': 'https://strava.com/athletes/4321?utm_source=share'},
    }
    for headers, name, details in [
        (me, 'Taylor', settings),
        (similar, 'Alex', {**settings, 'major': 'dance'}),
        (different, 'Sam', {'major': 'Engineering', 'classification': 'Senior', 'activities': ['Running']}),
    ]:
        response = client.put('/me', headers=headers, json={**profile_body, **details, 'name': name})
        assert response.status_code == 200, response.text

    matches = client.get('/matches', headers=me).json()
    assert [(match['profile']['name'], match['score']) for match in matches] == [('Alex', 100), ('Sam', 84)]
    assert matches[0]['shared_activities'] == ['Dance']
    assert 'socials' not in matches[0]['profile']
    outgoing = client.post('/connections', headers=me, json={'profile_id': matches[0]['profile']['id']}).json()
    assert client.get('/connections', headers=me).json()[0]['incoming'] is False
    pending = client.get('/connections', headers=similar).json()[0]
    assert pending['incoming'] is True and 'socials' not in pending['partner']
    response = client.patch(f"/connections/{outgoing['id']}", headers=similar, json={'status': 'accepted'})
    assert response.status_code == 200
    partner = client.get('/connections', headers=similar).json()[0]['partner']
    assert 'socials' not in partner
    assert partner['profile_unlocked'] is False

    response = client.put('/me', headers=me, json=profile_body)
    assert response.json()['major'] == 'Dance'
    assert response.json()['socials'] == {'strava': 'https://www.strava.com/athletes/4321'}


def test_socials_reject_links_outside_supported_profile_pages(client, sign_in, profile_body):
    headers = sign_in()
    for link in ['http://strava.com/athletes/123', 'https://strava.com.example.org/athletes/123',
                 'https://strava.com/activities/123', 'javascript:alert(1)']:
        response = client.put('/me', headers=headers, json={**profile_body, 'socials': {'strava': link}})
        assert response.status_code == 422
