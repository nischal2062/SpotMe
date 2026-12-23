from datetime import timedelta
from sqlmodel import select
from .config import settings
from .models import Availability, Connection, MeetupPin, Profile, ProfilePreferences, Workout, now


def seed_spot_demo(db, reset=False):
    from .models import SpotIntent
    starts = (now() + timedelta(hours=5)).replace(minute=0, second=0, microsecond=0)
    for email, mode, activity, spot, duration in [
        ('demo2@spotme.invalid', 'now', 'Running', 'fields', 30),
        ('demo3@spotme.invalid', 'now', 'Strength training', 'payne', 45),
        ('demo4@spotme.invalid', 'planned', 'Walking', 'cochran', 30),
    ]:
        person = db.exec(select(Profile).where(Profile.email == email, Profile.is_demo == True)).first()
        existing = db.get(SpotIntent, person.id)
        if existing and existing.status == 'matched' and not reset:
            continue
        if existing:
            db.delete(existing)
            db.flush()
        db.add(SpotIntent(profile_id=person.id, mode=mode, activity=activity, spot=spot, minutes=duration,
            starts_at=now() if mode == 'now' else starts,
            expires_at=now() + timedelta(minutes=15) if mode == 'now' else starts - timedelta(hours=3)))
    db.commit()


def seed_preferences(db):
    profiles = [
        ('demo@spotme.invalid', 'Computer Science', 'Sophomore', ['Strength training', 'Walking']),
        ('demo1@spotme.invalid', 'Kinesiology', 'Junior', ['Strength training']),
        ('demo2@spotme.invalid', 'Public Health', 'Sophomore', ['Running', 'Walking']),
        ('demo3@spotme.invalid', 'Computer Science', 'Freshman', ['Strength training', 'Group fitness']),
        ('demo4@spotme.invalid', 'Dance', 'Senior', ['Dance', 'Strength training']),
    ]
    for email, major, classification, activities in profiles:
        person = db.exec(select(Profile).where(Profile.email == email, Profile.is_demo == True)).first()
        if person and not db.get(ProfilePreferences, person.id):
            db.add(ProfilePreferences(profile_id=person.id, major=major,
                                      classification=classification, activities=activities))


def seed_demo_pin(db, viewer):
    partner = db.exec(select(Profile).where(Profile.email == 'demo1@spotme.invalid', Profile.is_demo == True)).first()
    if not partner:
        return
    connection = db.exec(select(Connection).where(
        Connection.pair_key == ':'.join(sorted([viewer.id, partner.id])), Connection.status == 'accepted'
    )).first()
    if connection and not db.get(MeetupPin, (connection.id, partner.id)):
        db.add(MeetupPin(connection_id=connection.id, profile_id=partner.id, spot='payne', avatar='man'))


def seed_demo(db):
    existing = db.exec(select(Profile).where(Profile.email == 'demo@spotme.invalid')).first()
    if existing:
        seed_preferences(db)
        seed_demo_pin(db, existing)
        return existing
    specs = [
        ('You', 'Finding my rhythm, one workout at a time.', 'beginner', ['Build strength', 'Stay consistent'], [0, 2, 4]),
        ('Jordan Ellis', 'Looking for a consistent lifting partner. Always down for a post-workout smoothie.', 'beginner', ['Build strength', 'Stay consistent'], [0, 2, 4]),
        ('Maya Brooks', 'Easy runs, good playlists, and showing up for each other.', 'intermediate', ['Improve endurance', 'Stay consistent'], [0, 2]),
        ('Alex Rivera', 'New to strength training. Let’s figure it out together.', 'beginner', ['Build strength', 'General fitness'], [2, 4]),
        ('Sam Taylor', 'A little progress every week. Here for the accountability.', 'advanced', ['Build strength', 'Stay consistent'], [0, 4]),
    ]
    people = []
    for i, (name, bio, experience, goals, days) in enumerate(specs):
        person = Profile(email='demo@spotme.invalid' if i == 0 else f'demo{i}@spotme.invalid',
                         campus=settings.campus_domain, name=name, bio=bio, experience=experience, goals=goals, is_demo=True)
        db.add(person)
        db.flush()
        people.append(person)
        for day in days:
            db.add(Availability(profile_id=person.id, day=day, start=17 * 60, end=18 * 60 + 30))
    connection = Connection(sender_id=people[1].id, recipient_id=people[0].id,
                            pair_key=':'.join(sorted([people[0].id, people[1].id])), status='accepted')
    db.add(connection)
    db.flush()
    db.add(Workout(connection_id=connection.id, creator_id=people[1].id, starts_at=now() + timedelta(minutes=15),
                   location='Campus recreation center', title='Strength & a fresh start'))
    incoming = Connection(sender_id=people[4].id, recipient_id=people[0].id,
                          pair_key=':'.join(sorted([people[0].id, people[4].id])))
    db.add(incoming)
    seed_preferences(db)
    seed_demo_pin(db, people[0])
    db.commit()
    return people[0]
