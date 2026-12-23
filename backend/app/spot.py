"""Activity-first matching. Queue claims and session creation commit atomically."""
from datetime import timedelta, timezone
from fastapi import Depends, HTTPException
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from .models import Connection, MeetupPin, Profile, ProfilePreferences, SpotIntent, Workout, WorkoutDetails, now
from .schemas import SpotRequest

SPOTS = {
    'payne': 'Payne Center', 'fields': 'Intramural Fields', 'union': 'Union Complex',
    'stadium': 'M.M. Roberts Stadium', 'cochran': 'Thad Cochran Center',
    'longleaf-trace': 'Longleaf Trace · USM Gateway',
    'century-park-north': 'Century Park North', 'scott': 'Scott Hall', 'hillcrest': 'Hillcrest Hall',
    'mccarty': 'Oseola McCarty Hall', 'wilber': 'Wilber Hall', 'hattiesburg-hall': 'Hattiesburg Hall',
}


def register_spot(app, current_user, db_session, preview):
    def as_utc(value):
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)

    def serialize(db, intent, viewer):
        result = intent.model_dump(exclude={'profile_id'})
        result['starts_at'] = as_utc(intent.starts_at).isoformat()
        result['expires_at'] = as_utc(intent.expires_at).isoformat()
        if intent.status == 'waiting' and as_utc(intent.expires_at) <= now():
            result['status'] = 'expired'
        person = db.get(Profile, intent.profile_id)
        result['person'] = preview(person, db.get(ProfilePreferences, person.id))
        result['location'] = SPOTS[intent.spot]
        if intent.status == 'matched' and intent.profile_id == viewer.id:
            workout = db.get(Workout, intent.workout_id)
            connection = db.get(Connection, workout.connection_id)
            other = connection.recipient_id if connection.sender_id == viewer.id else connection.sender_id
            result['partner'] = preview(db.get(Profile, other), db.get(ProfilePreferences, other))
            result['connection_id'] = connection.id
        return result

    def candidates(db, user):
        declined = db.exec(select(Connection).where(Connection.status == 'declined',
            (Connection.sender_id == user.id) | (Connection.recipient_id == user.id))).all()
        excluded = [c.recipient_id if c.sender_id == user.id else c.sender_id for c in declined]
        return db.exec(select(SpotIntent).join(Profile).where(
            SpotIntent.profile_id != user.id, SpotIntent.status == 'waiting', SpotIntent.expires_at > now(),
            SpotIntent.profile_id.not_in(excluded),
            Profile.campus == user.campus, Profile.is_demo == user.is_demo, Profile.discoverable == True)).all()

    @app.get('/spot')
    def lobby(user=Depends(current_user), db=Depends(db_session)):
        own = db.get(SpotIntent, user.id)
        openings = [serialize(db, item, user) for item in candidates(db, user)]
        return {'mine': serialize(db, own, user) if own else None, 'openings': openings,
                'server_time': now().isoformat()}

    @app.delete('/spot', status_code=204)
    def leave(user=Depends(current_user), db=Depends(db_session)):
        intent = db.get(SpotIntent, user.id)
        if intent:
            # A confirmed workout stays in Plans; this clears only the search.
            db.delete(intent)
            db.commit()

    @app.post('/spot/demo-reset')
    def reset_demo(user=Depends(current_user), db=Depends(db_session)):
        from .config import settings
        from .seed import seed_spot_demo
        if not user.is_demo or settings.environment != 'development':
            raise HTTPException(404, 'Not found')
        own = db.get(SpotIntent, user.id)
        if own:
            db.delete(own)
            db.flush()
        seed_spot_demo(db, reset=True)
        return lobby(user, db)

    @app.post('/spot')
    def search(body: SpotRequest, user=Depends(current_user), db=Depends(db_session)):
        current = now()
        if not user.name or not user.goals or not user.discoverable:
            raise HTTPException(409, 'Complete your profile and enable discovery before matching')
        own = db.get(SpotIntent, user.id)
        if own and (own.status == 'matched' or as_utc(own.expires_at) > current) and own.status != 'cancelled':
            return serialize(db, own, user)
        starts = current if body.mode == 'now' else body.starts_at.astimezone(timezone.utc)
        if body.mode == 'planned' and not current + timedelta(hours=3) <= starts <= current + timedelta(days=7):
            raise HTTPException(422, 'Plan at least 3 hours ahead and within the next 7 days')
        # Planned requests close three hours before start; now requests last 15 minutes.
        expiry = current + timedelta(minutes=15) if body.mode == 'now' else starts - timedelta(hours=3)
        connections = db.exec(select(Connection).where(
            (Connection.sender_id == user.id) | (Connection.recipient_id == user.id))).all()
        pairs = {c.pair_key: c for c in connections}
        eligible = []
        for item in candidates(db, user):
            pair_key = ':'.join(sorted([item.profile_id, user.id]))
            connection = pairs.get(pair_key)
            if connection and connection.status == 'declined':
                continue
            if item.mode != body.mode or item.activity != body.activity or item.spot != body.spot:
                continue
            if body.mode == 'planned' and as_utc(item.starts_at) != starts:
                continue
            if body.request_id and item.id != body.request_id:
                continue
            # New encounters come first; academic similarity is not a gate.
            previous = db.exec(select(Workout.id).where(Workout.connection_id == connection.id)).all() if connection else []
            other = db.get(Profile, item.profile_id)
            a_pref, b_pref = db.get(ProfilePreferences, user.id), db.get(ProfilePreferences, other.id)
            fit = 10 * int(user.experience == other.experience) + 2 * len(set(user.goals) & set(other.goals))
            if a_pref and b_pref:
                fit += int(bool(a_pref.major) and a_pref.major.casefold() == b_pref.major.casefold())
                fit += int(bool(a_pref.classification) and a_pref.classification == b_pref.classification)
            eligible.append((len(previous), -fit, as_utc(item.created_at), item))
        if body.request_id and not eligible:
            raise HTTPException(409, 'That spot is no longer available. Refresh and choose another.')
        intent = SpotIntent(profile_id=user.id, mode=body.mode, activity=body.activity, spot=body.spot,
                            minutes=body.minutes, starts_at=starts, expires_at=expiry)
        if own:
            # Compare the old search ID so concurrent replacements cannot overwrite a match.
            claimed = db.exec(update(SpotIntent).where(SpotIntent.profile_id == user.id,
                SpotIntent.id == own.id, SpotIntent.status == own.status).values(**intent.model_dump(exclude={'profile_id'})))
            if claimed.rowcount != 1:
                db.rollback()
                raise HTTPException(409, 'Your search changed. Refresh and try again.')
        else:
            db.add(intent)
        try:
            db.flush()
            for _, _, _, candidate in sorted(eligible, key=lambda row: row[:3]):
                claim = db.exec(update(SpotIntent).where(SpotIntent.id == candidate.id,
                    SpotIntent.status == 'waiting', SpotIntent.expires_at > now()).values(status='matching'))
                if claim.rowcount != 1:
                    continue
                pair = ':'.join(sorted([user.id, candidate.profile_id]))
                connection = pairs.get(pair)
                if not connection:
                    connection = Connection(sender_id=candidate.profile_id, recipient_id=user.id,
                                            pair_key=pair, status='accepted')
                else:
                    connection.status = 'accepted'
                db.add(connection)
                db.flush()
                workout = Workout(connection_id=connection.id, creator_id=user.id, starts_at=starts,
                                  title=body.activity, location=SPOTS[body.spot])
                db.add(workout)
                db.flush()
                db.add(WorkoutDetails(workout_id=workout.id, minutes=min(body.minutes, candidate.minutes)))
                for person_id in (user.id, candidate.profile_id):
                    db.exec(update(SpotIntent).where(SpotIntent.profile_id == person_id).values(
                        status='matched', workout_id=workout.id, starts_at=starts,
                        minutes=min(body.minutes, candidate.minutes)))
                    pin = db.get(MeetupPin, (connection.id, person_id)) or MeetupPin(
                        connection_id=connection.id, profile_id=person_id, spot=body.spot)
                    pin.spot = body.spot
                    db.add(pin)
                break
            else:
                if body.request_id:
                    db.rollback()
                    raise HTTPException(409, 'Someone just took that spot. Try another.')
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, 'Your search changed. Refresh before trying again.') from None
        db.expire_all()
        return serialize(db, db.get(SpotIntent, user.id), user)
