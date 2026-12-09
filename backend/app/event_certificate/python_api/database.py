import os
from contextlib import contextmanager

import pymysql
from pymysql.cursors import DictCursor


def connect():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "certificates"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "college_certificates"),
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
        connect_timeout=10,
    )


@contextmanager
def transaction():
    connection = connect()
    try:
        connection.begin()
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database():
    connection = connect()
    try:
        connection.autocommit(True)
        with connection.cursor() as cursor:
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS admin_accounts (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  account_type ENUM('core_admin', 'admin2') NOT NULL,
                  full_name VARCHAR(120) NOT NULL,
                  member_role VARCHAR(40) NOT NULL,
                  password_hash VARCHAR(60) NOT NULL,
                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  UNIQUE KEY unique_admin_account_name (account_type, full_name)
                )
            """)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS admin_setup_state (
                  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
                  setup_complete BOOLEAN NOT NULL DEFAULT FALSE
                )
            """)
            cursor.execute("""
                INSERT IGNORE INTO admin_setup_state (id, setup_complete)
                VALUES (1, FALSE)
            """)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS mail_accounts (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  name VARCHAR(80) NOT NULL,
                  host VARCHAR(255) NOT NULL,
                  port SMALLINT UNSIGNED NOT NULL,
                  secure BOOLEAN NOT NULL DEFAULT FALSE,
                  username VARCHAR(254) NOT NULL,
                  encrypted_password TEXT NOT NULL,
                  password_iv VARCHAR(24) NOT NULL,
                  password_auth_tag VARCHAR(24) NOT NULL,
                  from_email VARCHAR(254) NOT NULL,
                  from_name VARCHAR(120) NOT NULL DEFAULT '',
                  verified_at TIMESTAMP NULL,
                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
            mail_columns = _column_names(cursor, "mail_accounts")
            if "verified_at" not in mail_columns:
                cursor.execute("ALTER TABLE mail_accounts ADD COLUMN verified_at TIMESTAMP NULL")

            cursor.execute("""
                CREATE TABLE IF NOT EXISTS events (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  title VARCHAR(120) NOT NULL,
                  description TEXT NULL,
                  event_date DATE NOT NULL,
                  certificate_heading VARCHAR(120) NOT NULL DEFAULT 'Certificate of Participation',
                  certificate_organization VARCHAR(160) NOT NULL DEFAULT '',
                  certificate_style ENUM('classic', 'modern', 'minimal') NOT NULL DEFAULT 'classic',
                  accent_color CHAR(7) NOT NULL DEFAULT '#b28a44',
                  signatory_name VARCHAR(120) NOT NULL DEFAULT '',
                  signatory_title VARCHAR(120) NOT NULL DEFAULT '',
                  template_background VARCHAR(255) NULL,
                  template_positions JSON NULL,
                  certificate_template_id BIGINT UNSIGNED NULL,
                  smtp_account_id BIGINT UNSIGNED NULL,
                  email_subject VARCHAR(200) NULL,
                  email_body TEXT NULL,
                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS certificate_templates (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  display_name VARCHAR(120) NOT NULL,
                  template_key VARCHAR(120) NOT NULL,
                  category VARCHAR(60) NOT NULL,
                  tags VARCHAR(500) NOT NULL DEFAULT '',
                  description TEXT NULL,
                  submitted_by VARCHAR(120) NOT NULL DEFAULT '',
                  original_filename VARCHAR(255) NOT NULL,
                  storage_filename CHAR(40) NOT NULL UNIQUE,
                  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
                  review_note VARCHAR(500) NULL,
                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                  KEY certificate_templates_status_created (status, created_at)
                )
            """)
            event_columns = _column_names(cursor, "events")
            event_template_columns = [
                ("certificate_heading", "VARCHAR(120) NOT NULL DEFAULT 'Certificate of Participation'"),
                ("certificate_organization", "VARCHAR(160) NOT NULL DEFAULT ''"),
                ("certificate_style", "ENUM('classic', 'modern', 'minimal') NOT NULL DEFAULT 'classic'"),
                ("accent_color", "CHAR(7) NOT NULL DEFAULT '#b28a44'"),
                ("signatory_name", "VARCHAR(120) NOT NULL DEFAULT ''"),
                ("signatory_title", "VARCHAR(120) NOT NULL DEFAULT ''"),
                ("template_background", "VARCHAR(255) NULL"),
                ("template_positions", "JSON NULL"),
                ("certificate_template_id", "BIGINT UNSIGNED NULL"),
                ("smtp_account_id", "BIGINT UNSIGNED NULL"),
                ("email_subject", "VARCHAR(200) NULL"),
                ("email_body", "TEXT NULL"),
            ]
            for name, definition in event_template_columns:
                if name not in event_columns:
                    cursor.execute(f"ALTER TABLE events ADD COLUMN {name} {definition}")
            cursor.execute("""
                SELECT CONSTRAINT_NAME
                  FROM information_schema.KEY_COLUMN_USAGE
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events'
                   AND COLUMN_NAME = 'smtp_account_id'
                   AND REFERENCED_TABLE_NAME = 'mail_accounts'
            """)
            if not cursor.fetchone():
                cursor.execute("""
                    ALTER TABLE events ADD CONSTRAINT events_mail_account_fk
                    FOREIGN KEY (smtp_account_id) REFERENCES mail_accounts(id) ON DELETE SET NULL
                """)
            cursor.execute("""
                SELECT CONSTRAINT_NAME
                  FROM information_schema.KEY_COLUMN_USAGE
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events'
                   AND COLUMN_NAME = 'certificate_template_id'
                   AND REFERENCED_TABLE_NAME = 'certificate_templates'
            """)
            if not cursor.fetchone():
                cursor.execute("""
                    ALTER TABLE events ADD CONSTRAINT events_certificate_template_fk
                    FOREIGN KEY (certificate_template_id) REFERENCES certificate_templates(id) ON DELETE SET NULL
                """)

            cursor.execute("""
                CREATE TABLE IF NOT EXISTS attendees (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  event_id BIGINT UNSIGNED NOT NULL,
                  full_name VARCHAR(160) NOT NULL,
                  email VARCHAR(254) NOT NULL,
                  roll_number VARCHAR(80) NULL,
                  team_name VARCHAR(120) NULL,
                  attended_at TIMESTAMP NULL,
                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  UNIQUE KEY unique_event_attendee_email (event_id, email),
                  CONSTRAINT attendees_event_fk FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
                )
            """)
            attendee_columns = _column_names(cursor, "attendees")
            if "team_name" not in attendee_columns:
                cursor.execute("ALTER TABLE attendees ADD COLUMN team_name VARCHAR(120) NULL")
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS certificates (
                  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  attendee_id BIGINT UNSIGNED NOT NULL UNIQUE,
                  public_id CHAR(36) NOT NULL UNIQUE,
                  status ENUM('active', 'revoked') NOT NULL DEFAULT 'active',
                  email_status ENUM('not_sent', 'pending', 'sending', 'sent', 'failed')
                    NOT NULL DEFAULT 'not_sent',
                  email_error TEXT NULL,
                  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  CONSTRAINT certificates_attendee_fk FOREIGN KEY (attendee_id)
                    REFERENCES attendees(id) ON DELETE CASCADE
                )
            """)
            certificate_columns = _column_names(cursor, "certificates")
            cursor.execute("""
                ALTER TABLE certificates MODIFY COLUMN email_status
                ENUM('not_sent', 'pending', 'sending', 'sent', 'failed') NOT NULL DEFAULT 'not_sent'
            """)
            if "email_error" not in certificate_columns:
                cursor.execute("ALTER TABLE certificates ADD COLUMN email_error TEXT NULL")
    finally:
        connection.close()


def _column_names(cursor, table_name):
    cursor.execute(f"SHOW COLUMNS FROM `{table_name}`")
    return {row["Field"] for row in cursor.fetchall()}
