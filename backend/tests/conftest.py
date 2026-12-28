import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import User, UserRole
from app.routers.auth import limiter
from app.security import hash_password

TEST_ENGINE = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=TEST_ENGINE, autoflush=False, expire_on_commit=False)


@pytest.fixture()
def client():
    Base.metadata.create_all(TEST_ENGINE)
    with TestSession.begin() as db:
        db.add_all(
            [
                User(
                    id=uuid.uuid4(),
                    name="Employee One",
                    email="employee@example.com",
                    role=UserRole.EMPLOYEE,
                    password_hash=hash_password("Employee-test-123!"),
                ),
                User(
                    id=uuid.uuid4(),
                    name="Employee Two",
                    email="other@example.com",
                    role=UserRole.EMPLOYEE,
                    password_hash=hash_password("Employee-test-123!"),
                ),
                User(
                    id=uuid.uuid4(),
                    name="HR User",
                    email="hr@example.com",
                    role=UserRole.HR,
                    password_hash=hash_password("HR-test-123!"),
                ),
            ]
        )

    def override_get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    rate_limit_enabled = limiter.enabled
    limiter.enabled = False
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        limiter.enabled = rate_limit_enabled
        app.dependency_overrides.clear()
        Base.metadata.drop_all(TEST_ENGINE)


@pytest.fixture()
def employee_headers(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "employee@example.com", "password": "Employee-test-123!"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def hr_headers(client):
    response = client.post("/api/v1/auth/login", json={"email": "hr@example.com", "password": "HR-test-123!"})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def test_db(client):
    db = TestSession()
    try:
        yield db
    finally:
        db.close()
