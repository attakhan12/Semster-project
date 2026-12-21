import unittest
from datetime import date

from datesheet import (
    DateSheetRequest,
    RepeaterCreate,
    add_repeater,
    delete_repeater,
    generate_datesheet,
    list_repeaters,
    next_exam_day,
)


class TestDateSheetFunctions(unittest.TestCase):
    def test_next_exam_day_skips_sunday(self):
        sunday = date(2026, 12, 20)
        result = next_exam_day(
            current=sunday,
            skip_sundays=True,
            holidays=set(),
        )
        self.assertEqual(result, date(2026, 12, 21))

    def test_repeater_crud_and_datesheet_generation(self):
        created = add_repeater(
            RepeaterCreate(
                semester=1,
                course_code="SE-111",
                batch_label="BSSE-2024 Test",
                student_count=4,
                roll_numbers="012, 019, 025, 031",
            )
        )
        self.assertTrue(created["success"])
        rep_id = created["repeater"]["id"]

        try:
            listed = list_repeaters(semester=1)
            self.assertTrue(any(r["id"] == rep_id for r in listed["repeaters"]))

            generated = generate_datesheet(
                DateSheetRequest(
                    semesters=[1],
                    start_date=date(2026, 12, 21),
                    subjects={1: ["SE-111"]},
                )
            )
            self.assertEqual(generated["total_papers"], 1)
            self.assertGreaterEqual(generated["total_repeaters"], 4)
            exam = generated["datesheet"][0]
            self.assertTrue(any(r["id"] == rep_id for r in exam["repeaters"]))
        finally:
            deleted = delete_repeater(rep_id)
            self.assertTrue(deleted["success"])


if __name__ == '__main__':
    unittest.main()

