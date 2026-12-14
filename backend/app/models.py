from datetime import date, datetime, timezone
from typing import Literal
from uuid import UUID, uuid4
from pydantic import BaseModel, Field, model_validator


class Preferences(BaseModel):
    destination: str = Field(min_length=2, max_length=150)
    start_date: date
    end_date: date
    budget: float = Field(gt=0, le=10_000_000)
    currency: Literal['USD', 'INR', 'EUR', 'GBP', 'JPY'] = 'USD'
    group_size: int = Field(ge=1, le=20)
    style: Literal['Solo', 'Couple', 'Friends', 'Family'] = 'Solo'
    pace: Literal['Relaxed', 'Balanced', 'Packed'] = 'Balanced'
    interests: list[str] = Field(default_factory=list, max_length=12)
    notes: str = Field(default='', max_length=2000)
    vibe: Literal['Balanced', 'Relaxed', 'Adventure', 'Luxury', 'Budget', 'Romantic'] = 'Balanced'
    dietary_needs: str = Field(default='', max_length=500)
    mobility_needs: str = Field(default='', max_length=500)
    must_sees: list[str] = Field(default_factory=list, max_length=6)

    @model_validator(mode='after')
    def valid_dates(self):
        if not 1 <= (self.end_date - self.start_date).days + 1 <= 14:
            raise ValueError('Trips must be between 1 and 14 days.')
        if any(len(i) > 60 for i in self.interests):
            raise ValueError('Interest labels must be at most 60 characters.')
        if any(not item.strip() or len(item) > 200 for item in self.must_sees):
            raise ValueError('Selected ideas must be nonempty and at most 200 characters.')
        return self


class Recommendation(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=60)
    description: str = Field(min_length=1, max_length=1000)
    location: str = Field(min_length=1, max_length=300)
    estimated_cost: float = Field(ge=0, le=10_000_000)


class Recommendations(BaseModel):
    ideas: list[Recommendation] = Field(min_length=1, max_length=6)


class Activity(BaseModel):
    time: str = Field(pattern=r'^([01]\d|2[0-3]):[0-5]\d$')
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=2000)
    category: str = Field(max_length=60)
    cost: float = Field(ge=0, le=10_000_000)
    location: str = Field(min_length=1, max_length=300)
    transport: str = Field(max_length=1000)


class Day(BaseModel):
    day: int = Field(ge=1, le=14)
    title: str = Field(min_length=1, max_length=200)
    area: str = Field(max_length=200)
    activities: list[Activity] = Field(min_length=1, max_length=10)

    @model_validator(mode='after')
    def chronological(self):
        times = [a.time for a in self.activities]
        if times != sorted(times) or len(times) != len(set(times)):
            raise ValueError('Activities must have unique, chronological start times.')
        return self


class Accommodation(BaseModel):
    name: str = Field(max_length=200)
    description: str = Field(max_length=2000)
    nightly_cost: float = Field(ge=0, le=10_000_000)


class Itinerary(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    summary: str = Field(max_length=2000)
    days: list[Day] = Field(min_length=1, max_length=14)
    accommodation: Accommodation
    tips: list[str] = Field(max_length=10)


class Trip(Itinerary):
    id: UUID = Field(default_factory=uuid4)
    preferences: Preferences
    source: Literal['ai'] = 'ai'
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Regeneration(BaseModel):
    trip: Trip
    day: int = Field(ge=1, le=14)
    instructions: str = Field(default='', max_length=1000)

    @model_validator(mode='after')
    def day_exists(self):
        if self.day > len(self.trip.days):
            raise ValueError('Requested day does not exist.')
        return self
