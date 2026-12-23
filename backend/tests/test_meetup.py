def test_meetup_pins_can_only_be_shared_and_read_inside_accepted_match(client, sign_in, profile_body):
    me = sign_in()
    partner = sign_in('partner@usm.edu')
    outsider = sign_in('outsider@usm.edu')
    client.put('/me', headers=me, json=profile_body)
    profile = client.put('/me', headers=partner, json={**profile_body, 'name': 'Alex'}).json()
    connection = client.post('/connections', json={'profile_id': profile['id']}, headers=me).json()
    path = f"/connections/{connection['id']}/meetup"
    my_pin = {'spot': 'cochran', 'avatar': 'woman'}
    their_pin = {'spot': 'wilber', 'avatar': 'man'}

    assert client.get(path, headers=me).status_code == 409
    assert client.put(path, headers=me, json=my_pin).status_code == 409
    client.patch(f"/connections/{connection['id']}", headers=partner, json={'status': 'accepted'}).raise_for_status()
    assert client.put(path, headers=me, json=my_pin).json() == {'yours': my_pin, 'partner': None}
    assert client.put(path, headers=partner, json=their_pin).json() == {'yours': their_pin, 'partner': my_pin}
    assert client.get(path, headers=me).json() == {'yours': my_pin, 'partner': their_pin}
    assert client.get(path, headers=outsider).status_code == 404
    assert client.put(path, headers=outsider, json=their_pin).status_code == 404
    assert client.put(path, headers=me, json={'spot': '31.33,-89.33'}).status_code == 422
    assert client.put(path, headers=me, json={'spot': None}).json() == {'yours': None, 'partner': their_pin}
    assert client.get(path, headers=partner).json() == {'yours': their_pin, 'partner': None}
