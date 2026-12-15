"""Idempotently create the built-in role records.

Run from the backend directory with ``python -m app.seed_roles`` after the
database migrations have been applied.
"""

from sqlalchemy.orm import Session
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.database import SessionLocal
from app.models.role import Role


DEFAULT_ROLES = {
    "guest": "Registered account without verified GNIOT student email",
    "student": "Verified student account",
    "event_manager": "Staff member allowed to manage events and related workflows",
    "admin": "Club administrator with administrative API access",
    "super_admin": "Trusted system administrator with all role-gated access",
}


def seed_roles(db: Session) -> None:
    """Insert missing built-in roles without changing existing role records."""
    role_records = [
        {"name": name, "description": description}
        for name, description in DEFAULT_ROLES.items()
    ]
    dialect = db.get_bind().dialect.name
    if dialect == "mysql":
        statement = mysql_insert(Role).values(role_records)
        db.execute(statement.on_duplicate_key_update(name=statement.inserted.name))
    elif dialect == "sqlite":
        statement = sqlite_insert(Role).values(role_records)
        db.execute(
            statement.on_conflict_do_nothing(index_elements=[Role.name])
        )
    else:
        existing = {name for (name,) in db.query(Role.name).all()}
        for name, description in DEFAULT_ROLES.items():
            if name not in existing:
                db.add(Role(name=name, description=description))
    existing = {name for (name,) in db.query(Role.name).all()}
    if existing.intersection(DEFAULT_ROLES) != set(DEFAULT_ROLES):
        raise RuntimeError("Built-in role initialization did not complete.")
    db.flush()


def main() -> None:
    with SessionLocal() as db:
        seed_roles(db)
        db.commit()
    print("Built-in roles are ready.")


if __name__ == "__main__":
    main()
