import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import AttendanceStatus, LocationEventType, UserRole


class UserPublic(BaseModel):
    id: uuid.UUID
    name: str
    email: EmailStr
    role: UserRole

    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserPublic


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


class LocationInput(BaseModel):
    client_event_id: uuid.UUID
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    timestamp: datetime
    accuracy: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    altitude: float | None = Field(default=None, allow_inf_nan=False)
    speed: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    bearing: float | None = Field(default=None, ge=0, lt=360, allow_inf_nan=False)
    is_mocked: bool = False
    provider: str | None = Field(default=None, max_length=80)
    event_type: LocationEventType = LocationEventType.PERIODIC_PING

    @field_validator("timestamp")
    @classmethod
    def timestamp_must_be_aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("timestamp must include a timezone")
        return value


class CheckInRequest(LocationInput):
    event_type: Literal[LocationEventType.CHECK_IN] = LocationEventType.CHECK_IN


class CheckOutRequest(LocationInput):
    session_id: uuid.UUID
    event_type: Literal[LocationEventType.CHECK_OUT] = LocationEventType.CHECK_OUT


class PingRequest(LocationInput):
    session_id: uuid.UUID


class BatchPingRequest(BaseModel):
    session_id: uuid.UUID
    locations: list[LocationInput] = Field(min_length=1)


class BatchItemResult(BaseModel):
    client_event_id: uuid.UUID
    status: Literal["inserted", "duplicate", "rejected"]
    error: str | None = None


class BatchResponse(BaseModel):
    received: int
    inserted: int
    duplicates: int
    rejected: int
    results: list[BatchItemResult]


class AttendanceResponse(BaseModel):
    session_id: uuid.UUID
    status: AttendanceStatus
    check_in_time: datetime
    check_out_time: datetime | None
    duration_minutes: int | None


class CheckInResponse(BaseModel):
    message: str
    session_id: uuid.UUID
    status: AttendanceStatus
    check_in_time: datetime
    tracking_required: bool = True


class CheckOutResponse(BaseModel):
    message: str
    session_id: uuid.UUID
    status: AttendanceStatus
    check_out_time: datetime
    duration_minutes: int


class AttendancePage(BaseModel):
    items: list[AttendanceResponse]
    page: int
    page_size: int
    total: int


class ActiveEmployee(BaseModel):
    employee_id: uuid.UUID
    name: str
    email: EmailStr
    status: AttendanceStatus
    session_id: uuid.UUID | None
    check_in_time: datetime | None
    latitude: float | None
    longitude: float | None
    accuracy: float | None
    last_updated: datetime | None
    location_freshness: Literal["recent", "stale", "unavailable"]


class ActiveEmployeePage(BaseModel):
    total_employees: int
    checked_in_count: int
    checked_out_count: int
    stale_location_count: int
    items: list[ActiveEmployee]
    page: int
    page_size: int
    total: int


class RoutePoint(BaseModel):
    latitude: float
    longitude: float
    timestamp: datetime
    accuracy: float | None
    event_type: LocationEventType
    suspicious: bool


class EmployeeRoute(BaseModel):
    employee_id: uuid.UUID
    employee_name: str
    session_id: uuid.UUID
    status: AttendanceStatus
    check_in_time: datetime
    check_out_time: datetime | None
    duration_minutes: int | None
    points: list[RoutePoint]
    page: int
    page_size: int
    total_points: int


class EmployeeDayRoutes(BaseModel):
    employee_id: uuid.UUID
    employee_name: str
    date: str
    sessions: list[EmployeeRoute]


class AttendanceSummaryRow(BaseModel):
    employee_id: uuid.UUID
    employee_name: str
    email: EmailStr
    session_id: uuid.UUID
    check_in_time: datetime
    check_out_time: datetime | None
    duration_minutes: int | None
    status: AttendanceStatus
    location_count: int
    late: bool = False


class AttendanceSummaryPage(BaseModel):
    items: list[AttendanceSummaryRow]
    page: int
    page_size: int
    total: int


class EmployeeCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    email: EmailStr
    password: str = Field(min_length=8, max_length=256)
    role: UserRole = UserRole.EMPLOYEE


class EmployeeUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    role: UserRole | None = None
    is_active: bool | None = None


class EmployeePublic(BaseModel):
    id: uuid.UUID
    name: str
    email: EmailStr
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EmployeeListPage(BaseModel):
    items: list[EmployeePublic]
    page: int
    page_size: int
    total: int


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=256)
    refresh_token: str | None = None


class PasswordResetRequest(BaseModel):
    new_password: str = Field(min_length=8, max_length=256)


class MessageResponse(BaseModel):
    message: str


class LeaveCreateRequest(BaseModel):
    start_date: date
    end_date: date
    type: Literal["annual", "sick", "unpaid", "other"] = "annual"
    reason: str = Field(default="", max_length=2000)

    @field_validator("end_date")
    @classmethod
    def end_not_before_start(cls, value: date, info) -> date:
        start = info.data.get("start_date")
        if start and value < start:
            raise ValueError("end_date must not precede start_date")
        return value


class LeavePublic(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    employee_name: str
    employee_email: EmailStr
    start_date: date
    end_date: date
    type: str
    reason: str
    status: str
    review_note: str | None
    created_at: datetime


class LeavePage(BaseModel):
    items: list[LeavePublic]
    page: int
    page_size: int
    total: int


class LeaveReviewRequest(BaseModel):
    status: Literal["approved", "rejected"]
    note: str | None = Field(default=None, max_length=500)


class ChatMessageCreateRequest(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
    recipient_id: uuid.UUID | None = None

    @field_validator("body")
    @classmethod
    def body_not_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty")
        return cleaned


class ChatMessagePublic(BaseModel):
    id: uuid.UUID
    sender_id: uuid.UUID
    sender_name: str
    sender_role: UserRole
    recipient_id: uuid.UUID | None
    body: str
    created_at: datetime


class ChatMessageList(BaseModel):
    items: list[ChatMessagePublic]
    total: int


class ChatContactPublic(BaseModel):
    user_id: uuid.UUID
    name: str
    email: EmailStr
    role: UserRole
    last_message: str | None
    last_message_at: datetime | None
    last_message_sender_id: uuid.UUID | None


class ChatContactList(BaseModel):
    items: list[ChatContactPublic]
