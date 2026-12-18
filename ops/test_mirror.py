import datetime as dt
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import mirror
import web


class Mirror(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.now=dt.datetime(2026,12,18,4,tzinfo=dt.timezone.utc)
        self.folder=self.root/'20261218-031000-000000'
        self.folder.mkdir()
        for name in mirror.FILES:
            (self.folder/name).write_text('test archive')
        (self.folder/'SHA256SUMS').write_text(''.join(web.digest(self.folder/name)+'  '+name+'\n' for name in mirror.FILES))
        (self.root/'.pending-20261218-032000-000000').mkdir()
        env=patch.dict(os.environ,RESTIC_REPOSITORY='sftp:backup.example.test:/archive',RESTIC_PASSWORD_FILE='/fixture')
        env.start()
        self.addCleanup(env.stop)

    @patch('mirror.subprocess.run')
    def test_only_verified_files(self,run):
        (self.folder/'unrelated').write_text('never send')
        mirror.mirror(self.root,self.now)
        self.assertEqual(run.call_args.kwargs['cwd'],self.folder)
        self.assertEqual(run.call_args.args[0][-3:],['database.dump','uploads.tar','SHA256SUMS'])
        self.assertNotIn('unrelated',run.call_args.args[0])

    @patch('mirror.subprocess.run')
    def test_refuses_stale_corrupt_and_incomplete(self,run):
        with self.assertRaises(RuntimeError):
            mirror.mirror(self.root,self.now+dt.timedelta(days=2))
        (self.folder/'uploads.tar').write_text('damaged')
        with self.assertRaises(RuntimeError):
            mirror.mirror(self.root,self.now)
        (self.folder/'uploads.tar').unlink()
        with self.assertRaises(RuntimeError):
            mirror.mirror(self.root,self.now)
        run.assert_not_called()
