"""Synthetic canaries test the publication guard without using real credentials."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('publication', Path(__file__).parents[1] / 'check_publication.py')
publication = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publication)


class PublicationChecks(unittest.TestCase):
    def test_sensitive_paths_even_if_force_added(self):
        for path in ('backend/.env.production', 'backend/spotme.db-wal', 'signing/release.p12', 'mobile/node_modules/x/index.js', 'id_ed25519', 'uploads/student.jpg'):
            self.assertTrue(publication.forbidden_path(path), path)
        self.assertFalse(publication.forbidden_path('backend/.env.example'))

    def test_empty_example_is_not_a_secret(self):
        self.assertEqual(publication.secret_findings(b'SMTP_PASSWORD=\nMAIL_FROM=SpotMe <noreply@example.com>\n'), [])
        self.assertEqual(publication.secret_findings(b"smtp_password: str = ''\n"), [])

    def test_canaries_and_line_numbers(self):
        key = ('gh' + 'p_' + 'A' * 36).encode()
        self.assertIn((2, 'GitHub token'), publication.secret_findings(b'first line\n' + key))
        uri = ('postgresql://owner:' + 'examplecanaryvalue' + '@db.invalid/spotme').encode()
        self.assertTrue(publication.secret_findings(uri))
        for data in (b'SMTP_PASSWORD=' + b'canary-value-only', b'api_key = "' + b'canary-value-only"'):
            self.assertTrue(publication.secret_findings(data))

    def test_staged_secret_detected_after_worktree_cleaned_without_printing_value(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'licenses').mkdir()
            (root / 'licenses/assets.json').write_text(json.dumps({'assets': []}))
            fonts = root / 'mobile/assets/fonts'
            fonts.mkdir(parents=True)
            (fonts / 'OFL.txt').write_text('license')
            (fonts / 'OFL.json').write_text(json.dumps({'text': 'license'}))
            (root / 'config.py').write_text('safe = True\n')
            required = ['THIRD_PARTY_NOTICES.md', 'licenses/CC-BY-SA-4.0.txt', 'mobile/assets/ATTRIBUTION.md', 'mobile/assets/fonts/OFL.txt']
            candidates = '\0'.join(required + ['config.py']) + '\0'
            canary = ('gh' + 'p_' + 'A' * 36).encode()

            def git(*args):
                if args == ('ls-files', '--cached', '--others', '--exclude-standard', '-z'):
                    return candidates.encode()
                if args == ('ls-files', '--stage', '-z'):
                    return b'100644 abcd 0\tconfig.py\0'
                if args == ('cat-file', 'blob', 'abcd'):
                    return canary
                if args == ('rev-list', '--all', '--count'):
                    return b'0'
                raise AssertionError(args)

            output = io.StringIO()
            with patch.object(publication, 'ROOT', root), patch.object(publication, 'git', git), contextlib.redirect_stdout(output):
                status = publication.main()
            self.assertEqual(status, 1)
            self.assertIn('index:config.py:1', output.getvalue())
            self.assertNotIn(canary.decode(), output.getvalue())


if __name__ == '__main__':
    unittest.main()
