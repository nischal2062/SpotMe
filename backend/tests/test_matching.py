from types import SimpleNamespace as Item
from app.matching import compatibility


def person(goals=('Build strength',), experience='beginner'):
    return Item(goals=goals, experience=experience)


def slot(day=0, start=1020, end=1080):
    return Item(day=day, start=start, end=end)


def test_identical_profiles_score_100():
    result = compatibility(person(), [slot()], person(), [slot()])
    assert result['score'] == 100
    assert result['overlap_minutes'] == 60


def test_partial_overlap_uses_union_and_weights():
    result = compatibility(person(), [slot()], person(experience='advanced'), [slot(start=1050, end=1110)])
    assert result['score'] == 50  # 60 × (30/90) + 30 × 1 + 10 × 0
    assert result['overlap_minutes'] == 30


def test_no_slots_does_not_invent_overlap():
    result = compatibility(person(), [], person(), [])
    assert result['overlap_minutes'] == 0
    assert result['score'] == 40


def test_different_days_do_not_overlap():
    assert compatibility(person(), [slot()], person(), [slot(day=1)])['overlap_minutes'] == 0


def test_duplicate_slots_do_not_inflate_score():
    assert compatibility(person(), [slot(), slot()], person(), [slot()])['score'] == 100
