"""Interactively create or promote the first super-admin account.

Run from the backend directory with ``python -m app.bootstrap_super_admin``.
The password is prompted without echo and only its password hash is stored.
"""

from getpass import getpass
from datetime import datetime

from sqlalchemy.exc import IntegrityError

from app.auth import get_password_hash
from app.database import SessionLocal
from app.models.role import Role
from app.models.user import User
from app.models.user_role import UserRole
from app.seed_roles import seed_roles


def main() -> None:
    email = input("Super-admin email: ").strip().lower()
    if not email or "@" not in email or any(char.isspace() for char in email):
        raise SystemExit("Enter a valid email address.")

    with SessionLocal() as db:
        seed_roles(db)
        role = db.query(Role).filter(Role.name == "super_admin").one()
        user = db.query(User).filter(User.email == email).one_or_none()
        created_new_account = user is None

        if user is None:
            password = getpass("Initial password (16+ characters): ")
            confirmation = getpass("Confirm initial password: ")
            if password != confirmation:
                raise SystemExit("Passwords did not match.")
            if len(password) < 16 or len(password.encode("utf-8")) > 72:
                raise SystemExit("Password must be at least 16 characters and at most 72 UTF-8 bytes.")

            user = User(
                email=email,
                password_hash=get_password_hash(password),
                account_status="active",
            )
            db.add(user)
            db.flush()
        else:
            if user.account_status != "active":
                raise SystemExit("Existing account is not active; resolve its account status first.")
        assigned = (
            db.query(UserRole)
            .filter(UserRole.user_id == user.id, UserRole.role_id == role.id)
            .first()
        )
        if assigned is None or (
            assigned.expiry is not None and assigned.expiry <= datetime.utcnow()
        ):
            if not created_new_account and input(
                "This account will receive super-admin access. Type YES to continue: "
            ) != "YES":
                raise SystemExit("Promotion cancelled.")
            if assigned is not None:
                assigned.expiry = None
                assigned.grantor_user_id = None
            else:
                db.add(UserRole(user_id=user.id, role_id=role.id))

        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise SystemExit("Could not create/promote this account; check for duplicate email or role assignment.")

    print("Super-admin account is ready. Sign in and change the initial password if one was set.")


if __name__ == "__main__":
    main()
