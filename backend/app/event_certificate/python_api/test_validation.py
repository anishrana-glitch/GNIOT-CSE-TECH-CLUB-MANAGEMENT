import unittest

from werkzeug.datastructures import FileStorage

from .app import (
    _template_key,
    _validate_attendee_input,
    _validate_event_input,
    _validate_template,
    _validate_template_submission,
)


class RequestValidationTests(unittest.TestCase):
    def test_event_input_trims_text_and_rejects_impossible_dates(self):
        self.assertEqual(
            _validate_event_input({"title": " Fest ", "eventDate": "2026-12-06"})[:2],
            ("Fest", ""),
        )
        with self.assertRaisesRegex(ValueError, "valid event date"):
            _validate_event_input({"title": "Fest", "eventDate": "2026-02-30"})

    def test_attendee_requires_valid_email_and_accepts_optional_team_name(self):
        self.assertEqual(
            _validate_attendee_input({"fullName": " Student ", "email": "A@Example.edu"}),
            ("Student", "a@example.edu", "", ""),
        )
        self.assertEqual(
            _validate_attendee_input({
                "fullName": " Student ",
                "email": "A@Example.edu",
                "rollNumber": "CS-1",
                "teamName": " Media ",
            }),
            ("Student", "a@example.edu", "CS-1", "Media"),
        )
        with self.assertRaisesRegex(ValueError, "valid email"):
            _validate_attendee_input({"fullName": "Student", "email": "not-an-email"})
        with self.assertRaisesRegex(ValueError, "Team name"):
            _validate_attendee_input({
                "fullName": "Student",
                "email": "student@example.edu",
                "teamName": "T" * 121,
            })
        with self.assertRaisesRegex(ValueError, "Team name"):
            _validate_attendee_input({
                "fullName": "Student",
                "email": "student@example.edu",
            }, {"teamName": True})
        self.assertEqual(
            _validate_attendee_input({
                "fullName": "Student",
                "email": "student@example.edu",
                "teamName": "Media",
            }, {"teamName": True}),
            ("Student", "student@example.edu", "", "Media"),
        )

    def test_template_validates_style_color_and_draggable_positions(self):
        template = _validate_template({
            "certificateHeading": "Participation",
            "certificateOrganization": "",
            "certificateStyle": "classic",
            "accentColor": "#b28a44",
            "templatePositions": {
                "name": {"x": 50, "y": 54},
                "event": {"x": 50, "y": 71},
                "date": {"x": 50, "y": 80},
                "qr": {"x": 89, "y": 84},
                "certificateId": {"x": 50, "y": 94},
            },
        })
        self.assertEqual(template["templatePositions"]["qr"]["x"], 89)
        self.assertEqual(template["templatePositions"]["visibility"]["team"], True)
        self.assertEqual(template["templatePositions"]["participantRequirements"], {
            "rollNumber": False,
            "teamName": False,
        })
        self.assertEqual(template["templatePositions"]["fieldSizes"], {"certificateId": 10})
        template = _validate_template({
            "certificateHeading": "Participation",
            "certificateStyle": "classic",
            "accentColor": "#b28a44",
            "templatePositions": {
                "name": {"x": 50, "y": 54},
                "event": {"x": 50, "y": 71},
                "date": {"x": 50, "y": 80},
                "qr": {"x": 89, "y": 84},
                "certificateId": {"x": 50, "y": 94},
                "team": {"x": 56, "y": 48},
                "participantRequirements": {"rollNumber": True, "teamName": True},
                "fieldSizes": {"certificateId": 7.5},
            },
        })
        self.assertTrue(template["templatePositions"]["participantRequirements"]["teamName"])
        self.assertEqual(template["templatePositions"]["fieldSizes"]["certificateId"], 7.5)
        with self.assertRaisesRegex(ValueError, "participant detail requirements"):
            _validate_template({
                "certificateHeading": "Participation",
                "certificateStyle": "classic",
                "accentColor": "#b28a44",
                "templatePositions": {
                    "name": {"x": 50, "y": 54},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 89, "y": 84},
                    "certificateId": {"x": 50, "y": 94},
                    "participantRequirements": {"teamName": "required"},
                },
            })
        with self.assertRaisesRegex(ValueError, "Certificate ID size"):
            _validate_template({
                "certificateHeading": "Participation",
                "certificateStyle": "classic",
                "accentColor": "#b28a44",
                "templatePositions": {
                    "name": {"x": 50, "y": 54},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 89, "y": 84},
                    "certificateId": {"x": 50, "y": 94},
                    "fieldSizes": {"certificateId": 17},
                },
            })
        template = _validate_template({
            "certificateHeading": "Participation",
            "certificateStyle": "classic",
            "accentColor": "#b28a44",
            "templatePositions": {
                **{
                    "name": {"x": 50, "y": 38.5},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 90, "y": 84},
                    "certificateId": {"x": 56, "y": 95},
                    "team": {"x": 56, "y": 48},
                },
                "visibility": {"name": False, "team": True, "qr": False, "certificateId": True},
            },
        })
        self.assertFalse(template["templatePositions"]["visibility"]["name"])
        self.assertFalse(template["templatePositions"]["visibility"]["qr"])
        with self.assertRaisesRegex(ValueError, "visibility settings"):
            _validate_template({
                "certificateHeading": "Participation",
                "certificateStyle": "classic",
                "accentColor": "#b28a44",
                "templatePositions": {
                    "name": {"x": 50, "y": 54},
                    "event": {"x": 50, "y": 71},
                    "date": {"x": 50, "y": 80},
                    "qr": {"x": 89, "y": 84},
                    "certificateId": {"x": 50, "y": 94},
                    "visibility": {"name": "hidden"},
                },
            })
        self.assertIsNone(template["certificateTemplateId"])
        template = _validate_template({
            "certificateHeading": "Participation",
            "certificateStyle": "classic",
            "accentColor": "#b28a44",
            "certificateTemplateId": "12",
        })
        self.assertEqual(template["certificateTemplateId"], 12)
        with self.assertRaisesRegex(ValueError, "certificate style"):
            _validate_template({
                "certificateHeading": "Participation",
                "certificateStyle": "ornate",
                "accentColor": "#b28a44",
            })

    def test_pdf_submission_generates_snake_case_key_and_validates_metadata(self):
        uploaded = FileStorage(filename="annual-design.PDF")
        result = _validate_template_submission({
            "displayName": "Annual Tech Symposium",
            "category": "participation",
            "tags": "annual, technology",
            "description": "",
            "submittedBy": "Media team",
        }, uploaded)
        self.assertEqual(result["template_key"], "annual_tech_symposium")
        self.assertEqual(result["tags"], "annual, technology")
        self.assertEqual(_template_key("Café & Culture 2026"), "cafe_culture_2026")
        with self.assertRaisesRegex(ValueError, "valid certificate category"):
            _validate_template_submission({
                "displayName": "Annual Event",
                "category": "unknown",
            }, uploaded)


if __name__ == "__main__":
    unittest.main()
