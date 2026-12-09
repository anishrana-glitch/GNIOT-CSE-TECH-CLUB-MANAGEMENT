import csv
import io
import re
from pathlib import Path
from zipfile import BadZipFile

from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException


ALIASES = {
    "name": "full_name",
    "name_of_student": "full_name",
    "student": "full_name",
    "student_name": "full_name",
    "applicant_name": "full_name",
    "participant_name": "full_name",
    "participant": "full_name",
    "attendee_name": "full_name",
    "email_id": "email",
    "emailid": "email",
    "email_address": "email",
    "mail": "email",
    "student_email": "email",
    "applicant_email": "email",
    "roll_number_": "roll_number",
    "roll_number_no": "roll_number",
    "roll_no": "roll_number",
    "roll": "roll_number",
    "student_id": "roll_number",
    "registration_number": "roll_number",
    "team": "team_name",
    "teamname": "team_name",
    "group": "team_name",
    "group_name": "team_name",
    "attendance": "attended",
}
SUPPORTED_COLUMNS = {"full_name", "email", "roll_number", "team_name", "attended"}
ATTENDED_VALUES = {"true", "yes", "1", "attended"}
NOT_ATTENDED_VALUES = {"false", "no", "0", "registered", ""}
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def normalize_header(header):
    header = (header or "").strip().lstrip("\ufeff").lower()
    header = re.sub(r"\([^)]*\)", "", header)
    normalized = re.sub(r"[^\w]+", "_", header, flags=re.UNICODE).strip("_")
    return ALIASES.get(normalized, normalized)


def analyze_attendee_file(file_bytes, filename, existing_emails=None, required_fields=None):
    if not file_bytes:
        raise ValueError("Choose a non-empty participant file.")
    if len(file_bytes) > 2 * 1024 * 1024:
        raise ValueError("Participant files must be 2 MB or smaller.")
    extension = Path(filename or "").suffix.lower()
    if extension == ".csv":
        try:
            csv_text = file_bytes.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise ValueError("CSV parsing failed: the file must use UTF-8 encoding.") from error
    elif extension == ".xlsx":
        csv_text = _xlsx_to_csv_text(file_bytes)
    else:
        raise ValueError("Choose a CSV or Excel (.xlsx) participant file.")
    return analyze_attendee_csv(csv_text, existing_emails, required_fields)


def _xlsx_to_csv_text(file_bytes):
    try:
        workbook = load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
    except (InvalidFileException, BadZipFile, OSError, ValueError) as error:
        raise ValueError("Excel parsing failed: upload a valid .xlsx workbook.") from error
    try:
        if not workbook.worksheets:
            raise ValueError("The Excel workbook must contain a worksheet.")
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        for row in workbook.worksheets[0].iter_rows(values_only=True):
            writer.writerow([_spreadsheet_value(value) for value in row])
        return output.getvalue()
    finally:
        workbook.close()


def _spreadsheet_value(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def analyze_attendee_csv(csv_text, existing_emails=None, required_fields=None):
    if not isinstance(csv_text, str) or not csv_text.strip():
        raise ValueError("Choose a non-empty CSV file.")
    try:
        reader = csv.reader(io.StringIO(csv_text, newline=""), strict=True)
        headers = next(reader, None)
        if not headers:
            raise ValueError("The CSV must include a header row and at least one participant.")
        normalized_headers = [normalize_header(header) for header in headers]
        if len(set(normalized_headers)) != len(normalized_headers):
            raise ValueError("CSV contains multiple columns for the same field.")
        rows = [row for row in reader if row]
    except ValueError:
        raise
    except csv.Error as error:
        raise ValueError(f"CSV parsing failed: {error}") from error
    if len(rows) == 0:
        raise ValueError("The CSV must include a header row and at least one participant.")
    if len(rows) > 1000:
        raise ValueError("Import up to 1,000 participants at a time.")
    if any(sum(len(value) for value in row) > 2048 for row in rows):
        raise ValueError("CSV parsing failed: maximum record size is 2,048 characters.")
    if "full_name" not in normalized_headers or "email" not in normalized_headers:
        raise ValueError("CSV needs full_name and email columns. roll_number, team_name, and attended are optional.")
    unsupported = next((name for name in normalized_headers if name not in SUPPORTED_COLUMNS), None)
    if unsupported:
        raise ValueError(
            f'Unknown CSV column "{unsupported}". Supported columns: full_name, email, roll_number, team_name, attended.'
        )

    existing_emails = {email.lower() for email in (existing_emails or set())}
    required_fields = required_fields or {}
    valid, rejected, duplicates, seen_emails = [], [], [], set()
    for index, row in enumerate(rows):
        row_number = index + 2
        if len(row) > len(normalized_headers) or len(row) < len(normalized_headers):
            values = _row_values(normalized_headers, row)
            rejected.append({**values, "rowNumber": row_number, "reason": "CSV row does not match the header columns."})
            continue
        values = _row_values(normalized_headers, row)
        full_name = values["full_name"]
        email = values["email"]
        roll_number = values["roll_number"]
        team_name = values["team_name"]
        attended_value = values["attended"].lower()
        issues = []
        if len(full_name) < 2:
            issues.append("String must contain at least 2 character(s)")
        if len(full_name) > 160:
            issues.append("String must contain at most 160 character(s)")
        if not EMAIL_PATTERN.fullmatch(email):
            issues.append("Invalid email")
        if len(email) > 254:
            issues.append("String must contain at most 254 character(s)")
        if len(roll_number) > 80:
            issues.append("String must contain at most 80 character(s)")
        if required_fields.get("rollNumber") and not roll_number:
            issues.append("Roll number is required")
        if len(team_name) > 120:
            issues.append("Team name must contain at most 120 characters")
        if required_fields.get("teamName") and not team_name:
            issues.append("Team name is required")
        if issues:
            rejected.append({**values, "rowNumber": row_number, "reason": "; ".join(issues)})
            continue
        email = email.lower()
        if attended_value not in NOT_ATTENDED_VALUES and attended_value not in ATTENDED_VALUES:
            rejected.append({
                **values,
                "rowNumber": row_number,
                "email": email,
                "reason": "attended must be blank, true, false, yes, or no.",
            })
            continue
        if email in seen_emails or email in existing_emails:
            duplicates.append({
                **values,
                "rowNumber": row_number,
                "email": email,
                "reason": "Duplicate email in this CSV." if email in seen_emails else "Already registered for this event.",
            })
            continue
        seen_emails.add(email)
        valid.append({
            "fullName": full_name,
            "email": email,
            "rollNumber": roll_number,
            "teamName": team_name,
            "attended": attended_value in ATTENDED_VALUES,
            "rowNumber": row_number,
        })
    return {"totalRows": len(rows), "valid": valid, "rejected": rejected, "duplicates": duplicates}


def _row_values(headers, row):
    mapped = {header: (row[index] if index < len(row) else "").strip() for index, header in enumerate(headers)}
    return {
        "full_name": mapped.get("full_name", ""),
        "email": mapped.get("email", ""),
        "roll_number": mapped.get("roll_number", ""),
        "team_name": mapped.get("team_name", ""),
        "attended": mapped.get("attended", ""),
    }
