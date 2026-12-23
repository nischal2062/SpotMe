from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import Column, JSON, UniqueConstraint
from sqlmodel import SQLModel, Field


def uid():
    return str(uuid4())


def now():
    return datetime.now(timezone.utc)


class Profile(SQLModel, table=True):
    id: str = Field(default_factory=uid, primary_key=True)
    email: str = Field(unique=True, index=True)
    campus: str = Field(index=True)
    name: str = ''
    bio: str = ''
    experience: str = 'beginner'
    goals: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    gym: str = 'Campus recreation center'
    discoverable: bool = True
    is_demo: bool = False


class Availability(SQLModel, table=True):
    id: str = Field(default_factory=uid, primary_key=True)
    profile_id: str = Field(foreign_key='profile.id', index=True)
    day: int
    start: int
    end: int


class ProfilePreferences(SQLModel, table=True):
    profile_id: str = Field(foreign_key='profile.id', primary_key=True)
    major: str = ''
    classification: str = ''
    activities: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    socials: dict[str, str] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))


class Challenge(SQLModel, table=True):
    email: str = Field(primary_key=True)
    digest: str
    salt: str
    expires_at: datetime
    sent_at: datetime = Field(default_factory=now)
    attempts: int = 0


class AuthSession(SQLModel, table=True):
    digest: str = Field(primary_key=True)
    profile_id: str = Field(foreign_key='profile.id', index=True)
    expires_at: datetime


class Connection(SQLModel, table=True):
    __table_args__ = (UniqueConstraint('pair_key'),)
    id: str = Field(default_factory=uid, primary_key=True)
    sender_id: str = Field(foreign_key='profile.id', index=True)
    recipient_id: str = Field(foreign_key='profile.id', index=True)
    pair_key: str
    status: str = 'pending'


class MeetupPin(SQLModel, table=True):
    connection_id: str = Field(foreign_key='connection.id', primary_key=True)
    profile_id: str = Field(foreign_key='profile.id', primary_key=True)
    spot: str
    avatar: str = 'neutral'


class Workout(SQLModel, table=True):
    id: str = Field(default_factory=uid, primary_key=True)
    connection_id: str = Field(foreign_key='connection.id', index=True)
    creator_id: str = Field(foreign_key='profile.id')
    starts_at: datetime
    location: str
    title: str


class CheckIn(SQLModel, table=True):
    __table_args__ = (UniqueConstraint('workout_id', 'profile_id'),)
    id: str = Field(default_factory=uid, primary_key=True)
    workout_id: str = Field(foreign_key='workout.id', index=True)
    profile_id: str = Field(foreign_key='profile.id')
    created_at: datetime = Field(default_factory=now)


class DailyCheckIn(SQLModel, table=True):
    __table_args__ = (UniqueConstraint('profile_id', 'day'),)
    id: str = Field(default_factory=uid, primary_key=True)
    profile_id: str = Field(foreign_key='profile.id', index=True)
    day: str
    mood: str


class ActivityLog(SQLModel, table=True):
    workout_id: str = Field(foreign_key='workout.id', primary_key=True)
    profile_id: str = Field(foreign_key='profile.id', primary_key=True)
    activity: str
    minutes: int
    distance_km: float | None = None
    effort: int


class SpotIntent(SQLModel, table=True):
    # One active search per student prevents joining two matches at once.
    profile_id: str = Field(foreign_key='profile.id', primary_key=True)
    id: str = Field(default_factory=uid, unique=True, index=True)
    mode: str
    activity: str
    spot: str
    minutes: int
    starts_at: datetime
    expires_at: datetime
    created_at: datetime = Field(default_factory=now)
    status: str = 'waiting'
    workout_id: str | None = Field(default=None, foreign_key='workout.id')


class WorkoutDetails(SQLModel, table=True):
    workout_id: str = Field(foreign_key='workout.id', primary_key=True)
    minutes: int
