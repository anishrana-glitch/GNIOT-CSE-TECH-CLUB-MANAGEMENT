import unittest
from io import BytesIO

from openpyxl import Workbook

from .participants import analyze_attendee_csv, analyze_attendee_file, normalize_header


class ParticipantImportTests(unittest.TestCase):
    def test_normalizes_common_headers_and_attendance_values(self):
        result = analyze_attendee_csv(
            "Student Name,Email ID,Roll No,Attendance\n"
            "Aarav Sharma,aarav@example.edu,CS-1,yes\n"
            "Aditi Verma,aditi@example.edu,CS-2,no\n"
        )
        self.assertEqual(result["totalRows"], 2)
        self.assertEqual(result["valid"][0]["fullName"], "Aarav Sharma")
        self.assertTrue(result["valid"][0]["attended"])
        self.assertFalse(result["valid"][1]["attended"])

    def test_rejects_bad_rows_and_reports_csv_duplicates_and_existing_registrations(self):
        result = analyze_attendee_csv(
            "full_name,email,roll_number,attended\n"
            "Rounak,rounak@example.edu,CS1,true\n"
            ",bad-address,,no\n"
            "Duplicate,rounak@example.edu,CS2,false\n"
            "Already,existing@example.edu,CS3,true\n",
            {"existing@example.edu"},
        )
        self.assertEqual(len(result["valid"]), 1)
        self.assertEqual(len(result["rejected"]), 1)
        self.assertEqual(len(result["duplicates"]), 2)
        self.assertEqual(result["duplicates"][0]["rowNumber"], 4)
        self.assertEqual(result["duplicates"][1]["rowNumber"], 5)

    def test_optional_attendance_defaults_to_unattended(self):
        result = analyze_attendee_csv(
            "full_name,email,roll_number\n\nAarav Sharma,aarav@example.edu,CS1\n\n"
        )
        self.assertEqual(result["totalRows"], 1)
        self.assertFalse(result["valid"][0]["attended"])

    def test_team_names_are_optional_and_supported_in_csv_and_excel(self):
        csv_result = analyze_attendee_file(
            b"full_name,email,team_name\nAarav Sharma,aarav@example.edu,Media Team\n",
            "participants.csv",
        )
        self.assertEqual(csv_result["valid"][0]["teamName"], "Media Team")

        workbook = Workbook()
        worksheet = workbook.active
        worksheet.append(["Participant Name", "Email", "Group", "Attendance"])
        worksheet.append(["Aditi Verma", "aditi@example.edu", "Innovation Team", True])
        worksheet.append(["Arjun Singh", "arjun@example.edu", None, False])
        excel_file = BytesIO()
        workbook.save(excel_file)

        excel_result = analyze_attendee_file(excel_file.getvalue(), "participants.xlsx")
        self.assertEqual(excel_result["valid"][0]["teamName"], "Innovation Team")
        self.assertEqual(excel_result["valid"][1]["teamName"], "")
        self.assertTrue(excel_result["valid"][0]["attended"])
        self.assertFalse(excel_result["valid"][1]["attended"])

    def test_import_enforces_event_required_team_and_roll_number_fields(self):
        result = analyze_attendee_csv(
            "full_name,email,roll_number,team_name\n"
            "Aarav Sharma,aarav@example.edu,,\n"
            "Aditi Verma,aditi@example.edu,CS-2,Media Team\n",
            required_fields={"rollNumber": True, "teamName": True},
        )
        self.assertEqual(len(result["valid"]), 1)
        self.assertEqual(result["valid"][0]["fullName"], "Aditi Verma")
        self.assertEqual(len(result["rejected"]), 1)
        self.assertIn("Roll number is required", result["rejected"][0]["reason"])
        self.assertIn("Team name is required", result["rejected"][0]["reason"])

    def test_rejects_team_names_over_the_supported_limit(self):
        result = analyze_attendee_csv(
            "full_name,email,team_name\nAarav Sharma,aarav@example.edu," + "T" * 121 + "\n"
        )
        self.assertIn("120 characters", result["rejected"][0]["reason"])

    def test_requires_columns_and_caps_rows(self):
        with self.assertRaisesRegex(ValueError, "needs full_name and email"):
            analyze_attendee_csv("roll_no,email\nCS1,aarav@example.edu\n")
        many_rows = "full_name,email\n" + "".join(
            f"Student {number},student{number}@example.edu\n" for number in range(1001)
        )
        with self.assertRaisesRegex(ValueError, "1,000"):
            analyze_attendee_csv(many_rows)

    def test_detects_duplicate_headers_and_invalid_attendance(self):
        with self.assertRaisesRegex(ValueError, "multiple columns"):
            analyze_attendee_csv("full_name,name,email\nAarav Sharma,Aarav Sharma,a@example.edu\n")
        result = analyze_attendee_csv(
            "full_name,email,attended\nAarav Sharma,a@example.edu,sometimes\n"
        )
        self.assertEqual(result["rejected"][0]["reason"], "attended must be blank, true, false, yes, or no.")

    def test_rejects_oversized_csv_records(self):
        with self.assertRaisesRegex(ValueError, "maximum record size"):
            analyze_attendee_csv(
                "full_name,email\n" + "A" * 2050 + ",student@example.edu\n"
            )


if __name__ == "__main__":
    unittest.main()
