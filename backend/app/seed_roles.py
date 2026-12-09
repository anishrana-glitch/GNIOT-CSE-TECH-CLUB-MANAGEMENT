"""Idempotently create the built-in role records.

Run from the backend directory with ``python -m app.seed_roles`` after the
database migrations have been applied.
"""

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.role import Role


DEFAULT_ROLES = {
    "student": "Verified student account",
    "event_manager": "Staff member allowed to manage events and related workflows",
    "admin": "Club administrator with administrative API access",
    "super_admin": "Trusted system administrator with all role-gated access",
}


def seed_roles(db: Session) -> None:
    """Insert missing built-in roles without changing existing role records."""
    existing = {name for (name,) in db.query(Role.name).all()}
    for name, description in DEFAULT_ROLES.items():
        if name not in existing:
            db.add(Role(name=name, description=description))
    db.flush()


def main() -> None:
    with SessionLocal() as db:
        seed_roles(db)
        db.commit()
    print("Built-in roles are ready.")


if __name__ == "__main__":
    main()
