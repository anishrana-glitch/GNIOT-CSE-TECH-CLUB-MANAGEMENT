import io
import json
import os
import re
from datetime import date, datetime
from pathlib import Path
from uuid import uuid4

import qrcode
import pymupdf
from PIL import Image, ImageOps
from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen import canvas

from .database import connect


PAGE_WIDTH, PAGE_HEIGHT = landscape(A4)
DEFAULT_TEMPLATE_POSITIONS = {
    "name": {"x": 50, "y": 54},
    "event": {"x": 50, "y": 71},
    "date": {"x": 50, "y": 80},
    "qr": {"x": 89, "y": 84},
    "certificateId": {"x": 50, "y": 94},
    "team": {"x": 56, "y": 48},
}
DEFAULT_TEMPLATE_VISIBILITY = {
    "name": True,
    "team": True,
    "event": True,
    "date": True,
    "qr": True,
    "certificateId": True,
}
DEFAULT_TEMPLATE_FIELD_SIZES = {"certificateId": 10}
DEFAULT_SUBMITTED_PDF_POSITIONS = {
    **DEFAULT_TEMPLATE_POSITIONS,
    "name": {"x": 50, "y": 38.5},
    "team": {"x": 56, "y": 48.5},
    "qr": {"x": 90, "y": 84.5},
    "certificateId": {"x": 56, "y": 95},
}
MAX_BACKGROUND_BYTES = 8 * 1024 * 1024
MAX_BACKGROUND_DIMENSION = 6000
MAX_PDF_TEMPLATE_BYTES = 8 * 1024 * 1024
BACKGROUND_FILENAME = re.compile(r"^[1-9]\d*-[\da-f-]{36}\.(?:png|jpg)$")
SUBMITTED_TEMPLATE_FILENAME = re.compile(r"^[\da-f]{32}\.(?:pdf|png|jpg)$")


def format_event_date(value):
    if isinstance(value, datetime):
        value = value.date()
    if isinstance(value, str):
        value = date.fromisoformat(value[:10])
    return f"{value.day} {value.strftime('%B %Y')}"


def parse_template_positions(positions):
    if isinstance(positions, str):
        try:
            positions = json.loads(positions)
        except (json.JSONDecodeError, TypeError):
            positions = None
    result = {}
    for field, defaults in DEFAULT_TEMPLATE_POSITIONS.items():
        position = positions.get(field, {}) if isinstance(positions, dict) else {}
        values = {}
        for axis in ("x", "y"):
            value = position.get(axis)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                values[axis] = min(100, max(0, value))
            else:
                values[axis] = defaults[axis]
        result[field] = values
    return result


def parse_template_visibility(positions):
    if isinstance(positions, str):
        try:
            positions = json.loads(positions)
        except (json.JSONDecodeError, TypeError):
            positions = None
    visibility = positions.get("visibility", {}) if isinstance(positions, dict) else {}
    return {
        field: visibility.get(field, enabled) if isinstance(visibility.get(field, enabled), bool) else enabled
        for field, enabled in DEFAULT_TEMPLATE_VISIBILITY.items()
    }


def parse_template_field_sizes(positions):
    if isinstance(positions, str):
        try:
            positions = json.loads(positions)
        except (json.JSONDecodeError, TypeError):
            positions = None
    sizes = positions.get("fieldSizes", {}) if isinstance(positions, dict) else {}
    if not isinstance(sizes, dict):
        sizes = {}
    parsed_sizes = {}
    for field, default in DEFAULT_TEMPLATE_FIELD_SIZES.items():
        value = sizes.get(field, default)
        parsed_sizes[field] = (
            value
            if isinstance(value, (int, float)) and not isinstance(value, bool) and 6 <= value <= 16
            else default
        )
    return parsed_sizes


def inspect_certificate_background(file_bytes):
    if not file_bytes:
        raise ValueError("Choose a PNG or JPEG certificate template.")
    if len(file_bytes) > MAX_BACKGROUND_BYTES:
        raise ValueError("Certificate backgrounds must be 8 MB or smaller.")
    try:
        with Image.open(io.BytesIO(file_bytes)) as image:
            image_format = image.format
            width, height = image.size
            image.verify()
    except Exception as error:
        raise ValueError("The uploaded file is not a valid PNG or JPEG image.") from error
    if image_format not in {"PNG", "JPEG"}:
        raise ValueError("Certificate backgrounds must be PNG or JPEG images.")
    if not width or not height or width > MAX_BACKGROUND_DIMENSION or height > MAX_BACKGROUND_DIMENSION:
        raise ValueError("Template images must be no larger than 6,000 by 6,000 pixels.")
    aspect_ratio = width / height
    if aspect_ratio < 1.2 or aspect_ratio > 2:
        raise ValueError("Upload a landscape certificate design with an aspect ratio between 1.2:1 and 2:1.")
    return {
        "extension": "jpg" if image_format == "JPEG" else "png",
        "width": width,
        "height": height,
    }


def create_background_filename(event_id, extension):
    return f"{event_id}-{uuid4()}.{extension}"


def resolve_background_path(directory, event_id, filename):
    if not isinstance(filename, str) or not BACKGROUND_FILENAME.fullmatch(filename):
        raise ValueError("Event certificate background has an invalid filename.")
    if not filename.startswith(f"{event_id}-"):
        raise ValueError("Event certificate background does not match the requested event.")
    return Path(directory) / filename


def inspect_certificate_pdf_template(file_bytes):
    if not file_bytes:
        raise ValueError("Choose a PDF certificate template.")
    if len(file_bytes) > MAX_PDF_TEMPLATE_BYTES:
        raise ValueError("PDF certificate templates must be 8 MB or smaller.")
    if not file_bytes.startswith(b"%PDF-"):
        raise ValueError("The uploaded file is not a valid PDF.")
    try:
        reader = PdfReader(io.BytesIO(file_bytes), strict=False)
        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported. Upload an unlocked PDF.")
        if len(reader.pages) != 1:
            raise ValueError("Certificate templates must contain exactly one page.")
        page = reader.pages[0]
        width = float(page.mediabox.width)
        height = float(page.mediabox.height)
        rotation = page.get("/Rotate", 0)
    except ValueError:
        raise
    except Exception as error:
        raise ValueError("The uploaded file is not a valid PDF.") from error
    if not 200 <= width <= 2000 or not 200 <= height <= 2000:
        raise ValueError("PDF page dimensions must be between 200 and 2,000 points.")
    if rotation not in (0, None):
        raise ValueError("Rotate the PDF page in your editor and upload it again.")
    return {"width": width, "height": height}


def inspect_submitted_certificate_template(file_bytes, original_filename):
    extension = Path(original_filename).suffix.lower()
    if extension == ".pdf":
        inspect_certificate_pdf_template(file_bytes)
        return {"extension": "pdf", "kind": "pdf"}
    if extension not in {".png", ".jpg", ".jpeg"}:
        raise ValueError("Choose a PDF, PNG, or JPEG certificate template.")
    details = inspect_certificate_background(file_bytes)
    if (extension == ".png" and details["extension"] != "png") or (
        extension in {".jpg", ".jpeg"} and details["extension"] != "jpg"
    ):
        raise ValueError("The file contents do not match the selected image format.")
    return {"extension": details["extension"], "kind": "image"}


def create_pdf_template_filename(extension="pdf"):
    if extension not in {"pdf", "png", "jpg"}:
        raise ValueError("Choose a supported certificate template format.")
    return f"{uuid4().hex}.{extension}"


def resolve_pdf_template_path(directory, filename):
    if not isinstance(filename, str) or not SUBMITTED_TEMPLATE_FILENAME.fullmatch(filename):
        raise ValueError("Certificate template has an invalid filename.")
    return Path(directory) / filename


def create_submitted_template_preview(file_bytes, filename):
    extension = Path(filename).suffix.lower()
    output = io.BytesIO()
    if extension == ".pdf":
        document = pymupdf.open(stream=file_bytes, filetype="pdf")
        try:
            page = document.load_page(0)
            artwork_bounds = _pdf_artwork_bounds(page)
            pixmap = page.get_pixmap(
                matrix=pymupdf.Matrix(1.6, 1.6),
                clip=artwork_bounds,
                alpha=False,
            )
            return pixmap.tobytes("png")
        finally:
            document.close()
    with Image.open(io.BytesIO(file_bytes)) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        image.thumbnail((1600, 1200), Image.Resampling.LANCZOS)
        image.save(output, format="PNG", optimize=True)
    return output.getvalue()


def _pdf_artwork_bounds(page):
    page_bounds = page.rect
    if page_bounds.width >= page_bounds.height:
        return page_bounds
    candidates = []
    for image in page.get_image_info(xrefs=True):
        bounds = pymupdf.Rect(image["bbox"])
        if (
            bounds.width >= page_bounds.width * 0.8
            and bounds.height > 0
            and 1.2 <= bounds.width / bounds.height <= 2
            and bounds.width * bounds.height >= page_bounds.width * page_bounds.height * 0.2
        ):
            candidates.append(bounds)
    return max(candidates, key=lambda bounds: bounds.width * bounds.height) if candidates else page_bounds


def get_certificate(public_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT c.public_id, c.status, c.email_status, c.email_error, c.issued_at,
                       a.full_name, a.email, a.roll_number, a.team_name, a.attended_at,
                       e.id AS event_id, e.title AS event_title, e.event_date,
                       e.certificate_heading, e.certificate_organization, e.certificate_style,
                       e.accent_color, e.signatory_name, e.signatory_title,
                       e.template_background, e.template_positions, e.smtp_account_id,
                       e.email_subject, e.email_body,
                       ct.storage_filename AS pdf_template_filename
                  FROM certificates c
                  JOIN attendees a ON a.id = c.attendee_id
                  JOIN events e ON e.id = a.event_id
                  LEFT JOIN certificate_templates ct
                    ON ct.id = e.certificate_template_id AND ct.status = 'approved'
                 WHERE c.public_id = %s
            """, (public_id,))
            return cursor.fetchone()
    finally:
        connection.close()


def create_certificate_pdf(certificate):
    verify_url = (
        f"{os.getenv('PUBLIC_APP_URL', 'http://localhost:3000')}/verify/{certificate['public_id']}"
    )
    qr_image = qrcode.make(verify_url).convert("RGB")
    qr_buffer = io.BytesIO()
    qr_image.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)
    output = io.BytesIO()
    document = canvas.Canvas(output, pagesize=landscape(A4), pageCompression=1)
    accent = certificate.get("accent_color") or "#b28a44"
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", accent):
        accent = "#b28a44"
    accent_color = HexColor(accent)

    pdf_template_filename = certificate.get("pdf_template_filename")
    submitted_template_path = None
    if pdf_template_filename:
        directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates"))
        template_path = resolve_pdf_template_path(directory / "pdf-submissions", pdf_template_filename)
        if template_path.suffix.lower() == ".pdf":
            template_document = pymupdf.open(template_path)
            try:
                template_page = template_document.load_page(0)
                artwork_bounds = _pdf_artwork_bounds(template_page)
                output_document = pymupdf.open()
                try:
                    output_page = output_document.new_page(
                        width=artwork_bounds.width,
                        height=artwork_bounds.height,
                    )
                    output_page.show_pdf_page(
                        output_page.rect,
                        template_document,
                        0,
                        clip=artwork_bounds,
                    )
                    _draw_submitted_pdf_fields(
                        output_page,
                        certificate,
                        qr_buffer.getvalue(),
                    )
                    return output_document.tobytes(garbage=4, deflate=True)
                finally:
                    output_document.close()
            finally:
                template_document.close()
        submitted_template_path = template_path

    background = certificate.get("template_background")
    if submitted_template_path or background:
        directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates"))
        background_path = submitted_template_path or resolve_background_path(
            directory, str(certificate["event_id"]), background
        )
        with Image.open(background_path) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            document.drawImage(ImageReader(image), 0, 0, width=PAGE_WIDTH, height=PAGE_HEIGHT)
        positions = parse_template_positions(certificate.get("template_positions"))
        _draw_certificate_fields(document, certificate, positions, PAGE_WIDTH, PAGE_HEIGHT, qr_buffer, image_template=True)
        document.showPage()
        document.save()
        return output.getvalue()

    style = certificate.get("certificate_style") or "classic"
    if style == "modern":
        document.setFillColor(accent_color)
        document.rect(28, PAGE_HEIGHT - 38, 786, 10, fill=1, stroke=0)
        document.setStrokeColor(HexColor("#e7e9e9"))
        document.setLineWidth(0.7)
        document.rect(28, 28, 786, PAGE_HEIGHT - 66, fill=0, stroke=1)
    elif style == "minimal":
        document.setStrokeColor(accent_color)
        document.setLineWidth(1)
        document.line(100, PAGE_HEIGHT - 68, 740, PAGE_HEIGHT - 68)
    else:
        document.setStrokeColor(accent_color)
        document.setLineWidth(2)
        document.rect(28, 28, 786, PAGE_HEIGHT - 56, fill=0, stroke=1)
        document.setStrokeColor(HexColor("#d8c49d"))
        document.setLineWidth(0.7)
        document.rect(36, 36, 770, PAGE_HEIGHT - 72, fill=0, stroke=1)

    document.setFillColor(accent_color)
    document.setFont("Helvetica", 10)
    organization = (certificate.get("certificate_organization") or "COLLEGE EVENT CERTIFICATE").upper()
    document.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 88, organization)
    document.setFillColor(HexColor("#172b3b"))
    document.setFont("Times-Bold", 35)
    document.drawCentredString(
        PAGE_WIDTH / 2, PAGE_HEIGHT - 147,
        certificate.get("certificate_heading") or "Certificate of Participation",
    )
    document.setFillColor(HexColor("#625f57"))
    document.setFont("Helvetica", 16)
    document.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 212, "This certificate is proudly presented to")
    document.setFillColor(HexColor("#172b3b"))
    document.setFont("Times-Bold", 31)
    _draw_centered_fit(
        document, certificate["full_name"], PAGE_WIDTH / 2, PAGE_HEIGHT - 253,
        "Times-Bold", 31, 700,
    )
    document.setStrokeColor(accent_color)
    document.setLineWidth(1)
    document.line(245, PAGE_HEIGHT - 270, 595, PAGE_HEIGHT - 270)
    document.setFillColor(HexColor("#625f57"))
    document.setFont("Helvetica", 15)
    document.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 309, "for participating in")
    document.setFillColor(HexColor("#172b3b"))
    document.setFont("Helvetica-Bold", 21)
    _draw_centered_fit(
        document, certificate["event_title"], PAGE_WIDTH / 2, PAGE_HEIGHT - 345,
        "Helvetica-Bold", 21, 680,
    )
    issued_at = certificate.get("issued_at")
    issued_date = issued_at.date() if isinstance(issued_at, datetime) else str(issued_at)[:10]
    document.setFillColor(HexColor("#625f57"))
    document.setFont("Helvetica", 12)
    document.drawCentredString(
        PAGE_WIDTH / 2, PAGE_HEIGHT - 394,
        f"Held on {format_event_date(certificate['event_date'])}  |  Issued {format_event_date(issued_date)}",
    )
    signatory_name = certificate.get("signatory_name")
    if signatory_name:
        document.setStrokeColor(accent_color)
        document.setLineWidth(0.8)
        document.line(110, PAGE_HEIGHT - 447, 315, PAGE_HEIGHT - 447)
        document.setFillColor(HexColor("#172b3b"))
        document.setFont("Helvetica-Bold", 11)
        document.drawCentredString(212.5, PAGE_HEIGHT - 465, signatory_name)
        if certificate.get("signatory_title"):
            document.setFillColor(HexColor("#77715f"))
            document.setFont("Helvetica", 9)
            document.drawCentredString(212.5, PAGE_HEIGHT - 480, certificate["signatory_title"])
    document.drawImage(ImageReader(qr_buffer), 712, PAGE_HEIGHT - 489, width=64, height=64)
    document.setFillColor(HexColor("#77715f"))
    document.setFont("Helvetica", 8)
    document.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 518, f"Certificate ID: {certificate['public_id']}")
    document.showPage()
    document.save()
    return output.getvalue()


def _draw_centered_fit(document, text, x, y, font_name, font_size, max_width):
    text = str(text)
    size = _fit_centered_font_size(document, text, font_name, font_size, max_width)
    document.setFillColor(HexColor("#172b3b"))
    document.setFont(font_name, size)
    document.drawCentredString(x, y, text)
    return size


def _fit_centered_font_size(document, text, font_name, font_size, max_width):
    size = font_size
    while size > 7 and document.stringWidth(text, font_name, size) > max_width:
        size -= 0.5
    return size


def _draw_certificate_fields(document, certificate, positions, width, height, qr_buffer, image_template=False):
    positions_data = certificate.get("template_positions")
    visibility = parse_template_visibility(positions_data)
    field_sizes = parse_template_field_sizes(positions_data)
    max_text_width = width - 130 if image_template else width * 0.8
    name_size = _fit_centered_font_size(
        document, certificate["full_name"], "Helvetica-Bold", 25, max_text_width
    )
    event_size = _fit_centered_font_size(
        document, certificate["event_title"], "Helvetica-Bold", 18, max_text_width
    )
    name_y = _centered_baseline(
        "Helvetica-Bold", name_size, height, positions["name"]["y"], image_template
    )
    event_y = _centered_baseline(
        "Helvetica-Bold", event_size, height, positions["event"]["y"], image_template
    )
    if visibility["name"]:
        _draw_centered_fit(
            document, certificate["full_name"], width * positions["name"]["x"] / 100,
            name_y, "Helvetica-Bold", name_size, max_text_width,
        )
    if visibility["team"] and certificate.get("team_name"):
        team_size = _fit_centered_font_size(
            document,
            certificate["team_name"],
            "Helvetica-Bold",
            16,
            max_text_width,
        )
        _draw_centered_fit(
            document, certificate["team_name"], width * positions["team"]["x"] / 100,
            _centered_baseline("Helvetica-Bold", team_size, height, positions["team"]["y"], image_template),
            "Helvetica-Bold", team_size, max_text_width,
        )
    if visibility["event"]:
        _draw_centered_fit(
            document, certificate["event_title"], width * positions["event"]["x"] / 100,
            event_y, "Helvetica-Bold", 18, max_text_width,
        )
    if visibility["date"]:
        date_font_size = 11
        document.setFont("Helvetica", 11)
        document.setFillColor(HexColor("#172b3b"))
        document.drawCentredString(
            width * positions["date"]["x"] / 100,
            _centered_baseline("Helvetica", date_font_size, height, positions["date"]["y"], image_template),
            f"Held on {format_event_date(certificate['event_date'])}",
        )
    qr_size = 58 if image_template else min(width, height) * 0.1
    if visibility["qr"]:
        qr_x = min(width - qr_size / 2, max(qr_size / 2, width * positions["qr"]["x"] / 100))
        qr_y = min(height - qr_size / 2, max(qr_size / 2, height * (1 - positions["qr"]["y"] / 100)))
        document.drawImage(ImageReader(qr_buffer), qr_x - qr_size / 2, qr_y - qr_size / 2,
                           width=qr_size, height=qr_size)
    if visibility["certificateId"]:
        certificate_id_text = f"Certificate ID: {certificate['public_id']}"
        certificate_id_size = _fit_centered_font_size(
            document, certificate_id_text, "Helvetica", field_sizes["certificateId"], max_text_width
        )
        _draw_centered_fit(
            document,
            certificate_id_text,
            width * positions["certificateId"]["x"] / 100,
            _centered_baseline(
                "Helvetica",
                certificate_id_size,
                height,
                positions["certificateId"]["y"],
                image_template,
            ),
            "Helvetica",
            certificate_id_size,
            max_text_width,
        )


def _centered_baseline(font_name, font_size, height, y_percent, image_template):
    center_y = height * (1 - y_percent / 100)
    if not image_template:
        return center_y
    ascent, descent = pdfmetrics.getAscentDescent(font_name, font_size)
    return center_y - (ascent + descent) / 2


def _draw_submitted_pdf_fields(page, certificate, qr_bytes):
    width = page.rect.width
    height = page.rect.height
    raw_positions = certificate.get("template_positions")
    positions = parse_template_positions(raw_positions)
    if raw_positions is None or all(
        positions[field] == DEFAULT_TEMPLATE_POSITIONS[field]
        for field in ("name", "event", "date", "qr", "certificateId")
    ):
        positions.update(DEFAULT_SUBMITTED_PDF_POSITIONS)
    visibility = parse_template_visibility(certificate.get("template_positions"))
    field_sizes = parse_template_field_sizes(certificate.get("template_positions"))
    dark_color = (23 / 255, 43 / 255, 59 / 255)
    name_size = 25
    team_size = 16
    id_size = field_sizes["certificateId"]

    if visibility["name"]:
        _insert_fitted_text(
            page,
            str(certificate["full_name"]),
            positions["name"],
            (width, height),
            "hebo",
            name_size,
            9,
            dark_color,
            centered=True,
            max_width_ratio=0.76,
        )
    if visibility["team"] and certificate.get("team_name"):
        _insert_fitted_text(
            page,
            str(certificate["team_name"]),
            positions["team"],
            (width, height),
            "hebo",
            team_size,
            9,
            dark_color,
            centered=True,
            max_width_ratio=0.42,
        )
    if visibility["certificateId"]:
        _insert_fitted_text(
            page,
            str(certificate["public_id"]),
            positions["certificateId"],
            (width, height),
            "helv",
            id_size,
            min(id_size, 8),
            (0.95, 0.96, 0.98),
            centered=True,
            max_width_ratio=0.45,
        )

    qr_size = min(width, height) * 0.115
    qr_placeholder = pymupdf.Rect(
        width * 0.9 - qr_size / 2,
        height * 0.845 - qr_size / 2,
        width * 0.9 + qr_size / 2,
        height * 0.845 + qr_size / 2,
    )
    page.draw_rect(qr_placeholder, color=None, fill=(1, 1, 1), overlay=True)
    if visibility["qr"]:
        qr_center = pymupdf.Point(
            min(width - qr_size / 2, max(qr_size / 2, width * positions["qr"]["x"] / 100)),
            min(height - qr_size / 2, max(qr_size / 2, height * positions["qr"]["y"] / 100)),
        )
        qr_bounds = pymupdf.Rect(
            qr_center.x - qr_size / 2,
            qr_center.y - qr_size / 2,
            qr_center.x + qr_size / 2,
            qr_center.y + qr_size / 2,
        )
        page.insert_image(qr_bounds, stream=qr_bytes, keep_proportion=True, overlay=True)


def _insert_fitted_text(page, text, position, dimensions, font_name, max_size, min_size, color,
                        centered=False, max_width_ratio=0.76):
    font = pymupdf.Font(font_name)
    width, height = dimensions
    center_x = width * position["x"] / 100
    max_width = min(width * max_width_ratio, 2 * min(center_x, width - center_x))
    size = max_size
    while size > min_size and font.text_length(text, fontsize=size) > max_width:
        size = max(min_size, size - 0.5)
    if font.text_length(text, fontsize=size) > max_width:
        visible_text = text
        while visible_text and font.text_length(f"{visible_text}...", fontsize=size) > max_width:
            visible_text = visible_text[:-1]
        text = f"{visible_text}..." if visible_text != text else visible_text
    text_width = font.text_length(text, fontsize=size)
    x = center_x - (text_width / 2 if centered else 0)
    baseline_offset = (font.ascender + font.descender) / 2
    baseline = min(
        height - size * 0.2,
        max(size * 0.8, height * position["y"] / 100 + size * baseline_offset),
    )
    page.insert_text(
        pymupdf.Point(x, baseline),
        text,
        fontname=font_name,
        fontsize=size,
        color=color,
        overlay=True,
    )
