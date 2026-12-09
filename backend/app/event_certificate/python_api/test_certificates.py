import os
import tempfile
import unittest
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from PIL import Image
from pypdf import PdfReader
import pymupdf
import qrcode
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

from .certificates import (
    create_background_filename,
    create_pdf_template_filename,
    create_submitted_template_preview,
    create_certificate_pdf,
    inspect_certificate_background,
    inspect_certificate_pdf_template,
    inspect_submitted_certificate_template,
    parse_template_positions,
    resolve_background_path,
)


class CertificateTests(unittest.TestCase):
    def test_generated_pdf_contains_certificate_details_and_verification_qr(self):
        public_id = str(uuid4())
        certificate = {
            "public_id": public_id,
            "full_name": "Aarav Sharma",
            "event_title": "Technology Fest",
            "event_date": date(2026, 12, 6),
            "issued_at": datetime(2026, 12, 6, 10, 0, 0),
            "certificate_heading": "Certificate of Participation",
            "certificate_organization": "Campus",
            "certificate_style": "classic",
            "accent_color": "#b28a44",
            "signatory_name": "Administrator",
            "signatory_title": "Event Organizer",
        }
        with patch.dict(os.environ, {"PUBLIC_APP_URL": "https://certificates.example"}):
            with patch("python_api.certificates.qrcode.make", wraps=qrcode.make) as qr_generator:
                pdf = create_certificate_pdf(certificate)
        qr_generator.assert_called_once_with(
            f"https://certificates.example/verify/{public_id}"
        )
        self.assertTrue(pdf.startswith(b"%PDF-"))
        text = PdfReader(BytesIO(pdf)).pages[0].extract_text()
        self.assertIn("Aarav Sharma", text)
        self.assertIn("Technology Fest", text)
        self.assertIn(public_id, text)

    def test_template_image_constraints_and_event_scoped_filename(self):
        image_buffer = BytesIO()
        Image.new("RGB", (1200, 600), "white").save(image_buffer, format="PNG")
        details = inspect_certificate_background(image_buffer.getvalue())
        filename = create_background_filename(12, details["extension"])
        self.assertEqual(details["width"], 1200)
        self.assertEqual(filename.split("-")[0], "12")
        self.assertTrue(str(resolve_background_path("storage", "12", filename)).startswith("storage"))
        with self.assertRaisesRegex(ValueError, "does not match"):
            resolve_background_path("storage", "13", filename)
        with self.assertRaisesRegex(ValueError, "landscape"):
            inspect_certificate_background(_image_bytes(600, 800))

    def test_template_positions_clamp_and_default_invalid_values(self):
        result = parse_template_positions({
            "name": {"x": 120, "y": -10},
            "qr": {"x": "bad", "y": 45},
        })
        self.assertEqual(result["name"], {"x": 100, "y": 0})
        self.assertEqual(result["qr"], {"x": 89, "y": 45})

    def test_pdf_template_validation_and_certificate_overlay(self):
        template_buffer = BytesIO()
        template = canvas.Canvas(template_buffer, pagesize=(842, 595))
        template.drawString(40, 550, "Submitted certificate design")
        template.save()
        template_bytes = template_buffer.getvalue()
        self.assertEqual(inspect_certificate_pdf_template(template_bytes), {"width": 842, "height": 595})
        with self.assertRaisesRegex(ValueError, "valid PDF"):
            inspect_certificate_pdf_template(b"not a pdf")

        with tempfile.TemporaryDirectory() as directory:
            pdf_directory = Path(directory) / "pdf-submissions"
            pdf_directory.mkdir()
            filename = create_pdf_template_filename()
            (pdf_directory / filename).write_bytes(template_bytes)
            certificate = {
                "public_id": str(uuid4()),
                "full_name": "Aarav Sharma",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "issued_at": datetime(2026, 12, 6, 10, 0, 0),
                "event_id": 1,
                "pdf_template_filename": filename,
                "template_positions": None,
            }
            with patch.dict(os.environ, {"TEMPLATE_UPLOADS_DIR": directory}):
                result = create_certificate_pdf(certificate)
            page = PdfReader(BytesIO(result)).pages[0]
            text = page.extract_text()
            self.assertIn("Submitted certificate design", text)
            self.assertIn("Aarav Sharma", text)
            self.assertNotIn("Technology Fest", text)
            self.assertIn(certificate["public_id"], text)
            self.assertEqual(len(PdfReader(BytesIO(result)).pages), 1)

    def test_scanned_landscape_pdf_is_cropped_and_dynamic_fields_stay_in_bounds(self):
        template_bytes = _scanned_template_bytes()
        preview = Image.open(BytesIO(create_submitted_template_preview(template_bytes, "scanned.pdf")))
        certificates = [
            {
                "public_id": str(uuid4()),
                "full_name": "Aarav Sharma",
                "team_name": "Media Team",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "event_id": 1,
                "pdf_template_filename": None,
                "template_positions": None,
            },
            {
                "public_id": str(uuid4()),
                "full_name": "Alexandria Van Der Merwe of the International Student Cultural Committee",
                "team_name": "Innovation and Cultural Communications Team",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "event_id": 1,
                "pdf_template_filename": None,
                "template_positions": None,
            },
            {
                "public_id": str(uuid4()),
                "full_name": "Aditi Verma",
                "team_name": "",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "event_id": 1,
                "pdf_template_filename": None,
                "template_positions": None,
            },
            {
                "public_id": str(uuid4()),
                "full_name": "Hidden Participant",
                "team_name": "Hidden Team",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "event_id": 1,
                "pdf_template_filename": None,
                "template_positions": {
                    "name": {"x": 40, "y": 35},
                    "team": {"x": 60, "y": 50},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 80, "y": 70},
                    "certificateId": {"x": 50, "y": 94},
                    "visibility": {
                        "name": False,
                        "team": False,
                        "qr": False,
                        "certificateId": False,
                    },
                },
            },
            {
                "public_id": str(uuid4()),
                "full_name": "Positioned Participant",
                "team_name": "Research Group",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "event_id": 1,
                "pdf_template_filename": None,
                "template_positions": {
                    "name": {"x": 40, "y": 35},
                    "team": {"x": 60, "y": 50},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 80, "y": 70},
                    "certificateId": {"x": 50, "y": 94},
                    "fieldSizes": {"certificateId": 7},
                },
            },
        ]

        with tempfile.TemporaryDirectory() as directory:
            asset_directory = Path(directory) / "pdf-submissions"
            asset_directory.mkdir()
            filename = create_pdf_template_filename()
            (asset_directory / filename).write_bytes(template_bytes)
            for certificate in certificates:
                certificate["pdf_template_filename"] = filename
            with patch.dict(os.environ, {"TEMPLATE_UPLOADS_DIR": directory}):
                generated = [create_certificate_pdf(certificate) for certificate in certificates]

        page_sizes = []
        for pdf_bytes, certificate in zip(generated, certificates):
            document = pymupdf.open(stream=pdf_bytes, filetype="pdf")
            self.assertEqual(document.page_count, 1)
            page = document[0]
            page_sizes.append((page.rect.width, page.rect.height))
            self.assertAlmostEqual(page.rect.width / page.rect.height, 1508 / 995, places=2)
            if certificate["full_name"] != "Hidden Participant":
                self.assertIn(certificate["full_name"][:20], page.get_text())
                self.assertIn(certificate["public_id"], page.get_text())
            self.assertNotIn("Technology Fest", page.get_text())
            self.assertIn("Static artwork event date", page.get_text())
            if certificate["full_name"] == "Hidden Participant":
                self.assertNotIn("Hidden Participant", page.get_text())
                self.assertNotIn("Hidden Team", page.get_text())
                self.assertNotIn(certificate["public_id"], page.get_text())
                self.assertFalse([
                    image for image in page.get_image_info()
                    if image["bbox"][0] > page.rect.width * 0.8
                    and image["bbox"][1] > page.rect.height * 0.7
                    and image["bbox"][2] - image["bbox"][0] < page.rect.width * 0.2
                ])
                document.close()
                continue
            if certificate["full_name"] == "Positioned Participant":
                positioned_name = next(
                    span
                    for block in page.get_text("dict")["blocks"]
                    for line in block.get("lines", [])
                    for span in line["spans"]
                    if span["text"] == certificate["full_name"]
                )
                self.assertAlmostEqual(
                    (positioned_name["bbox"][0] + positioned_name["bbox"][2]) / 2 / page.rect.width,
                    0.4,
                    delta=0.01,
                )
                self.assertAlmostEqual(
                    (positioned_name["bbox"][1] + positioned_name["bbox"][3]) / 2 / page.rect.height,
                    0.35,
                    delta=0.01,
                )
                positioned_qr = next(
                    image
                    for image in page.get_image_info()
                    if image["bbox"][2] - image["bbox"][0] < page.rect.width * 0.2
                    and image["bbox"][0] > page.rect.width * 0.7
                )
                self.assertAlmostEqual(
                    (positioned_qr["bbox"][0] + positioned_qr["bbox"][2]) / 2 / page.rect.width,
                    0.8,
                    delta=0.01,
                )
            name_span = next(
                span
                for block in page.get_text("dict")["blocks"]
                for line in block.get("lines", [])
                for span in line["spans"]
                if span["text"] == certificate["full_name"]
            )
            self.assertGreaterEqual(name_span["bbox"][0], page.rect.width * 0.12 - 0.1)
            self.assertLessEqual(name_span["bbox"][2], page.rect.width * 0.88 + 0.1)
            self.assertGreaterEqual(name_span["bbox"][1], page.rect.height * 0.28)
            self.assertLessEqual(name_span["bbox"][3], page.rect.height * 0.45)
            id_span = next(
                span
                for block in page.get_text("dict")["blocks"]
                for line in block.get("lines", [])
                for span in line["spans"]
                if span["text"] == certificate["public_id"]
            )
            id_center = (id_span["bbox"][0] + id_span["bbox"][2]) / 2 / page.rect.width
            expected_id_center = 0.5 if certificate["full_name"] == "Positioned Participant" else 0.56
            self.assertAlmostEqual(id_center, expected_id_center, delta=0.01)
            self.assertGreaterEqual(id_span["bbox"][0], 0)
            self.assertLessEqual(id_span["bbox"][2], page.rect.width)
            self.assertGreater(id_span["color"], 0x888888)
            expected_id_size = (
                certificate["template_positions"].get("fieldSizes", {}).get("certificateId", 10)
                if certificate["template_positions"]
                else 10
            )
            self.assertAlmostEqual(id_span["size"], expected_id_size, delta=0.01)
            if certificate["team_name"]:
                self.assertIn(certificate["team_name"], page.get_text())
                team_span = next(
                    span
                    for block in page.get_text("dict")["blocks"]
                    for line in block.get("lines", [])
                    for span in line["spans"]
                    if span["text"] == certificate["team_name"]
                )
                expected_team_center = 0.6 if certificate["full_name"] == "Positioned Participant" else 0.56
                self.assertAlmostEqual(
                    (team_span["bbox"][0] + team_span["bbox"][2]) / 2 / page.rect.width,
                    expected_team_center,
                    delta=0.01,
                )
                if certificate["full_name"] == "Aarav Sharma":
                    self.assertAlmostEqual(team_span["size"], 16, delta=0.01)
            qr_images = [
                image for image in page.get_image_info()
                if image["bbox"][2] - image["bbox"][0] < page.rect.width * 0.2
            ]
            self.assertTrue(qr_images)
            qr_bounds = pymupdf.Rect(qr_images[0]["bbox"])
            self.assertGreaterEqual(qr_bounds.x0, 0)
            self.assertLessEqual(qr_bounds.x1, page.rect.width)
            self.assertGreaterEqual(qr_bounds.y0, 0)
            self.assertLessEqual(qr_bounds.y1, page.rect.height)

            rendered_pdf = page.get_pixmap(matrix=pymupdf.Matrix(1.6, 1.6), alpha=False)
            self.assertEqual(rendered_pdf.width, preview.width)
            self.assertEqual(rendered_pdf.height, preview.height)
            rendered_image = Image.open(BytesIO(rendered_pdf.tobytes("png")))
            self.assertEqual(rendered_image.getpixel((10, 10)), preview.getpixel((10, 10)))
            document.close()
        for size in page_sizes[1:]:
            self.assertAlmostEqual(size[0], page_sizes[0][0])
            self.assertAlmostEqual(size[1], page_sizes[0][1])

    def test_submitted_image_validation_preview_and_certificate_overlay(self):
        image_buffer = BytesIO()
        Image.new("RGB", (1200, 600), "#e8d8ae").save(image_buffer, format="PNG")
        image_bytes = image_buffer.getvalue()
        metadata = inspect_submitted_certificate_template(image_bytes, "award.png")
        self.assertEqual(metadata, {"extension": "png", "kind": "image"})

        preview = Image.open(BytesIO(create_submitted_template_preview(image_bytes, "award.png")))
        self.assertEqual(preview.size, (1200, 600))
        self.assertNotEqual(preview.getpixel((10, 10)), (255, 255, 255))

        with tempfile.TemporaryDirectory() as directory:
            asset_directory = Path(directory) / "pdf-submissions"
            asset_directory.mkdir()
            filename = create_pdf_template_filename("png")
            Image.open(BytesIO(image_bytes)).save(asset_directory / filename)
            certificate = {
                "public_id": str(uuid4()),
                "full_name": "Aarav Sharma",
                "team_name": "Media Team",
                "event_title": "Technology Fest",
                "event_date": date(2026, 12, 6),
                "issued_at": datetime(2026, 12, 6, 10, 0, 0),
                "event_id": 1,
                "pdf_template_filename": filename,
                "template_positions": {
                    "name": {"x": 40, "y": 35},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 89, "y": 84},
                    "certificateId": {"x": 50, "y": 94},
                    "team": {"x": 60, "y": 48},
                    "fieldSizes": {"certificateId": 7},
                },
            }
            with patch.dict(os.environ, {"TEMPLATE_UPLOADS_DIR": directory}):
                result = create_certificate_pdf(certificate)
            output_page = PdfReader(BytesIO(result)).pages[0]
            self.assertIn("Aarav Sharma", output_page.extract_text())
            self.assertIn("Technology Fest", output_page.extract_text())
            self.assertGreater(len(output_page.images), 1)
            rendered_page = pymupdf.open(stream=result, filetype="pdf")[0]
            text_spans = [
                span
                for block in rendered_page.get_text("dict")["blocks"]
                for line in block.get("lines", [])
                for span in line["spans"]
            ]
            rendered_id = next(
                item for item in text_spans if item["text"].startswith("Certificate ID:")
            )
            self.assertAlmostEqual(rendered_id["size"], 7, delta=0.01)
            for value, expected_x, expected_y in (
                ("Aarav Sharma", 0.4, 0.35),
                ("Media Team", 0.6, 0.48),
            ):
                span = next(item for item in text_spans if item["text"] == value)
                self.assertAlmostEqual(
                    (span["bbox"][0] + span["bbox"][2]) / 2 / rendered_page.rect.width,
                    expected_x,
                    delta=0.01,
                )
                self.assertAlmostEqual(
                    (span["bbox"][1] + span["bbox"][3]) / 2 / rendered_page.rect.height,
                    expected_y,
                    delta=0.01,
                )


def _image_bytes(width, height):
    buffer = BytesIO()
    Image.new("RGB", (width, height), "white").save(buffer, format="PNG")
    return buffer.getvalue()


def _scanned_template_bytes():
    artwork = Image.new("RGB", (1508, 995), "#f8f6ee")
    template_buffer = BytesIO()
    template = canvas.Canvas(template_buffer, pagesize=(595, 842))
    template.drawImage(
        ImageReader(artwork),
        0,
        224.7,
        width=595,
        height=392.59,
    )
    template.setFont("Helvetica", 12)
    template.drawString(35, 550, "Static artwork event date")
    template.save()
    return template_buffer.getvalue()


if __name__ == "__main__":
    unittest.main()
