"""Explainable ranking over weekly local campus time (America/Chicago)."""
LEVELS = {'beginner': 0, 'intermediate': 1, 'advanced': 2}
CLASS_YEARS = {'Freshman': 0, 'Sophomore': 1, 'Junior': 2, 'Senior': 3}


def minutes(slots):
    # Sets prevent duplicate intervals from inflating overlap.
    return {slot.day * 1440 + m for slot in slots for m in range(slot.start, slot.end)}


def compatibility(a, a_slots, b, b_slots, a_preferences=None, b_preferences=None):
    am, bm = minutes(a_slots), minutes(b_slots)
    shared = len(am & bm)
    schedule = shared / len(am | bm) if am or bm else 0
    ag, bg = set(a.goals), set(b.goals)
    goals = len(ag & bg) / len(ag | bg) if ag or bg else 0
    experience = 1 - abs(LEVELS[a.experience] - LEVELS[b.experience]) / 2
    schedule_weight, goal_weight, experience_weight = 60, 30, 10
    extra_points = {}
    shared_activities = []
    if a_preferences and b_preferences:
        aa, ba = set(a_preferences.activities), set(b_preferences.activities)
        if aa and ba:
            shared_activities = sorted(aa & ba)
            extra_points['activities'] = 10 * len(shared_activities) / len(aa | ba)
            schedule_weight -= 7
            goal_weight -= 3
        ac, bc = a_preferences.classification, b_preferences.classification
        if ac and bc and 'Other' not in (ac, bc):
            similarity = float(ac == bc)
            if ac in CLASS_YEARS and bc in CLASS_YEARS:
                similarity = 1 - abs(CLASS_YEARS[ac] - CLASS_YEARS[bc]) / 3
            extra_points['classification'] = 4 * similarity
            schedule_weight -= 2
            goal_weight -= 1
            experience_weight -= 1
        amj, bmj = a_preferences.major, b_preferences.major
        if amj and bmj:
            extra_points['major'] = 2 * (' '.join(amj.casefold().split()) == ' '.join(bmj.casefold().split()))
            schedule_weight -= 1
            goal_weight -= 1
    points = {'schedule': schedule * schedule_weight, 'goals': goals * goal_weight,
              'experience': experience * experience_weight, **extra_points}
    return {
        'score': round(sum(points.values())),
        'overlap_minutes': shared,
        'shared_goals': sorted(ag & bg),
        'shared_activities': shared_activities,
        'breakdown': {key: round(value, 1) for key, value in points.items()},
    }
