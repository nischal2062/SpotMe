from contextlib import asynccontextmanager
from datetime import timedelta, timezone
from hashlib import sha256
import secrets
import smtplib
import ssl
from email.message import EmailMessage

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, event
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, SQLModel, create_engine, select

from .config import settings
from .matching import compatibility
from .models import ActivityLog, AuthSession, Availability, Challenge, CheckIn, Connection, MeetupPin, Profile, ProfilePreferences, Workout, WorkoutDetails, now
from .schemas import ActivityLogRequest, DailyCheckInRequest, ConnectionRequest, ConnectionResponse, EmailRequest, MeetupPinUpdate, ProfileUpdate, VerifyRequest, WorkoutRequest

engine = create_engine(settings.database_url, connect_args={'check_same_thread': False}
                       if settings.database_url.startswith('sqlite') else {})
if settings.database_url.startswith('sqlite'):
    @event.listens_for(engine, 'connect')
    def sqlite_foreign_keys(connection, _):
        connection.execute('PRAGMA foreign_keys=ON')


@asynccontextmanager
async def lifespan(app):
    if settings.environment == 'production' and not settings.smtp_host:
        raise RuntimeError('Production requires SMTP configuration')
    SQLModel.metadata.create_all(engine)
    yield


app = FastAPI(title='SpotMe API', version='0.1.0', lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins.split(','),
                   allow_methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
                   allow_headers=['Authorization', 'Content-Type'])
bearer = HTTPBearer()


def db_session():
    with Session(engine) as db:
        yield db


def digest(value):
    return sha256(value.encode()).hexdigest()


def current_user(auth: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(db_session)):
    session = db.get(AuthSession, digest(auth.credentials))
    if not session or session.expires_at <= now():
        raise HTTPException(401, 'Please sign in again')
    user = db.get(Profile, session.profile_id)
    if not user or user.campus != settings.campus_domain or (user.is_demo and settings.environment != 'development'):
        raise HTTPException(401, 'Account unavailable')
    return user


def slots(db, user_id):
    return db.exec(select(Availability).where(Availability.profile_id == user_id)).all()


def public_profile(user, preferences=None, *, share_socials=False):
    result = {key: getattr(user, key) for key in
              ('id', 'name', 'bio', 'experience', 'goals', 'gym', 'is_demo')}
    result.update(major=preferences.major if preferences else '',
                  classification=preferences.classification if preferences else '',
                  activities=preferences.activities if preferences else [])
    if share_socials:
        result['socials'] = preferences.socials if preferences else {}
    return result


def partner_preview(user, preferences=None):
    return {
        'id': user.id, 'name': user.name.split()[0] if user.name.strip() else 'Student',
        'experience': user.experience, 'goals': user.goals, 'is_demo': user.is_demo,
        'activities': preferences.activities if preferences else [],
        'bio': '', 'gym': '', 'major': '', 'classification': '', 'profile_unlocked': False,
    }


def completed_together(db, connection):
    if connection.status != 'accepted':
        return False
    mine = CheckIn.__table__.alias('sender_checkin')
    theirs = CheckIn.__table__.alias('recipient_checkin')
    statement = (select(Workout.id)
                 .join(mine, mine.c.workout_id == Workout.id)
                 .join(theirs, theirs.c.workout_id == Workout.id)
                 .where(Workout.connection_id == connection.id, Workout.starts_at <= now(),
                        mine.c.profile_id == connection.sender_id,
                        theirs.c.profile_id == connection.recipient_id))
    return db.exec(statement).first() is not None


def issue_token(db, user):
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(digest=digest(token), profile_id=user.id, expires_at=now() + timedelta(days=7)))
    db.commit()
    return {'access_token': token, 'token_type': 'bearer'}


@app.get('/health')
def health():
    return {'status': 'ok', 'campus': settings.campus_name, 'development': settings.environment == 'development'}


@app.post('/auth/request-code')
def request_code(body: EmailRequest, db: Session = Depends(db_session)):
    email = str(body.email).lower()
    if email.rsplit('@', 1)[1] != settings.campus_domain:
        raise HTTPException(422, f'Use your @{settings.campus_domain} email')
    challenge = db.get(Challenge, email)
    if challenge and challenge.sent_at > now() - timedelta(seconds=60):
        raise HTTPException(429, 'Wait 60 seconds before requesting another code')
    code = f'{secrets.randbelow(1000000):06d}'
    salt = secrets.token_hex(16)
    if challenge:
        challenge.digest, challenge.salt = digest(salt + code), salt
        challenge.expires_at, challenge.sent_at, challenge.attempts = now() + timedelta(minutes=10), now(), 0
    else:
        challenge = Challenge(email=email, digest=digest(salt + code), salt=salt,
                              expires_at=now() + timedelta(minutes=10))
    if settings.smtp_host:
        message = EmailMessage()
        message['Subject'], message['From'], message['To'] = 'Your SpotMe sign-in code', settings.mail_from, email
        message.set_content(f'Your SpotMe code is {code}. It expires in 10 minutes. Do not share it.')
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
                smtp.starttls(context=ssl.create_default_context())
                if settings.smtp_user:
                    smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(message)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(503, 'Email delivery failed. Please try again later.')
    elif settings.environment != 'development':
        raise HTTPException(503, 'Email delivery is not configured')
    db.add(challenge)
    db.commit()
    result = {'message': 'Code sent. It expires in 10 minutes.'}
    if settings.environment == 'development' and not settings.smtp_host:
        result = {'message': 'Development mode: no email sent.', 'development_code': code}
    return result


@app.post('/auth/verify')
def verify(body: VerifyRequest, db: Session = Depends(db_session)):
    email = str(body.email).lower()
    challenge = db.exec(select(Challenge).where(Challenge.email == email).with_for_update()).first()
    if not challenge or challenge.expires_at <= now() or challenge.attempts >= 5:
        raise HTTPException(400, 'Code expired or unavailable. Request another code.')
    challenge.attempts += 1
    if not secrets.compare_digest(challenge.digest, digest(challenge.salt + body.code)):
        db.add(challenge)
        db.commit()
        raise HTTPException(400, 'Incorrect code')
    user = db.exec(select(Profile).where(Profile.email == email)).first()
    if not user:
        user = Profile(email=email, campus=settings.campus_domain)
        db.add(user)
        db.flush()
    db.delete(challenge)
    return issue_token(db, user)


@app.post('/auth/logout', status_code=204)
def logout(auth: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(db_session)):
    session = db.get(AuthSession, digest(auth.credentials))
    if session:
        db.delete(session)
        db.commit()


@app.get('/me')
def me(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    preferences = db.get(ProfilePreferences, user.id)
    return {**public_profile(user, preferences, share_socials=True), 'email': user.email, 'discoverable': user.discoverable,
            'availability': [{'day': s.day, 'start': s.start, 'end': s.end} for s in slots(db, user.id)]}


@app.put('/me')
def update_me(body: ProfileUpdate, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    values = body.model_dump(exclude_unset=True)
    preference_fields = {'major', 'classification', 'activities', 'socials'}
    preferences = db.get(ProfilePreferences, user.id) or ProfilePreferences(profile_id=user.id)
    for key in preference_fields & values.keys():
        value = values[key]
        setattr(preferences, key, value.strip() if isinstance(value, str) else value)
    if preference_fields & values.keys():
        db.add(preferences)
    for key, value in body.model_dump(exclude={'availability'} | preference_fields).items():
        setattr(user, key, value.strip() if isinstance(value, str) else value)
    db.add(user)
    db.exec(delete(Availability).where(Availability.profile_id == user.id))
    for slot in body.availability:
        db.add(Availability(profile_id=user.id, **slot.model_dump()))
    db.commit()
    return me(user, db)


@app.get('/matches')
def matches(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    if not user.name or not user.goals:
        raise HTTPException(409, 'Complete your profile to find partners')
    candidates = db.exec(select(Profile).where(Profile.campus == user.campus, Profile.id != user.id,
                                               Profile.discoverable == True, Profile.is_demo == user.is_demo)).all()
    availability = db.exec(select(Availability).join(Profile).where(Profile.campus == user.campus)).all()
    by_user = {}
    for slot in availability:
        by_user.setdefault(slot.profile_id, []).append(slot)
    connections = db.exec(select(Connection).where((Connection.sender_id == user.id) | (Connection.recipient_id == user.id))).all()
    excluded = {c.recipient_id if c.sender_id == user.id else c.sender_id for c in connections}
    eligible = [candidate for candidate in candidates
                if candidate.id not in excluded and candidate.name and candidate.goals]
    preferences = {p.profile_id: p for p in db.exec(select(ProfilePreferences).where(
        ProfilePreferences.profile_id.in_([user.id, *(candidate.id for candidate in eligible)]))).all()}
    result = []
    for candidate in eligible:
        candidate_preferences = preferences.get(candidate.id)
        score = compatibility(user, by_user.get(user.id, []), candidate, by_user.get(candidate.id, []),
                              preferences.get(user.id), candidate_preferences)
        if score['overlap_minutes'] >= 30:
            result.append({'profile': partner_preview(candidate, candidate_preferences), **score})
    return sorted(result, key=lambda match: (-match['score'], match['profile']['id']))


def own_connection(db, connection_id, user):
    connection = db.get(Connection, connection_id)
    if not connection or user.id not in (connection.sender_id, connection.recipient_id):
        raise HTTPException(404, 'Connection not found')
    return connection


def accepted_connection(db, connection_id, user):
    connection = own_connection(db, connection_id, user)
    if connection.status != 'accepted':
        raise HTTPException(409, 'Accept the partner request first')
    return connection


def meetup_pins(db, connection, user):
    partner_id = connection.sender_id if connection.recipient_id == user.id else connection.recipient_id
    pins = db.exec(select(MeetupPin).where(MeetupPin.connection_id == connection.id,
                                          MeetupPin.profile_id.in_([user.id, partner_id]))).all()
    by_profile = {pin.profile_id: {'spot': pin.spot, 'avatar': pin.avatar} for pin in pins}
    return {'yours': by_profile.get(user.id), 'partner': by_profile.get(partner_id)}


@app.get('/connections/{connection_id}/meetup')
def get_meetup(connection_id: str, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    return meetup_pins(db, accepted_connection(db, connection_id, user), user)


@app.put('/connections/{connection_id}/meetup')
def save_meetup(connection_id: str, body: MeetupPinUpdate, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    connection = accepted_connection(db, connection_id, user)
    key = (connection.id, user.id)
    pin = db.get(MeetupPin, key)
    if body.spot is None:
        if pin:
            db.delete(pin)
            db.commit()
    else:
        if not pin:
            pin = MeetupPin(connection_id=connection.id, profile_id=user.id)
        pin.spot, pin.avatar = body.spot, body.avatar
        db.add(pin)
        try:
            db.commit()
        except IntegrityError:
            # Two devices may try to create the same first pin at once.
            db.rollback()
            pin = db.get(MeetupPin, key)
            if not pin:
                raise
            pin.spot, pin.avatar = body.spot, body.avatar
            db.commit()
    return meetup_pins(db, connection, user)


@app.post('/connections', status_code=201)
def connect(body: ConnectionRequest, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    other = db.get(Profile, body.profile_id)
    if not other or other.id == user.id or other.campus != user.campus or not other.discoverable or other.is_demo != user.is_demo:
        raise HTTPException(404, 'Partner unavailable')
    if not user.name or not user.goals or not other.name or not other.goals:
        raise HTTPException(409, 'Both profiles must be complete')
    connection = Connection(sender_id=user.id, recipient_id=other.id, pair_key=':'.join(sorted([user.id, other.id])))
    db.add(connection)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'A request already exists')
    db.refresh(connection)
    return connection


@app.get('/connections')
def connections(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    rows = db.exec(select(Connection).where((Connection.sender_id == user.id) | (Connection.recipient_id == user.id))).all()
    result = []
    for connection in rows:
        incoming = connection.recipient_id == user.id
        partner_id = connection.sender_id if incoming else connection.recipient_id
        person = db.get(Profile, partner_id)
        preferences = db.get(ProfilePreferences, partner_id)
        unlocked = completed_together(db, connection)
        partner = ({**public_profile(person, preferences, share_socials=True), 'profile_unlocked': True}
                   if unlocked else partner_preview(person, preferences))
        result.append({**connection.model_dump(), 'incoming': incoming, 'partner': partner})
    return result


@app.get('/connections/{connection_id}/profile')
def partner_profile(connection_id: str, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    connection = own_connection(db, connection_id, user)
    if not completed_together(db, connection):
        raise HTTPException(403, 'Both partners must check in to a shared workout before profiles unlock')
    partner_id = connection.sender_id if connection.recipient_id == user.id else connection.recipient_id
    return {**public_profile(db.get(Profile, partner_id), db.get(ProfilePreferences, partner_id),
                             share_socials=True), 'profile_unlocked': True}


@app.patch('/connections/{connection_id}')
def respond(connection_id: str, body: ConnectionResponse, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    connection = own_connection(db, connection_id, user)
    if connection.recipient_id != user.id or connection.status != 'pending':
        raise HTTPException(409, 'Only the recipient can respond to a pending request')
    connection.status = body.status
    db.add(connection)
    db.commit()
    return {'status': connection.status}


@app.post('/sessions', status_code=201)
def create_workout(body: WorkoutRequest, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    connection = accepted_connection(db, body.connection_id, user)
    starts_at = body.starts_at.astimezone(timezone.utc)
    if not now() + timedelta(hours=3) <= starts_at <= now() + timedelta(days=90):
        raise HTTPException(422, 'Plan at least 3 hours ahead. For an immediate activity use Match now.')
    workout = Workout(**body.model_dump(exclude={'starts_at'}), starts_at=starts_at, creator_id=user.id)
    db.add(workout)
    db.commit()
    db.refresh(workout)
    return {'id': workout.id}


@app.get('/sessions')
def workouts(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    rows = db.exec(select(Workout).join(Connection).where((Connection.sender_id == user.id) | (Connection.recipient_id == user.id)).order_by(Workout.starts_at)).all()
    checks = db.exec(select(CheckIn).where(CheckIn.profile_id == user.id)).all()
    checked = {c.workout_id for c in checks}
    result = []
    for row in rows:
        connection = db.get(Connection, row.connection_id)
        partner = db.get(Profile, connection.recipient_id if connection.sender_id == user.id else connection.sender_id)
        result.append({**row.model_dump(), 'starts_at': row.starts_at.isoformat(),
                       'duration_minutes': details.minutes if (details := db.get(WorkoutDetails, row.id)) else 60,
                       'checked_in': row.id in checked,
                       'partner_name': partner.name if completed_together(db, connection) else partner.name.split()[0]})
    return result


@app.post('/sessions/{workout_id}/check-in')
def check_in(workout_id: str, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    workout = db.get(Workout, workout_id)
    if not workout:
        raise HTTPException(404, 'Session not found')
    own_connection(db, workout.connection_id, user)
    if not workout.starts_at - timedelta(minutes=30) <= now() <= workout.starts_at + timedelta(hours=3):
        raise HTTPException(409, 'Check-in opens 30 minutes before and closes 3 hours after the start')
    existing = db.exec(select(CheckIn).where(CheckIn.workout_id == workout_id, CheckIn.profile_id == user.id)).first()
    if not existing:
        db.add(CheckIn(workout_id=workout_id, profile_id=user.id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    return {'checked_in': True}


@app.post('/auth/demo')
def demo(db: Session = Depends(db_session)):
    if settings.environment != 'development':
        raise HTTPException(404, 'Not found')
    from .seed import seed_demo
    user = seed_demo(db)
    from .seed import seed_spot_demo
    seed_spot_demo(db)
    return issue_token(db, user)


@app.get('/me/progress')
def progress(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    from .models import DailyCheckIn
    from .progress import summarize_progress
    checkins = db.exec(select(CheckIn).where(CheckIn.profile_id == user.id)).all()
    daily = db.exec(select(DailyCheckIn).where(DailyCheckIn.profile_id == user.id)).all()
    return summarize_progress(checkins, daily, now())


@app.get('/me/activity')
def activity_history(user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    logs = db.exec(select(ActivityLog, Workout).join(Workout).where(
        ActivityLog.profile_id == user.id).order_by(Workout.starts_at.desc())).all()
    return [{**log.model_dump(exclude={'profile_id'}), 'title': workout.title,
             'starts_at': workout.starts_at.isoformat()} for log, workout in logs]


@app.put('/sessions/{workout_id}/activity')
def log_activity(workout_id: str, body: ActivityLogRequest, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    workout = db.get(Workout, workout_id)
    if not workout:
        raise HTTPException(404, 'Workout not found')
    own_connection(db, workout.connection_id, user)
    checkin = db.exec(select(CheckIn).where(CheckIn.workout_id == workout_id, CheckIn.profile_id == user.id)).first()
    if not checkin or workout.starts_at > now():
        raise HTTPException(409, 'Check in to this workout after it starts before logging your activity')
    entry = db.get(ActivityLog, (workout_id, user.id))
    if not entry:
        entry = ActivityLog(workout_id=workout_id, profile_id=user.id, **body.model_dump())
    else:
        for key, value in body.model_dump().items():
            setattr(entry, key, value)
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        entry = db.get(ActivityLog, (workout_id, user.id))
        if not entry:
            raise
        for key, value in body.model_dump().items():
            setattr(entry, key, value)
        db.commit()
    return entry.model_dump(exclude={'profile_id'})


@app.put('/me/check-in')
def daily_check_in(body: DailyCheckInRequest, user: Profile = Depends(current_user), db: Session = Depends(db_session)):
    from .models import DailyCheckIn
    from .progress import CAMPUS_TIMEZONE
    day = now().astimezone(CAMPUS_TIMEZONE).date().isoformat()
    entry = db.exec(select(DailyCheckIn).where(DailyCheckIn.profile_id == user.id, DailyCheckIn.day == day)).first()
    if entry:
        entry.mood = body.mood
    else:
        entry = DailyCheckIn(profile_id=user.id, day=day, mood=body.mood)
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        entry = db.exec(select(DailyCheckIn).where(DailyCheckIn.profile_id == user.id, DailyCheckIn.day == day)).one()
        entry.mood = body.mood
        db.add(entry)
        db.commit()
    return progress(user, db)


from .spot import register_spot
register_spot(app, current_user, db_session, partner_preview)
