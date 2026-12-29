from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select

from app.dependencies import Database, require_employee
from app.models import LeaveRequest, User
from app.schemas import LeaveCreateRequest, LeavePage, LeavePublic

router = APIRouter(prefix="/leave", tags=["leave"], dependencies=[Depends(require_employee)])


def leave_public(leave: LeaveRequest) -> LeavePublic:
    return LeavePublic(
        id=leave.id,
        employee_id=leave.user_id,
        employee_name=leave.user.name,
        employee_email=leave.user.email,
        start_date=leave.start_date,
        end_date=leave.end_date,
        type=leave.type,
        reason=leave.reason,
        status=leave.status,
        review_note=leave.review_note,
        created_at=leave.created_at,
    )


@router.post("", response_model=LeavePublic, status_code=201)
def create_leave(payload: LeaveCreateRequest, db: Database, user: User = Depends(require_employee)):
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=422, detail="end_date must not precede start_date")
    leave = LeaveRequest(
        user_id=user.id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        type=payload.type,
        reason=payload.reason.strip(),
        status="pending",
    )
    db.add(leave)
    db.commit()
    db.refresh(leave)
    return leave_public(leave)


@router.get("", response_model=LeavePage)
def my_leaves(
    db: Database,
    user: User = Depends(require_employee),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
):
    query = select(LeaveRequest).where(LeaveRequest.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(
        query.order_by(LeaveRequest.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return LeavePage(items=[leave_public(row) for row in rows], page=page, page_size=page_size, total=total)
