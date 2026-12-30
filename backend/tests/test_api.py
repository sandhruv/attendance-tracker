from datetime import datetime, timedelta, timezone
from uuid import uuid4
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.config import settings
from app.models import User


def event(timestamp=None, **extra):
    return {
        "client_event_id": str(uuid4()),
        "latitude": 12.9716,
        "longitude": 77.5946,
        "accuracy": 8.5,
        "timestamp": (timestamp or datetime.now(timezone.utc)).isoformat(),
        "is_mocked": False,
        "provider": "test",
        **extra,
    }


def test_login_is_generic_and_returns_role(client):
    ok = client.post("/api/v1/auth/login", json={"email": "employee@example.com", "password": "Employee-test-123!"})
    bad = client.post("/api/v1/auth/login", json={"email": "employee@example.com", "password": "wrong"})
    assert ok.status_code == 200
    assert ok.json()["user"]["role"] == "employee"
    assert "password_hash" not in ok.json()["user"]
    assert bad.status_code == 401
    assert bad.json()["detail"] == "Invalid email or password"


def test_employee_role_is_enforced(client, employee_headers):
    response = client.get("/api/v1/hr/active-employees", headers=employee_headers)
    assert response.status_code == 403


def test_checkin_is_idempotent_and_duplicate_active_shift_conflicts(client, employee_headers):
    payload = event(event_type="check_in")
    first = client.post("/api/v1/attendance/check-in", json=payload, headers=employee_headers)
    retry = client.post("/api/v1/attendance/check-in", json=payload, headers=employee_headers)
    other_event = client.post(
        "/api/v1/attendance/check-in", json=event(event_type="check_in"), headers=employee_headers
    )
    assert first.status_code == 201
    assert retry.status_code == 201
    assert first.json()["session_id"] == retry.json()["session_id"]
    assert other_event.status_code == 409


def test_mock_location_and_invalid_coordinates_are_rejected(client, employee_headers):
    mocked = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in", is_mocked=True),
        headers=employee_headers,
    )
    invalid = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in", latitude=95),
        headers=employee_headers,
    )
    assert mocked.status_code == 422
    assert invalid.status_code == 422


def test_checkout_and_retry(client, employee_headers):
    checked_in = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in"),
        headers=employee_headers,
    )
    check_in_body = checked_in.json()
    out_event = event(datetime.now(timezone.utc) + timedelta(seconds=2), event_type="check_out")
    out_event["session_id"] = check_in_body["session_id"]
    first = client.post("/api/v1/attendance/check-out", json=out_event, headers=employee_headers)
    retry = client.post("/api/v1/attendance/check-out", json=out_event, headers=employee_headers)
    assert first.status_code == 200
    assert retry.status_code == 200
    assert first.json()["session_id"] == retry.json()["session_id"]
    assert first.json()["status"] == "checked_out"


def test_batch_sync_deduplicates_and_keeps_good_events(client, employee_headers):
    checked_in = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in"),
        headers=employee_headers,
    )
    session_id = checked_in.json()["session_id"]
    first_event = event(datetime.now(timezone.utc) + timedelta(seconds=1))
    payload = {
        "session_id": session_id,
        "locations": [
            first_event,
            first_event,
            event(datetime.now(timezone.utc) + timedelta(seconds=2), is_mocked=True),
        ],
    }
    response = client.post("/api/v1/attendance/pings/batch", json=payload, headers=employee_headers)
    assert response.status_code == 200
    assert response.json()["inserted"] == 1
    assert response.json()["duplicates"] == 1
    assert response.json()["rejected"] == 1


def test_batch_accepts_delayed_points_after_checkout(client, employee_headers):
    check_in_time = datetime.now(timezone.utc)
    checked_in = client.post(
        "/api/v1/attendance/check-in",
        json=event(check_in_time, event_type="check_in"),
        headers=employee_headers,
    )
    session_id = checked_in.json()["session_id"]
    checkout_time = check_in_time + timedelta(seconds=2)
    checked_out = client.post(
        "/api/v1/attendance/check-out",
        json={**event(checkout_time, event_type="check_out"), "session_id": session_id},
        headers=employee_headers,
    )
    assert checked_out.status_code == 200
    delayed = event(check_in_time + timedelta(seconds=1), event_type="movement")
    response = client.post(
        "/api/v1/attendance/pings/batch",
        json={"session_id": session_id, "locations": [delayed]},
        headers=employee_headers,
    )
    assert response.status_code == 200
    assert response.json()["inserted"] == 1


def test_hr_can_list_employees_and_export_csv(client, hr_headers):
    response = client.get("/api/v1/hr/active-employees", headers=hr_headers)
    export = client.get("/api/v1/hr/attendance-export", headers=hr_headers)
    assert response.status_code == 200
    assert response.json()["total_employees"] == 2
    assert export.status_code == 200
    assert "text/csv" in export.headers["content-type"]
    assert "Employee Name" in export.text


def test_unauthenticated_request_is_rejected(client):
    assert client.get("/api/v1/attendance/current").status_code == 401


def test_refresh_rotates_and_logout_revokes(client):
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "employee@example.com", "password": "Employee-test-123!"},
    )
    old_refresh = login_response.json()["refresh_token"]
    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    new_refresh = rotated.json()["refresh_token"]
    assert rotated.status_code == 200
    assert new_refresh != old_refresh
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh}).status_code == 401
    assert client.post("/api/v1/auth/logout", json={"refresh_token": new_refresh}).status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh}).status_code == 401


def test_employee_cannot_ping_another_employees_session(client, employee_headers):
    checked_in = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in"),
        headers=employee_headers,
    )
    second_login = client.post(
        "/api/v1/auth/login",
        json={"email": "other@example.com", "password": "Employee-test-123!"},
    )
    other_headers = {"Authorization": f"Bearer {second_login.json()['access_token']}"}
    response = client.post(
        "/api/v1/attendance/ping",
        json={**event(), "session_id": checked_in.json()["session_id"]},
        headers=other_headers,
    )
    assert response.status_code == 404


def test_hr_route_returns_only_captured_points_for_selected_day(client, hr_headers):
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "employee@example.com", "password": "Employee-test-123!"},
    )
    employee_id = login_response.json()["user"]["id"]
    employee_headers = {"Authorization": f"Bearer {login_response.json()['access_token']}"}
    client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in"),
        headers=employee_headers,
    )
    business_date = datetime.now(timezone.utc).astimezone(ZoneInfo(settings.business_timezone)).date().isoformat()
    response = client.get(
        f"/api/v1/hr/employee-route/{employee_id}",
        params={"date": business_date},
        headers=hr_headers,
    )
    assert response.status_code == 200
    assert len(response.json()["sessions"]) == 1
    assert len(response.json()["sessions"][0]["points"]) == 1


def test_csv_export_escapes_formula_like_employee_names(client, hr_headers, test_db):
    employee_login = client.post(
        "/api/v1/auth/login",
        json={"email": "employee@example.com", "password": "Employee-test-123!"},
    )
    client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in"),
        headers={"Authorization": f"Bearer {employee_login.json()['access_token']}"},
    )
    employee = test_db.scalar(select(User).where(User.email == "employee@example.com"))
    employee.name = '=HYPERLINK("https://example.invalid")'
    test_db.commit()
    response = client.get("/api/v1/hr/attendance-export", headers=hr_headers)
    assert response.status_code == 200
    assert "'=HYPERLINK" in response.text


def test_hr_can_create_employee_and_they_can_log_in(client, hr_headers):
    created = client.post(
        "/api/v1/hr/employees",
        json={"name": "New Hire", "email": "new.hire@example.com", "password": "New-pass-12345", "role": "employee"},
        headers=hr_headers,
    )
    assert created.status_code == 201
    assert created.json()["role"] == "employee"
    assert "password" not in created.json()
    login = client.post(
        "/api/v1/auth/login", json={"email": "new.hire@example.com", "password": "New-pass-12345"}
    )
    assert login.status_code == 200
    duplicate = client.post(
        "/api/v1/hr/employees",
        json={"name": "Dup", "email": "new.hire@example.com", "password": "New-pass-12345"},
        headers=hr_headers,
    )
    assert duplicate.status_code == 409


def test_employee_cannot_manage_accounts(client, employee_headers):
    assert client.get("/api/v1/hr/employees", headers=employee_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/hr/employees",
            json={"name": "X", "email": "x@example.com", "password": "New-pass-12345"},
            headers=employee_headers,
        ).status_code
        == 403
    )


def test_hr_can_deactivate_employee_and_revoke_sessions(client, hr_headers):
    created = client.post(
        "/api/v1/hr/employees",
        json={"name": "Temp Staff", "email": "temp@example.com", "password": "Temp-pass-12345"},
        headers=hr_headers,
    )
    employee_id = created.json()["id"]
    login = client.post("/api/v1/auth/login", json={"email": "temp@example.com", "password": "Temp-pass-12345"})
    refresh = login.json()["refresh_token"]
    deactivated = client.patch(
        f"/api/v1/hr/employees/{employee_id}", json={"is_active": False}, headers=hr_headers
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False
    assert (
        client.post("/api/v1/auth/login", json={"email": "temp@example.com", "password": "Temp-pass-12345"}).status_code
        == 401
    )
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": refresh}).status_code == 401


def test_hr_cannot_deactivate_own_account(client, hr_headers, test_db):
    hr_user = test_db.scalar(select(User).where(User.email == "hr@example.com"))
    response = client.patch(
        f"/api/v1/hr/employees/{hr_user.id}", json={"is_active": False}, headers=hr_headers
    )
    assert response.status_code == 422


def test_hr_can_reset_password_and_revoke_existing_sessions(client, hr_headers):
    created = client.post(
        "/api/v1/hr/employees",
        json={"name": "Reset Me", "email": "reset@example.com", "password": "Old-pass-12345"},
        headers=hr_headers,
    )
    employee_id = created.json()["id"]
    login = client.post("/api/v1/auth/login", json={"email": "reset@example.com", "password": "Old-pass-12345"})
    refresh = login.json()["refresh_token"]
    reset = client.post(
        f"/api/v1/hr/employees/{employee_id}/reset-password",
        json={"new_password": "Brand-new-12345"},
        headers=hr_headers,
    )
    assert reset.status_code == 200
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": refresh}).status_code == 401
    assert (
        client.post("/api/v1/auth/login", json={"email": "reset@example.com", "password": "Old-pass-12345"}).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "reset@example.com", "password": "Brand-new-12345"}
        ).status_code
        == 200
    )


def test_employee_can_change_own_password(client, employee_headers):
    wrong = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "nope", "new_password": "Changed-pass-12345"},
        headers=employee_headers,
    )
    assert wrong.status_code == 401
    ok = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "Employee-test-123!", "new_password": "Changed-pass-12345"},
        headers=employee_headers,
    )
    assert ok.status_code == 200
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "employee@example.com", "password": "Changed-pass-12345"}
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "employee@example.com", "password": "Employee-test-123!"}
        ).status_code
        == 401
    )


def test_hr_employee_list_supports_search_and_includes_inactive(client, hr_headers):
    client.post(
        "/api/v1/hr/employees",
        json={"name": "Hidden Person", "email": "hidden@example.com", "password": "Hidden-pass-12345"},
        headers=hr_headers,
    )
    search = client.get("/api/v1/hr/employees", params={"search": "Hidden"}, headers=hr_headers)
    assert search.status_code == 200
    assert search.json()["total"] == 1
    assert search.json()["items"][0]["is_active"] is True
    listed = client.get("/api/v1/hr/employees", headers=hr_headers)
    assert listed.status_code == 200
    assert listed.json()["total"] >= 4


def test_employee_can_apply_and_hr_can_review_leave(client, employee_headers, hr_headers):
    created = client.post(
        "/api/v1/leave",
        json={"start_date": "2026-01-05", "end_date": "2026-01-07", "type": "sick", "reason": "Flu"},
        headers=employee_headers,
    )
    assert created.status_code == 201
    assert created.json()["status"] == "pending"
    leave_id = created.json()["id"]

    mine = client.get("/api/v1/leave", headers=employee_headers)
    assert mine.status_code == 200
    assert mine.json()["total"] == 1

    invalid = client.post(
        "/api/v1/leave",
        json={"start_date": "2026-01-10", "end_date": "2026-01-08", "type": "annual"},
        headers=employee_headers,
    )
    assert invalid.status_code == 422

    denied = client.patch(
        f"/api/v1/hr/leave-requests/{leave_id}",
        json={"status": "approved"},
        headers=employee_headers,
    )
    assert denied.status_code == 403

    queue = client.get("/api/v1/hr/leave-requests", params={"status": "pending"}, headers=hr_headers)
    assert queue.status_code == 200
    assert queue.json()["total"] == 1

    approved = client.patch(
        f"/api/v1/hr/leave-requests/{leave_id}",
        json={"status": "approved", "note": "Enjoy"},
        headers=hr_headers,
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    again = client.patch(
        f"/api/v1/hr/leave-requests/{leave_id}",
        json={"status": "rejected"},
        headers=hr_headers,
    )
    assert again.status_code == 409

    after = client.get("/api/v1/leave", headers=employee_headers)
    assert after.json()["items"][0]["status"] == "approved"


def test_geo_fence_rejects_far_checkin_and_allows_near(client, employee_headers, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "office_latitude", 12.9716)
    monkeypatch.setattr(settings, "office_longitude", 77.5946)
    monkeypatch.setattr(settings, "office_radius_meters", 500)
    far = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in", latitude=28.6139, longitude=77.2090),
        headers=employee_headers,
    )
    assert far.status_code == 422
    assert "office area" in far.json()["detail"]
    near = client.post(
        "/api/v1/attendance/check-in",
        json=event(event_type="check_in", latitude=12.9720, longitude=77.5950),
        headers=employee_headers,
    )
    assert near.status_code == 201


def test_late_flag_helper_uses_business_timezone():
    from datetime import datetime, timezone
    from zoneinfo import ZoneInfo

    from app.routers.hr import is_late

    late = datetime(2026, 1, 5, 6, 0, tzinfo=timezone.utc)  # 11:30 IST
    on_time = datetime(2026, 1, 5, 3, 0, tzinfo=timezone.utc)  # 08:30 IST
    assert ZoneInfo("Asia/Kolkata") is not None
    assert is_late(late) is True
    assert is_late(on_time) is False


def test_summary_rows_include_late_field(client, hr_headers):
    response = client.get("/api/v1/hr/attendance-summary", headers=hr_headers)
    assert response.status_code == 200
    for item in response.json()["items"]:
        assert isinstance(item["late"], bool)


def test_chat_requires_authentication(client):
    assert client.get("/api/v1/chat/messages").status_code == 401
    assert client.post("/api/v1/chat/messages", json={"body": "Hello"}).status_code == 401


def test_employee_and_hr_share_team_chat(client, employee_headers, hr_headers):
    empty = client.get("/api/v1/chat/messages", headers=employee_headers)
    assert empty.status_code == 200
    assert empty.json() == {"items": [], "total": 0}

    sent = client.post(
        "/api/v1/chat/messages",
        json={"body": "  Hello team  "},
        headers=employee_headers,
    )
    assert sent.status_code == 201
    created = sent.json()
    assert created["body"] == "Hello team"
    assert created["sender_name"] == "Employee One"
    assert created["sender_role"] == "employee"
    assert created["sender_id"]

    reply = client.post(
        "/api/v1/chat/messages",
        json={"body": "Hi, welcome aboard!"},
        headers=hr_headers,
    )
    assert reply.status_code == 201
    assert reply.json()["sender_name"] == "HR User"
    assert reply.json()["sender_role"] == "hr"

    listing = client.get("/api/v1/chat/messages", headers=employee_headers)
    assert listing.status_code == 200
    payload = listing.json()
    assert payload["total"] == 2
    assert [item["body"] for item in payload["items"]] == ["Hello team", "Hi, welcome aboard!"]
    assert [item["sender_name"] for item in payload["items"]] == ["Employee One", "HR User"]

    latest = client.get("/api/v1/chat/messages", params={"limit": 1}, headers=hr_headers)
    assert latest.status_code == 200
    assert latest.json()["total"] == 2
    assert [item["body"] for item in latest.json()["items"]] == ["Hi, welcome aboard!"]

    blank = client.post("/api/v1/chat/messages", json={"body": "   "}, headers=employee_headers)
    assert blank.status_code == 422
    too_long = client.post("/api/v1/chat/messages", json={"body": "x" * 2001}, headers=employee_headers)
    assert too_long.status_code == 422


def test_direct_messages_are_private_and_listed_in_contacts(client, employee_headers, hr_headers):
    contacts = client.get("/api/v1/chat/contacts", headers=employee_headers)
    assert contacts.status_code == 200
    items = contacts.json()["items"]
    assert {item["name"] for item in items} == {"Employee Two", "HR User"}
    hr_id = next(item["user_id"] for item in items if item["name"] == "HR User")
    assert all(item["last_message"] is None for item in items)

    sent = client.post(
        "/api/v1/chat/messages",
        json={"body": "  Private hello  ", "recipient_id": hr_id},
        headers=employee_headers,
    )
    assert sent.status_code == 201
    dm = sent.json()
    assert dm["recipient_id"] == hr_id
    assert dm["body"] == "Private hello"

    team = client.post("/api/v1/chat/messages", json={"body": "Team update"}, headers=hr_headers)
    assert team.status_code == 201
    assert team.json()["recipient_id"] is None

    employee_team = client.get("/api/v1/chat/messages", headers=employee_headers).json()
    assert [item["body"] for item in employee_team["items"]] == ["Team update"]
    assert employee_team["total"] == 1

    hr_contacts = client.get("/api/v1/chat/contacts", headers=hr_headers).json()["items"]
    by_name = {item["name"]: item for item in hr_contacts}
    assert by_name["Employee One"]["last_message"] == "Private hello"
    assert by_name["Employee One"]["last_message_sender_id"] == dm["sender_id"]
    assert by_name["Employee Two"]["last_message"] is None
    employee_one_id = by_name["Employee One"]["user_id"]

    direct_as_hr = client.get(f"/api/v1/chat/messages/direct/{employee_one_id}", headers=hr_headers)
    assert direct_as_hr.status_code == 200
    assert [item["body"] for item in direct_as_hr.json()["items"]] == ["Private hello"]

    reply = client.post(
        "/api/v1/chat/messages",
        json={"body": "Hi privately", "recipient_id": employee_one_id},
        headers=hr_headers,
    )
    assert reply.status_code == 201
    thread = client.get(f"/api/v1/chat/messages/direct/{hr_id}", headers=employee_headers).json()
    assert [item["body"] for item in thread["items"]] == ["Private hello", "Hi privately"]
    assert thread["total"] == 2

    other_login = client.post(
        "/api/v1/auth/login",
        json={"email": "other@example.com", "password": "Employee-test-123!"},
    )
    assert other_login.status_code == 200
    other_headers = {"Authorization": f"Bearer {other_login.json()['access_token']}"}
    other_thread = client.get(f"/api/v1/chat/messages/direct/{hr_id}", headers=other_headers)
    assert other_thread.status_code == 200
    assert other_thread.json()["total"] == 0
    other_contacts = client.get("/api/v1/chat/contacts", headers=other_headers).json()["items"]
    assert {item["name"] for item in other_contacts} == {"Employee One", "HR User"}
    assert all(item["last_message"] is None for item in other_contacts)

    me = client.get("/api/v1/auth/me", headers=employee_headers).json()
    self_send = client.post(
        "/api/v1/chat/messages",
        json={"body": "Note to self", "recipient_id": me["id"]},
        headers=employee_headers,
    )
    assert self_send.status_code == 422
    missing = client.post(
        "/api/v1/chat/messages",
        json={"body": "Hello?", "recipient_id": "00000000-0000-0000-0000-000000000000"},
        headers=employee_headers,
    )
    assert missing.status_code == 404
    missing_thread = client.get(
        "/api/v1/chat/messages/direct/00000000-0000-0000-0000-000000000000",
        headers=employee_headers,
    )
    assert missing_thread.status_code == 404
