import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel, Session, create_engine
from app import main

@pytest.fixture
def client(monkeypatch):
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)
    monkeypatch.setattr(main, 'engine', engine)
    monkeypatch.setattr(main.settings, 'environment', 'development')
    monkeypatch.setattr(main.settings, 'smtp_host', '')
    monkeypatch.setattr(main.settings, 'campus_domain', 'usm.edu')
    def test_db():
        with Session(engine) as session:
            yield session
    main.app.dependency_overrides[main.db_session] = test_db
    with TestClient(main.app) as test_client:
        yield test_client
    main.app.dependency_overrides.clear()
    engine.dispose()

@pytest.fixture
def sign_in(client):
    def login(email='student@usm.edu'):
        response = client.post('/auth/request-code', json={'email': email})
        assert response.status_code == 200, response.text
        response = client.post('/auth/verify', json={'email': email, 'code': response.json()['development_code']})
        assert response.status_code == 200, response.text
        return {'Authorization': f"Bearer {response.json()['access_token']}"}
    return login

@pytest.fixture
def profile_body():
    return {'name': 'Taylor', 'bio': 'Looking for a workout partner.', 'experience': 'beginner',
            'goals': ['Build strength', 'Stay consistent'], 'gym': 'Campus recreation center',
            'availability': [{'day': 0, 'start': 1020, 'end': 1110}]}
