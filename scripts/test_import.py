from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from import_places import duckdb, extract


class ImportTest(unittest.TestCase):
    def test_slice(self):
        db = duckdb.connect()
        with TemporaryDirectory() as folder:
            file = (Path(folder) / 'test.parquet').as_posix()
            db.execute("""copy (
            select i as id, {'primary':'Example'} as names,
            [{'freeform':'Sample Road','locality':'Thane'}] as addresses,
            'casual_eatery' as basic_category, {'primary':'cafe'} as taxonomy,
            {'xmin':73,'xmax':73,'ymin':19.2,'ymax':19.2} as bbox,
            if(i=1,['https://instagram.com/example'],['https://example.org']) as websites,
            []::varchar[] as socials, ['123'] as phones, []::varchar[] as emails,
            if(i=3,0.2,0.9) as confidence, if(i=4,'permanently_closed','open') as operating_status,
            [{'dataset':'Example source','record_id':'42'}] as sources
            from range(1,5) t(i)) to ? (format parquet)""", [file])
            rows = list(extract(db, file, [72,19,74,20], .7, 'test'))
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0][3], 'Café')
            self.assertIsNone(rows[0][6])
            self.assertEqual(rows[1][6], 'https://example.org')
            self.assertFalse(list(extract(db, file, [70,19,71,20], .7, 'test')))
