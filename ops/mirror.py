"""Verify and copy the latest complete backup to a preconfigured encrypted repository."""
import datetime as dt
import os
from pathlib import Path
import re
import subprocess
import web

ROOT = Path('/opt/tradecity/backups')
FILES = ('database.dump', 'uploads.tar')
STAMP = '%Y%m%d-%H%M%S-%f'


def latest(root, now):
    entries = [p for p in root.iterdir() if re.fullmatch(r'\d{8}-\d{6}-\d{6}', p.name)
               and p.is_dir() and not p.is_symlink()]
    web.require(entries, 'No complete backup')
    folder = max(entries)
    started = dt.datetime.strptime(folder.name, STAMP).replace(tzinfo=dt.timezone.utc)
    web.require(dt.timedelta(0) <= now-started < dt.timedelta(hours=30), 'Backup is stale or dated in the future')
    return folder


def mirror(root, now):
    folder = latest(root, now)
    for name in (*FILES, 'SHA256SUMS'):
        path = folder/name
        web.require(path.is_file() and not path.is_symlink() and path.stat().st_size, 'Missing backup file')
    expected = ''.join(web.digest(folder/name)+'  '+name+'\n' for name in FILES)
    web.require((folder/'SHA256SUMS').read_text()==expected, 'Backup contents do not match the manifest')
    target = os.environ.get('RESTIC_REPOSITORY','')
    web.require(target.startswith(('s3:https://','sftp:','rest:https://','b2:','azure:','gs:')),
                'Configure a remote backup repository')
    web.require(os.environ.get('RESTIC_PASSWORD_FILE'), 'Repository password file missing')
    # No automatic initialization, retention deletion or arbitrary directory uploads.
    subprocess.run(['restic','backup','--quiet','--tag','tradecity','--tag',folder.name,
                    *FILES,'SHA256SUMS'],cwd=folder,check=True,timeout=2400)
    print('Copied TradeCity archive',folder.name)


if __name__=='__main__':
    mirror(ROOT, dt.datetime.now(dt.timezone.utc))
