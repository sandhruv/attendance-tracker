import getpass
import os

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User, UserRole
from app.security import hash_password


def password_for(name: str) -> str:
    value = os.getenv(name)
    if value:
        return value
    return getpass.getpass(f"{name} (not echoed): ")


def main() -> None:
    accounts = (
        ("Demo Employee", "employee@example.com", UserRole.EMPLOYEE, password_for("SEED_EMPLOYEE_PASSWORD")),
        ("Demo HR", "hr@example.com", UserRole.HR, password_for("SEED_HR_PASSWORD")),
    )
    with SessionLocal.begin() as db:
        for name, email, role, password in accounts:
            if not password:
                raise ValueError(f"A non-empty password is required for {email}")
            user = db.scalar(select(User).where(User.email == email))
            if user is None:
                db.add(User(name=name, email=email, role=role, password_hash=hash_password(password)))
            else:
                user.name = name
                user.role = role
                user.password_hash = hash_password(password)
                user.is_active = True
    print("Demo users are ready. Passwords were not printed.")


if __name__ == "__main__":
    main()
