from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.dependencies import Database, require_employee
from app.models import AttendanceSession, AttendanceStatus, LocationEventType, LocationLog, User
from app.schemas import (
    AttendancePage,
    AttendanceResponse,
    BatchPingRequest,
    BatchResponse,
    CheckInRequest,
    CheckInResponse,
    CheckOutRequest,
    CheckOutResponse,
    PingRequest,
)
from app.services import create_location, duration_minutes, previous_location, utc_datetime, validate_capture

router = APIRouter(prefix="/attendance", tags=["attendance"])


def attendance_response(session: AttendanceSession) -> AttendanceResponse:
    return AttendanceResponse(
        session_id=session.id,
        status=session.status,
        check_in_time=session.check_in_time,
        check_out_time=session.check_out_time,
        duration_minutes=duration_minutes(session.check_in_time, session.check_out_time),
    )


@router.post("/check-in", response_model=CheckInResponse, status_code=status.HTTP_201_CREATED)
def check_in(payload: CheckInRequest, db: Database, user: User = Depends(require_employee)):
    prior = db.scalar(select(LocationLog).where(LocationLog.client_event_id == payload.client_event_id))
    if prior is not None:
        if prior.user_id != user.id or prior.event_type != LocationEventType.CHECK_IN:
            raise HTTPException(status_code=409, detail="Event identifier was already used")
        session = db.get(AttendanceSession, prior.session_id)
        return CheckInResponse(
            message="Check-in successful",
            session_id=session.id,
            status=AttendanceStatus.CHECKED_IN,
            check_in_time=session.check_in_time,
        )
    validate_capture(payload, require_recent=True)
    if settings.office_latitude is not None and settings.office_longitude is not None:
        from math import asin, cos, radians, sin, sqrt

        lat1, lon1 = radians(payload.latitude), radians(payload.longitude)
        lat2, lon2 = radians(settings.office_latitude), radians(settings.office_longitude)
        half = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
        distance = 2 * 6_371_000 * asin(sqrt(half))
        if distance > settings.office_radius_meters:
            raise HTTPException(
                status_code=422,
                detail="Check-in is only allowed inside the designated office area",
            )
    if db.scalar(
        select(AttendanceSession).where(
            AttendanceSession.user_id == user.id,
            AttendanceSession.status == AttendanceStatus.CHECKED_IN,
        )
    ):
        raise HTTPException(status_code=409, detail="An attendance session is already active")
    session = AttendanceSession(
        user_id=user.id,
        check_in_time=utc_datetime(payload.timestamp),
        status=AttendanceStatus.CHECKED_IN,
    )
    db.add(session)
    db.flush()
    create_location(db, user=user, session=session, location=payload)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="An attendance session is already active") from exc
    db.refresh(session)
    return CheckInResponse(
        message="Check-in successful",
        session_id=session.id,
        status=session.status,
        check_in_time=session.check_in_time,
    )


@router.get("/current", response_model=AttendanceResponse | None)
def current(db: Database, user: User = Depends(require_employee)):
    session = db.scalar(
        select(AttendanceSession)
        .where(AttendanceSession.user_id == user.id)
        .order_by(AttendanceSession.check_in_time.desc())
        .limit(1)
    )
    return attendance_response(session) if session else None


@router.post("/ping")
def ping(payload: PingRequest, db: Database, user: User = Depends(require_employee)):
    duplicate = db.scalar(select(LocationLog).where(LocationLog.client_event_id == payload.client_event_id))
    if duplicate is not None:
        if duplicate.user_id != user.id or duplicate.session_id != payload.session_id:
            raise HTTPException(status_code=409, detail="Event identifier was already used")
        return {
            "message": "Location already recorded",
            "client_event_id": str(payload.client_event_id),
            "duplicate": True,
        }
    session = db.get(AttendanceSession, payload.session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Attendance session not found")
    if session.status != AttendanceStatus.CHECKED_IN:
        raise HTTPException(status_code=409, detail="Attendance session is not active")
    if payload.event_type not in (LocationEventType.MOVEMENT, LocationEventType.PERIODIC_PING):
        raise HTTPException(status_code=422, detail="Only movement and periodic ping events are accepted here")
    if utc_datetime(payload.timestamp) < utc_datetime(session.check_in_time):
        raise HTTPException(status_code=422, detail="Location timestamp precedes check-in")
    create_location(db, user=user, session=session, location=payload, previous=previous_location(db, session.id))
    db.commit()
    return {"message": "Location recorded", "client_event_id": str(payload.client_event_id), "duplicate": False}


@router.post("/pings/batch", response_model=BatchResponse)
def batch_ping(payload: BatchPingRequest, db: Database, user: User = Depends(require_employee)):
    if len(payload.locations) > settings.max_location_batch_size:
        raise HTTPException(status_code=422, detail="Batch exceeds the configured maximum")
    session = db.get(AttendanceSession, payload.session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Attendance session not found")
    if session.status not in (AttendanceStatus.CHECKED_IN, AttendanceStatus.CHECKED_OUT):
        raise HTTPException(status_code=409, detail="Attendance session is not active")
    results = []
    inserted = duplicates = rejected = 0
    previous = previous_location(db, session.id)
    for location in sorted(payload.locations, key=lambda event: event.timestamp):
        existing = db.scalar(select(LocationLog).where(LocationLog.client_event_id == location.client_event_id))
        if existing is not None:
            if existing.user_id == user.id and existing.session_id == session.id:
                duplicates += 1
                results.append({"client_event_id": location.client_event_id, "status": "duplicate"})
            else:
                rejected += 1
                results.append(
                    {
                        "client_event_id": location.client_event_id,
                        "status": "rejected",
                        "error": "Event identifier already used",
                    }
                )
            continue
        try:
            with db.begin_nested():
                if location.event_type not in (LocationEventType.MOVEMENT, LocationEventType.PERIODIC_PING):
                    raise ValueError("Only movement and periodic ping events are accepted in a batch")
                capture_time = utc_datetime(location.timestamp)
                if capture_time < utc_datetime(session.check_in_time):
                    raise ValueError("Location timestamp precedes check-in")
                if session.check_out_time is not None and capture_time > utc_datetime(session.check_out_time):
                    raise ValueError("Location timestamp follows check-out")
                create_location(db, user=user, session=session, location=location, previous=previous)
                db.flush()
            previous = previous_location(db, session.id)
            inserted += 1
            results.append({"client_event_id": location.client_event_id, "status": "inserted"})
        except HTTPException as exc:
            rejected += 1
            results.append(
                {"client_event_id": location.client_event_id, "status": "rejected", "error": str(exc.detail)}
            )
        except ValueError as exc:
            rejected += 1
            results.append({"client_event_id": location.client_event_id, "status": "rejected", "error": str(exc)})
        except IntegrityError:
            existing = db.scalar(select(LocationLog).where(LocationLog.client_event_id == location.client_event_id))
            if existing is not None and existing.user_id == user.id and existing.session_id == session.id:
                duplicates += 1
                results.append({"client_event_id": location.client_event_id, "status": "duplicate"})
            else:
                rejected += 1
                results.append(
                    {
                        "client_event_id": location.client_event_id,
                        "status": "rejected",
                        "error": "Event could not be persisted",
                    }
                )
    db.commit()
    return BatchResponse(
        received=len(payload.locations),
        inserted=inserted,
        duplicates=duplicates,
        rejected=rejected,
        results=results,
    )


@router.post("/check-out", response_model=CheckOutResponse)
def check_out(payload: CheckOutRequest, db: Database, user: User = Depends(require_employee)):
    duplicate = db.scalar(select(LocationLog).where(LocationLog.client_event_id == payload.client_event_id))
    if duplicate is not None:
        if (
            duplicate.user_id != user.id
            or duplicate.session_id != payload.session_id
            or duplicate.event_type != LocationEventType.CHECK_OUT
        ):
            raise HTTPException(status_code=409, detail="Event identifier was already used")
        session = db.get(AttendanceSession, duplicate.session_id)
        return CheckOutResponse(
            message="Check-out successful",
            session_id=session.id,
            status=session.status,
            check_out_time=session.check_out_time,
            duration_minutes=duration_minutes(session.check_in_time, session.check_out_time) or 0,
        )
    validate_capture(payload, require_recent=True)
    session = db.get(AttendanceSession, payload.session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Attendance session not found")
    if session.status != AttendanceStatus.CHECKED_IN:
        raise HTTPException(status_code=409, detail="Attendance session is not active")
    checkout_time = utc_datetime(payload.timestamp)
    if checkout_time < utc_datetime(session.check_in_time):
        raise HTTPException(status_code=422, detail="Check-out cannot precede check-in")
    session.check_out_time = checkout_time
    session.status = AttendanceStatus.CHECKED_OUT
    create_location(db, user=user, session=session, location=payload, previous=previous_location(db, session.id))
    db.commit()
    return CheckOutResponse(
        message="Check-out successful",
        session_id=session.id,
        status=session.status,
        check_out_time=session.check_out_time,
        duration_minutes=duration_minutes(session.check_in_time, session.check_out_time) or 0,
    )


@router.get("/history", response_model=AttendancePage)
def history(
    db: Database,
    user: User = Depends(require_employee),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
):
    query = select(AttendanceSession).where(AttendanceSession.user_id == user.id)
    if start_date:
        query = query.where(AttendanceSession.check_in_time >= utc_datetime(start_date))
    if end_date:
        query = query.where(AttendanceSession.check_in_time < utc_datetime(end_date))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    sessions = db.scalars(
        query.order_by(AttendanceSession.check_in_time.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return AttendancePage(
        items=[attendance_response(session) for session in sessions],
        page=page,
        page_size=page_size,
        total=total,
    )
