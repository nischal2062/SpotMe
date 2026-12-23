from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit, urlunsplit
import re
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

Goal = Literal['Build strength', 'Stay consistent', 'Improve endurance', 'General fitness']
Activity = Literal['Strength training', 'Running', 'Walking', 'Cycling', 'Swimming', 'Dance', 'Yoga', 'Group fitness', 'Pickup sports']
Classification = Literal['', 'Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate', 'Other']
SocialPlatform = Literal['instagram', 'strava', 'tiktok']
SOCIAL_PROFILES = {
    'instagram': ('instagram.com', r'/[\w.]+/?'),
    'strava': ('strava.com', r'/athletes/[0-9]+/?'),
    'tiktok': ('tiktok.com', r'/@[\w.]+/?'),
}


class EmailRequest(BaseModel):
    email: EmailStr


class VerifyRequest(EmailRequest):
    code: str = Field(pattern=r'^\d{6}$')


class Slot(BaseModel):
    day: int = Field(ge=0, le=6)
    start: int = Field(ge=0, lt=1440)
    end: int = Field(gt=0, le=1440)

    @model_validator(mode='after')
    def ordered(self):
        if self.end <= self.start:
            raise ValueError('End must be after start; split overnight slots across days')
        return self


class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    bio: str = Field(default='', max_length=280)
    experience: Literal['beginner', 'intermediate', 'advanced']
    goals: list[Goal] = Field(min_length=1, max_length=4)
    gym: str = Field(min_length=1, max_length=100)
    discoverable: bool = True
    availability: list[Slot] = Field(max_length=42)
    major: str = Field(default='', max_length=100)
    classification: Classification = ''
    activities: list[Activity] = Field(default_factory=list, max_length=5)
    socials: dict[SocialPlatform, str] = Field(default_factory=dict)

    @field_validator('socials')
    @classmethod
    def validate_socials(cls, links):
        normalized = {}
        for platform, link in links.items():
            domain, path_pattern = SOCIAL_PROFILES[platform]
            try:
                url = urlsplit(link.strip())
            except ValueError:
                raise ValueError('Use a valid HTTPS social profile URL') from None
            if (len(link) > 250 or url.scheme != 'https' or url.netloc.lower() not in (domain, f'www.{domain}')
                    or not re.fullmatch(path_pattern, url.path, re.ASCII)):
                raise ValueError(f'Use a direct HTTPS {domain} profile URL')
            normalized[platform] = urlunsplit(('https', f'www.{domain}', url.path.rstrip('/'), '', ''))
        return normalized

    @model_validator(mode='after')
    def validate_profile(self):
        if not self.name.strip() or not self.gym.strip():
            raise ValueError('Name and gym cannot be blank')
        if len(set(self.goals)) != len(self.goals):
            raise ValueError('Goals must be unique')
        if len(set(self.activities)) != len(self.activities):
            raise ValueError('Activity preferences must be unique')
        slots = sorted(self.availability, key=lambda s: (s.day, s.start))
        for a, b in zip(slots, slots[1:]):
            if a.day == b.day and a.end > b.start:
                raise ValueError('Availability slots cannot overlap')
        return self


class ConnectionRequest(BaseModel):
    profile_id: str


class ConnectionResponse(BaseModel):
    status: Literal['accepted', 'declined']


class MeetupPinUpdate(BaseModel):
    spot: Literal[
        'payne', 'fields', 'union', 'stadium', 'cochran', 'longleaf-trace',
        'century-park-north', 'scott', 'hillcrest', 'mccarty', 'wilber', 'hattiesburg-hall',
    ] | None
    avatar: Literal['woman', 'man', 'neutral'] = 'neutral'


class WorkoutRequest(BaseModel):
    connection_id: str
    starts_at: datetime
    title: str = Field(min_length=1, max_length=100)
    location: str = Field(min_length=1, max_length=100)

    @model_validator(mode='after')
    def timezone_required(self):
        if self.starts_at.tzinfo is None:
            raise ValueError('Include a timezone offset')
        if not self.title.strip() or not self.location.strip():
            raise ValueError('Title and location cannot be blank')
        return self


class DailyCheckInRequest(BaseModel):
    mood: Literal['ready', 'low_energy', 'rest']


class ActivityLogRequest(BaseModel):
    activity: Activity
    minutes: int = Field(ge=1, le=1440)
    distance_km: float | None = Field(default=None, ge=0, le=500, allow_inf_nan=False)
    effort: int = Field(ge=1, le=10)


class SpotRequest(BaseModel):
    mode: Literal['now', 'planned']
    activity: Activity
    spot: Literal['payne', 'fields', 'union', 'stadium', 'cochran', 'longleaf-trace',
                  'century-park-north', 'scott', 'hillcrest', 'mccarty', 'wilber', 'hattiesburg-hall']
    minutes: Literal[30, 45, 60, 90] = 45
    starts_at: datetime | None = None
    request_id: str | None = None

    @model_validator(mode='after')
    def aware_start(self):
        if self.spot == 'longleaf-trace' and self.activity not in ('Walking', 'Running'):
            raise ValueError('Choose Walking or Running for Longleaf Trace')
        if self.mode == 'planned' and (not self.starts_at or self.starts_at.tzinfo is None):
            raise ValueError('A planned activity needs a date and timezone')
        return self
