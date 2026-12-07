import unittest
from unittest.mock import patch
import export_doc_index as idx


class IndexTest(unittest.TestCase):
    def test_scope(self):
        self.assertTrue(idx.group('shortform-kit/skills/new/SKILL.md'))
        self.assertFalse(idx.group('shortform-kit/skills/new/references/old.md'))
        self.assertFalse(idx.group('public/video.mp4'))

    def test_clear_tail(self):
        q = idx.batch([idx.HEADER], 9)['requests'][0]['updateCells']
        self.assertEqual(q['range']['endRowIndex'], 9)
        self.assertEqual(q['range']['endColumnIndex'], 8)
        self.assertEqual(q['fields'], 'userEnteredValue')

    def test_snapshot(self):
        path = 'docs/shortform/listing-reel-pipeline-agents.md'
        old = [idx.HEADER, ['',path,'','keep'],['','deleted.md']]
        with patch.object(idx,'git',side_effect=[path+chr(0),'# title','abc']*2):
            rows = idx.build('sha',old)
            self.assertEqual(len(rows),2)
            self.assertEqual(rows[1][3],'keep')
            self.assertEqual(rows,idx.build('sha',rows))


if __name__ == '__main__':
    unittest.main()
