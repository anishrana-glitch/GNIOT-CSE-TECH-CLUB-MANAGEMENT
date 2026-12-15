import os
from datetime import datetime

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "test-secret-key-that-is-at-least-thirty-two-characters")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Event, EventRegistration, Role, User, UserRole
from app.auth import create_access_token


@pytest.fixture
def db_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    test_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = test_session()

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture
def actors(db_session):
    guest_role = Role(name="guest", description="Guest")
    student_role = Role(name="student", description="Student")
    admin_role = Role(name="admin", description="Administrator")
    super_admin_role = Role(name="super_admin", description="Super administrator")
    event_manager_role = Role(name="event_manager", description="Event manager")
    db_session.add_all([guest_role, student_role, admin_role, super_admin_role, event_manager_role])
    db_session.flush()

    student_one = User(
        email="student.one@example.test",
        password_hash="not-used",
        account_status="active",
    )
    student_two = User(
        email="student.two@example.test",
        password_hash="not-used",
        account_status="active",
    )
    inactive_student = User(
        email="inactive.student@example.test",
        password_hash="not-used",
        account_status="suspended",
    )
    admin = User(
        email="admin@gniot.net.in",
        password_hash="not-used",
        account_status="active",
    )
    db_session.add_all([student_one, student_two, inactive_student, admin])
    db_session.flush()
    db_session.add_all(
        [
            UserRole(user_id=student_one.id, role_id=student_role.id),
            UserRole(user_id=student_two.id, role_id=student_role.id),
            UserRole(user_id=inactive_student.id, role_id=student_role.id),
            UserRole(
                user_id=student_two.id,
                role_id=event_manager_role.id,
                expiry=datetime(2020, 1, 1),
            ),
            UserRole(user_id=admin.id, role_id=admin_role.id),
            UserRole(user_id=admin.id, role_id=super_admin_role.id),
        ]
    )

    event = Event(
        slug="test-event",
        title="Test event",
        venue="Test venue",
        starts_at=datetime(2026, 12, 10, 10),
        ends_at=datetime(2026, 12, 10, 12),
        status="published",
    )
    db_session.add(event)
    db_session.flush()
    db_session.add_all(
        [
            EventRegistration(
                event_id=event.id,
                student_user_id=student_one.id,
                status="registered",
            ),
            EventRegistration(
                event_id=event.id,
                student_user_id=student_two.id,
                status="cancelled",
            ),
        ]
    )
    db_session.commit()
    return {
        "student_one": student_one,
        "student_two": student_two,
        "admin": admin,
        "event": event,
        "event_manager_role": event_manager_role,
        "guest_role": guest_role,
    }


@pytest.fixture
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def auth_headers():
    def make_headers(user):
        token = create_access_token(
            data={"sub": str(user.id), "auth_version": user.auth_version}
        )
        return {"Authorization": f"Bearer {token}"}

    return make_headers
