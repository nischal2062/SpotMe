"""Accountability days use the campus timezone, including rest-day check-ins."""
from datetime import date, timedelta
from zoneinfo import ZoneInfo

CAMPUS_TIMEZONE = ZoneInfo('America/Chicago')


def summarize_progress(checkins, daily_checkins, current_time):
    today = current_time.astimezone(CAMPUS_TIMEZONE).date()
    days = {entry.created_at.astimezone(CAMPUS_TIMEZONE).date() for entry in checkins}
    days.update(date.fromisoformat(entry.day) for entry in daily_checkins)
    # A streak stays alive until the end of the next campus-local day.
    cursor = today if today in days else today - timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    week_start = today - timedelta(days=today.weekday())
    week = []
    for offset in range(7):
        day = week_start + timedelta(days=offset)
        week.append({'date': day.isoformat(), 'label': day.strftime('%a'),
                     'active': day in days, 'today': day == today, 'future': day > today})
    daily = next((entry for entry in daily_checkins if entry.day == today.isoformat()), None)
    return {'streak_days': streak, 'promises_kept': len(checkins), 'week': week,
            'today_mood': daily.mood if daily else None, 'checked_in_today': today in days}
