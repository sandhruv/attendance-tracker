import csv
import io
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select

from app.config import settings
from app.dependencies import Database, require_hr
from app.models import AttendanceSession, AttendanceStatus, LocationLog, User, UserRole
from app.schemas import (
    ActiveEmployee,
    ActiveEmployeePage,
    AttendanceSummaryPage,
    AttendanceSummaryRow,
    EmployeeCreateRequest,
    EmployeeDayRoutes,
    EmployeeListPage,
    EmployeePublic,
    EmployeeRoute,
    EmployeeUpdateRequest,
    LeavePage,
    LeavePublic,
    LeaveReviewRequest,
    MessageResponse,
    PasswordResetRequest,
    RoutePoint,
)
from app.routers.leave import leave_public
from app.models import LeaveRequest
from app.services import duration_minutes, utc_datetime
from app.security import hash_password

router = APIRouter(prefix="/hr", tags=["human resources"], dependencies=[Depends(require_hr)])


def local_date_bounds(day: date) -> tuple[datetime, datetime]:
    zone = ZoneInfo(settings.business_timezone)
    start = datetime.combine(day, time.min, tzinfo=zone).astimezone(timezone.utc)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=zone).astimezone(timezone.utc)
    return start, end


def freshness(timestamp: datetime | None) -> str:
    if timestamp is None:
        return "unavailable"
    age = datetime.now(timezone.utc) - utc_datetime(timestamp)
    return "recent" if age <= timedelta(minutes=settings.location_stale_threshold_minutes) else "stale"


def is_late(check_in: datetime) -> bool:
    zone = ZoneInfo(settings.business_timezone)
    local = utc_datetime(check_in).astimezone(zone)
    hour, minute = (int(part) for part in settings.work_start_time.split(":"))
    start = local.replace(hour=hour, minute=minute, second=0, microsecond=0)
    return local > start + timedelta(minutes=settings.grace_minutes)


@router.get("/active-employees", response_model=ActiveEmployeePage)
def active_employees(
    db: Database,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status_filter: AttendanceStatus | None = Query(default=None, alias="status"),
):
    latest_sessions = select(
        AttendanceSession,
        func.row_number()
        .over(partition_by=AttendanceSession.user_id, order_by=AttendanceSession.check_in_time.desc())
        .label("row_num"),
    ).subquery()
    latest_locations = select(
        LocationLog,
        func.row_number()
        .over(
            partition_by=LocationLog.user_id,
            order_by=(LocationLog.timestamp.desc(), LocationLog.received_at.desc()),
        )
        .label("row_num"),
    ).subquery()
    query = (
        select(
            User,
            latest_sessions.c.id.label("latest_session_id"),
            latest_sessions.c.status.label("latest_status"),
            latest_sessions.c.check_in_time.label("latest_check_in"),
            latest_locations.c.latitude.label("latest_latitude"),
            latest_locations.c.longitude.label("latest_longitude"),
            latest_locations.c.accuracy.label("latest_accuracy"),
            latest_locations.c.timestamp.label("latest_timestamp"),
        )
        .outerjoin(latest_sessions, (latest_sessions.c.user_id == User.id) & (latest_sessions.c.row_num == 1))
        .outerjoin(latest_locations, (latest_locations.c.user_id == User.id) & (latest_locations.c.row_num == 1))
        .where(User.role == UserRole.EMPLOYEE, User.is_active.is_(True))
    )
    if search:
        query = query.where((User.name.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%")))
    if status_filter:
        query = query.where(latest_sessions.c.status == status_filter.value)
    count_query = select(func.count()).select_from(query.subquery())
    total = db.scalar(count_query) or 0
    employee_count = (
        db.scalar(select(func.count(User.id)).where(User.role == UserRole.EMPLOYEE, User.is_active.is_(True))) or 0
    )
    checked_in_count = (
        db.scalar(
            select(func.count(func.distinct(AttendanceSession.user_id))).where(
                AttendanceSession.status == AttendanceStatus.CHECKED_IN
            )
        )
        or 0
    )
    stale_before = datetime.now(timezone.utc) - timedelta(minutes=settings.location_stale_threshold_minutes)
    stale_location_count = (
        db.scalar(
            select(func.count(User.id))
            .join(latest_locations, (latest_locations.c.user_id == User.id) & (latest_locations.c.row_num == 1))
            .where(
                User.role == UserRole.EMPLOYEE,
                User.is_active.is_(True),
                latest_locations.c.timestamp < stale_before,
            )
        )
        or 0
    )
    results = db.execute(query.order_by(User.name).offset((page - 1) * page_size).limit(page_size)).all()
    items = []
    for row in results:
        user, session_id, latest_status, check_in, latitude, longitude, accuracy, updated = row
        items.append(
            ActiveEmployee(
                employee_id=user.id,
                name=user.name,
                email=user.email,
                status=AttendanceStatus(latest_status) if latest_status else AttendanceStatus.CHECKED_OUT,
                session_id=session_id,
                check_in_time=check_in,
                latitude=latitude,
                longitude=longitude,
                accuracy=accuracy,
                last_updated=updated,
                location_freshness=freshness(updated),
            )
        )
    return ActiveEmployeePage(
        total_employees=employee_count,
        checked_in_count=checked_in_count,
        checked_out_count=max(0, employee_count - checked_in_count),
        stale_location_count=stale_location_count,
        items=items,
        page=page,
        page_size=page_size,
        total=total,
    )


@router.get("/employee-route/{employee_id}", response_model=EmployeeDayRoutes)
def employee_route(
    employee_id: str,
    db: Database,
    selected_date: date = Query(alias="date"),
    page: int = Query(1, ge=1),
    page_size: int = Query(1000, ge=1, le=5000),
):
    from uuid import UUID

    try:
        employee_uuid = UUID(employee_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Employee not found") from None
    employee = db.get(User, employee_uuid)
    if employee is None or employee.role != UserRole.EMPLOYEE:
        raise HTTPException(status_code=404, detail="Employee not found")
    start, end = local_date_bounds(selected_date)
    # Include sessions that overlap the selected business-local day, including overnight shifts.
    sessions = db.scalars(
        select(AttendanceSession)
        .where(
            AttendanceSession.user_id == employee.id,
            AttendanceSession.check_in_time < end,
            (AttendanceSession.check_out_time.is_(None)) | (AttendanceSession.check_out_time >= start),
        )
        .order_by(AttendanceSession.check_in_time)
    ).all()
    routes = []
    for session in sessions:
        points_query = select(LocationLog).where(
            LocationLog.session_id == session.id,
            LocationLog.timestamp >= start,
            LocationLog.timestamp < end,
        )
        total_points = db.scalar(select(func.count()).select_from(points_query.subquery())) or 0
        points = db.scalars(
            points_query.order_by(LocationLog.timestamp, LocationLog.received_at)
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        routes.append(
            EmployeeRoute(
                employee_id=employee.id,
                employee_name=employee.name,
                session_id=session.id,
                status=session.status,
                check_in_time=session.check_in_time,
                check_out_time=session.check_out_time,
                duration_minutes=duration_minutes(session.check_in_time, session.check_out_time),
                points=[
                    RoutePoint(
                        latitude=point.latitude,
                        longitude=point.longitude,
                        timestamp=point.timestamp,
                        accuracy=point.accuracy,
                        event_type=point.event_type,
                        suspicious=point.suspicious,
                    )
                    for point in points
                ],
                page=page,
                page_size=page_size,
                total_points=total_points,
            )
        )
    return EmployeeDayRoutes(
        employee_id=employee.id, employee_name=employee.name, date=selected_date.isoformat(), sessions=routes
    )


def summary_query(
    db,
    start_date: date | None,
    end_date: date | None,
    employee_id: str | None,
    selected_status: AttendanceStatus | None,
):
    query = (
        select(
            AttendanceSession,
            User,
            func.count(LocationLog.id).label("location_count"),
        )
        .join(User, User.id == AttendanceSession.user_id)
        .outerjoin(LocationLog, LocationLog.session_id == AttendanceSession.id)
        .where(User.role == UserRole.EMPLOYEE)
        .group_by(AttendanceSession.id, User.id)
    )
    if start_date:
        start, _ = local_date_bounds(start_date)
        query = query.where(AttendanceSession.check_in_time >= start)
    if end_date:
        _, end = local_date_bounds(end_date)
        query = query.where(AttendanceSession.check_in_time < end)
    if employee_id:
        from uuid import UUID

        try:
            query = query.where(User.id == UUID(employee_id))
        except ValueError:
            raise HTTPException(status_code=422, detail="employee_id must be a UUID") from None
    if selected_status:
        query = query.where(AttendanceSession.status == selected_status)
    return query


@router.get("/attendance-summary", response_model=AttendanceSummaryPage)
def attendance_summary(
    db: Database,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    start_date: date | None = None,
    end_date: date | None = None,
    employee_id: str | None = None,
    status_filter: AttendanceStatus | None = Query(default=None, alias="status"),
):
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=422, detail="end_date must not precede start_date")
    query = summary_query(db, start_date, end_date, employee_id, status_filter)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.execute(
        query.order_by(AttendanceSession.check_in_time.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    items = [
        AttendanceSummaryRow(
            employee_id=user.id,
            employee_name=user.name,
            email=user.email,
            session_id=session.id,
            check_in_time=session.check_in_time,
            check_out_time=session.check_out_time,
            duration_minutes=duration_minutes(session.check_in_time, session.check_out_time),
            status=session.status,
            location_count=location_count,
            late=is_late(session.check_in_time),
        )
        for session, user, location_count in rows
    ]
    return AttendanceSummaryPage(items=items, page=page, page_size=page_size, total=total)


def csv_safe(value) -> str:
    text = "" if value is None else str(value)
    if text.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + text
    return text


@router.get("/attendance-export")
def attendance_export(
    db: Database,
    start_date: date | None = None,
    end_date: date | None = None,
    employee_id: str | None = None,
    status_filter: AttendanceStatus | None = Query(default=None, alias="status"),
):
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=422, detail="end_date must not precede start_date")
    query = summary_query(db, start_date, end_date, employee_id, status_filter)
    rows = db.execute(query.order_by(AttendanceSession.check_in_time.desc())).all()
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Employee ID",
            "Employee Name",
            "Email",
            "Date",
            "Check-In",
            "Check-Out",
            "Duration Minutes",
            "Status",
            "Late",
        ]
    )
    for session, user, _location_count in rows:
        writer.writerow(
            [
                csv_safe(user.id),
                csv_safe(user.name),
                csv_safe(user.email),
                csv_safe(utc_datetime(session.check_in_time).astimezone(ZoneInfo(settings.business_timezone)).date()),
                csv_safe(session.check_in_time.isoformat()),
                csv_safe(session.check_out_time.isoformat() if session.check_out_time else ""),
                csv_safe(duration_minutes(session.check_in_time, session.check_out_time)),
                csv_safe(session.status.value),
                csv_safe("Yes" if is_late(session.check_in_time) else "No"),
            ]
        )
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="attendtrack-attendance.csv"'},
    )


def revoke_all_refresh_tokens(db, user_id) -> None:
    from app.models import RefreshToken

    now = datetime.now(timezone.utc)
    tokens = db.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
    ).all()
    for token in tokens:
        token.revoked_at = now
    db.commit()


@router.get("/employees", response_model=EmployeeListPage)
def list_employees(
    db: Database,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    include_inactive: bool = Query(default=True),
):
    query = select(User)
    if not include_inactive:
        query = query.where(User.is_active.is_(True))
    if search:
        query = query.where((User.name.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%")))
    count_query = select(func.count()).select_from(query.subquery())
    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(User.name).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return EmployeeListPage(
        items=[EmployeePublic.model_validate(row) for row in rows],
        page=page,
        page_size=page_size,
        total=total,
    )


@router.post("/employees", response_model=EmployeePublic, status_code=201)
def create_employee(payload: EmployeeCreateRequest, db: Database):
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(
        name=payload.name.strip(),
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return EmployeePublic.model_validate(user)


@router.patch("/employees/{employee_id}", response_model=EmployeePublic)
def update_employee(
    employee_id: str,
    payload: EmployeeUpdateRequest,
    db: Database,
    actor: User = Depends(require_hr),
):
    from uuid import UUID

    try:
        employee_uuid = UUID(employee_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Employee not found") from None
    employee = db.get(User, employee_uuid)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("name") is not None:
        employee.name = changes["name"].strip()
    if changes.get("role") is not None:
        employee.role = changes["role"]
    if changes.get("is_active") is not None:
        if employee.id == actor.id and not changes["is_active"]:
            raise HTTPException(status_code=422, detail="You cannot deactivate your own account")
        employee.is_active = changes["is_active"]
    db.commit()
    db.refresh(employee)
    if not employee.is_active:
        revoke_all_refresh_tokens(db, employee.id)
    return EmployeePublic.model_validate(employee)


@router.post("/employees/{employee_id}/reset-password", response_model=MessageResponse)
def reset_employee_password(employee_id: str, payload: PasswordResetRequest, db: Database):
    from uuid import UUID

    try:
        employee_uuid = UUID(employee_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Employee not found") from None
    employee = db.get(User, employee_uuid)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    employee.password_hash = hash_password(payload.new_password)
    db.commit()
    revoke_all_refresh_tokens(db, employee.id)
    return MessageResponse(message="Password reset and all sessions revoked")


@router.get("/leave-requests", response_model=LeavePage)
def list_leave_requests(
    db: Database,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
):
    query = select(LeaveRequest).join(User, User.id == LeaveRequest.user_id)
    if status_filter in {"pending", "approved", "rejected"}:
        query = query.where(LeaveRequest.status == status_filter)
    if search:
        query = query.where((User.name.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%")))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(
        query.order_by(LeaveRequest.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return LeavePage(items=[leave_public(row) for row in rows], page=page, page_size=page_size, total=total)


@router.patch("/leave-requests/{leave_id}", response_model=LeavePublic)
def review_leave(
    leave_id: str,
    payload: LeaveReviewRequest,
    db: Database,
    actor: User = Depends(require_hr),
):
    from uuid import UUID

    try:
        leave_uuid = UUID(leave_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Leave request not found") from None
    leave = db.get(LeaveRequest, leave_uuid)
    if leave is None:
        raise HTTPException(status_code=404, detail="Leave request not found")
    if leave.status != "pending":
        raise HTTPException(status_code=409, detail="This request was already reviewed")
    leave.status = payload.status
    leave.review_note = payload.note
    leave.reviewed_by = actor.id
    leave.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(leave)
    return leave_public(leave)
