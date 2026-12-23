from datetime import datetime, timezone
from types import SimpleNamespace as Item
from app.progress import summarize_progress


def test_streak_includes_rest_and_survives_until_end_of_next_day():
    daily = [Item(day='2026-11-11', mood='rest'), Item(day='2026-11-12', mood='ready')]
    result = summarize_progress([], daily, datetime(2026, 11, 13, 20, tzinfo=timezone.utc))
    assert result['streak_days'] == 2
    assert result['promises_kept'] == 0
    assert result['today_mood'] is None


def test_gap_breaks_streak():
    daily = [Item(day='2026-11-10', mood='ready')]
    assert summarize_progress([], daily, datetime(2026, 11, 13, 20, tzinfo=timezone.utc))['streak_days'] == 0


def test_campus_midnight_and_duplicate_activity():
    checkins = [Item(created_at=datetime(2026, 11, 14, 2, tzinfo=timezone.utc))] * 2
    result = summarize_progress(checkins, [Item(day='2026-11-13', mood='rest')], datetime(2026, 11, 14, 3, tzinfo=timezone.utc))
    assert result['streak_days'] == 1
    assert result['promises_kept'] == 2
    assert result['today_mood'] == 'rest'
    assert next(d for d in result['week'] if d['today'])['date'] == '2026-11-13'


def test_daily_checkin_is_private_and_idempotent(client, sign_in):
    user, other = sign_in(), sign_in('other@usm.edu')
    assert client.get('/me/progress', headers=user).json()['streak_days'] == 0
    for mood in ['ready', 'ready', 'rest']:
        result = client.put('/me/check-in', headers=user, json={'mood': mood})
        assert result.status_code == 200
        assert result.json()['streak_days'] == 1
        assert result.json()['promises_kept'] == 0
        assert result.json()['today_mood'] == mood
    assert client.get('/me/progress', headers=other).json()['streak_days'] == 0
    assert client.put('/me/check-in', headers=user, json={'mood': 'invalid'}).status_code == 422
