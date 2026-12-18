from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import release
import web


class RoomBuild(unittest.TestCase):
    def test_room_docker_sources_are_in_build_context(self):
        repo = Path(__file__).resolve().parents[1]
        dockerfile = repo/'server/Dockerfile'
        rules = set((repo/'server/Dockerfile.dockerignore').read_text().splitlines())
        for line in dockerfile.read_text().splitlines():
            if line.startswith('COPY '):
                for source in line.split()[1:-1]:
                    self.assertTrue((repo/source).is_file(), source)
                    self.assertIn('!'+source, rules, source)


class Recovery(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.live=self.root/'live'
        self.stage=self.root/'stage'
        self.new=self.stage/'web'
        for base,version in [(self.live,'one'),(self.new,'two')]:
            base.mkdir(parents=True)
            for path in ['index.html','sitemap.xml','shop/index.html','assets/'+version+'.js']:
                p=base/path
                p.parent.mkdir(exist_ok=True,parents=True)
                p.write_text(version)
        web.write_manifest(self.live,self.stage/'previous.sha')
        web.write_manifest(self.new,self.stage/'required.sha')

    def test_restore(self):
        changes=web.prepare(self.stage,self.live)
        self.assertEqual(changes[-1],'index.html')
        web.apply(self.stage,self.live,changes)
        self.assertEqual((self.live/'index.html').read_text(),'two')
        self.assertTrue((self.live/'assets/one.js').exists())
        web.apply(self.stage,self.live,changes,True)
        self.assertEqual((self.live/'index.html').read_text(),'one')
        self.assertEqual((self.live/'shop/index.html').read_text(),'one')
        self.assertTrue((self.live/'assets/two.js').exists())

    def test_reject_corrupt_bundle(self):
        (self.new/'sitemap.xml').write_text('changed')
        with self.assertRaises(RuntimeError):
            web.prepare(self.stage,self.live)

    def test_concurrent_edit(self):
        changes=web.prepare(self.stage,self.live)
        (self.live/'index.html').write_text('different')
        with self.assertRaises(RuntimeError):
            web.apply(self.stage,self.live,changes)
        self.assertEqual((self.live/'shop/index.html').read_text(),'one')

    def test_interrupted_publish(self):
        changes=web.prepare(self.stage,self.live)
        web.apply(self.stage,self.live,changes[:-1])
        web.apply(self.stage,self.live,changes,True)
        self.assertEqual((self.live/'sitemap.xml').read_text(),'one')
        self.assertEqual((self.live/'index.html').read_text(),'one')

    def test_active_queue_blocks_restart(self):
        with patch.object(release,'health',return_value={'players':0,'admission':{'waiting':1}}):
            with self.assertRaises(RuntimeError):
                release.idle()

    def test_failed_worker_start_restores_original(self):
        names={release.ROOM:'original','incoming':'new'}
        started=[]
        def docker(op,*args):
            if op=='rename':
                names[args[1]]=names.pop(args[0])
            if op=='start':
                started.append(names[args[0]])
        with patch.object(release,'docker',docker),patch.object(release,'idle'),patch.object(release,'wait_ready',side_effect=[RuntimeError('timeout'),True]):
            with self.assertRaisesRegex(RuntimeError,'timeout'):
                release.switch_rooms('incoming','saved')
        self.assertEqual(started,['new','original'])
        self.assertEqual(names[release.ROOM],'original')

    def test_manifest_stays_inside_root(self):
        (self.stage/'previous.sha').write_text('a'*64+'  ../index.html\n')
        with self.assertRaises(RuntimeError):
            web.prepare(self.stage,self.live)


class Backup(unittest.TestCase):
    def test_verify_archive_before_publishing(self):
        def run(args, **options):
            if 'pg_restore' in args:
                self.assertEqual(options['stdin'].read(),b'dump')
            elif 'tar' in args and 'docker' in args:
                options['stdout'].write(b'uploads')
            elif 'docker' in args:
                options['stdout'].write(b'dump')
        with tempfile.TemporaryDirectory() as tmp, patch.object(release,'ROOT',Path(tmp)), patch.object(release.sp,'run',run):
            release.backup()
            folder, = (Path(tmp)/'backups').iterdir()
            self.assertFalse(folder.name.startswith('.pending'))
            self.assertIn(web.digest(folder/'database.dump'),(folder/'SHA256SUMS').read_text())

    def test_failed_backup_never_becomes_ready(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(release,'ROOT',Path(tmp)), patch.object(release.sp,'run',side_effect=RuntimeError('backup failed')):
            with self.assertRaises(RuntimeError):
                release.backup()
            self.assertTrue(all(p.name.startswith('.pending') for p in (Path(tmp)/'backups').iterdir()))


if __name__=='__main__':
    unittest.main()
