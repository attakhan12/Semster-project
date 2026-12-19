import unittest
from datetime import date

from datesheet import next_exam_day
class TestDateSheetFunctions(unittest.TestCase):


    def test_next_exam_day_skips_sunday(self):
        
        sunday = date(2026, 12, 20)
        
        result = next_exam_day(
            current=sunday,
            skip_sundays=True,
            holidays=set()
        )
        
        
        self.assertEqual(result, date(2026, 12, 21))


if __name__ == '__main__':
    unittest.main()

