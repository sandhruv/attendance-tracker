import math
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AttendanceSession, LocationLog, User
from app.schemas import LocationInput


def utc_datetime(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def duration_minutes(start: datetime, end: datetime | None) -> int | None:
    if end is None:
        return None
    return max(0, int((utc_datetime(end) - utc_datetime(start)).total_seconds() // 60))


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_m = 6_371_000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return earth_radius_m * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def validate_capture(location: LocationInput, *, require_recent: bool = False) -> None:
    now = datetime.now(timezone.utc)
    captured = utc_datetime(location.timestamp)
    if captured > now + timedelta(minutes=5):
        raise HTTPException(status_code=422, detail="Location timestamp is in the future")
    if location.accuracy is not None and location.accuracy > settings.max_location_accuracy_meters:
        raise HTTPException(status_code=422, detail="Location accuracy is too low")
    if location.is_mocked:
        raise HTTPException(status_code=422, detail="Reported mock locations are not accepted")
    if require_recent and (now - captured).total_seconds() > settings.max_location_age_seconds:
        raise HTTPException(status_code=422, detail="Location capture is too old for this operation")


def create_location(
    db: Session,
    *,
    user: User,
    session: AttendanceSession,
    location: LocationInput,
    previous: LocationLog | None = None,
) -> LocationLog:
    validate_capture(location)
    suspicious = False
    note = None
    if previous is not None:
        elapsed = (utc_datetime(location.timestamp) - utc_datetime(previous.timestamp)).total_seconds()
        if elapsed == 0:
            suspicious = True
            note = "Duplicate capture timestamp; requires human review"
        elif elapsed > 0:
            speed = (
                haversine_meters(previous.latitude, previous.longitude, location.latitude, location.longitude) / elapsed
            )
            if speed > 200:
                suspicious = True
                note = "Implausible travel speed; requires human review"
        else:
            suspicious = True
            note = "Out-of-order capture timestamp; requires human review"
    record = LocationLog(
        session_id=session.id,
        user_id=user.id,
        latitude=location.latitude,
        longitude=location.longitude,
        timestamp=utc_datetime(location.timestamp),
        is_mocked=location.is_mocked,
        accuracy=location.accuracy,
        altitude=location.altitude,
        speed=location.speed,
        bearing=location.bearing,
        provider=location.provider,
        event_type=location.event_type,
        client_event_id=location.client_event_id,
        suspicious=suspicious,
        integrity_note=note,
    )
    db.add(record)
    return record


def previous_location(db: Session, session_id) -> LocationLog | None:
    return db.scalar(
        select(LocationLog)
        .where(LocationLog.session_id == session_id)
        .order_by(LocationLog.timestamp.desc(), LocationLog.received_at.desc())
        .limit(1)
    )
