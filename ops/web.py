"""Publish to the existing shared web bind mount. Keep immutable assets for open tabs."""
import hashlib
import os
from pathlib import Path
import shutil
import tempfile


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


def inventory(folder):
    out = {}
    for path in sorted(folder.rglob('*')):
        require(not path.is_symlink(), 'Unexpected symlink in release')
        if path.is_file():
            name = path.relative_to(folder).as_posix()
            require(not any(c in name for c in '\r\n\\'), 'Invalid file name')
            out[name] = digest(path)
    require('index.html' in out and 'sitemap.xml' in out, 'Incomplete web release')
    return out


def write_manifest(folder, target):
    target.write_text(''.join(f'{sha}  {name}\n' for name, sha in inventory(folder).items()))


def read_manifest(path):
    items = {}
    for line in path.read_text().splitlines():
        sha, name = line.split('  ', 1)
        require(name not in items and name and not Path(name).is_absolute() and '..' not in Path(name).parts
                and len(sha) == 64 and all(c in '0123456789abcdef' for c in sha), 'Invalid manifest')
        items[name] = sha
    require('index.html' in items, 'Missing entry point')
    return items


def atomic(source, dest):
    missing = []
    parent = dest.parent
    while not parent.exists():
        missing.append(parent)
        parent = parent.parent
    for directory in reversed(missing):
        directory.mkdir()
        directory.chmod(0o755)
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as temp:
        name = Path(temp.name)
    try:
        shutil.copyfile(source, name)
        name.chmod(0o644)
        os.replace(name, dest)
    finally:
        name.unlink(missing_ok=True)


def prepare(folder, live):
    old = read_manifest(folder/'previous.sha')
    new = read_manifest(folder/'required.sha')
    require(new == inventory(folder/'web'), 'Web payload failed verification')
    # Do not leave deleted pages live without a deliberate redirect/retirement plan.
    require(not any(p.endswith('.html') and p not in new for p in old), 'Review retired HTML pages')
    changes = []
    for name, sha in new.items():
        dest = live / name
        require(dest.resolve() == live.resolve()/name, 'Unexpected live symlink')
        current = digest(dest) if dest.exists() else None
        require(current == old.get(name) or (name not in old and current == sha), 'Live drift in '+name)
        if current == sha:
            continue
        if current:
            backup = folder/'before'/name
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(dest, backup)
            require(digest(backup) == current, 'Backup mismatch')
        changes.append(name)
    return sorted(changes, key=lambda n:(n=='index.html', n=='sitemap.xml', n.endswith('.html')))


def apply(folder, live, names, reverse=False):
    old = read_manifest(folder/'previous.sha')
    new = read_manifest(folder/'required.sha')
    if reverse:
        old, new = new, old
    root = folder/('before' if reverse else 'web')
    plan = []
    for name in names:
        path = live/name
        require(path.resolve() == live.resolve()/name, 'Unexpected live symlink')
        before = digest(path) if path.exists() else None
        if before == new.get(name):
            continue
        require(before == old.get(name), 'Live drift during switch in '+name)
        if name in new:
            require(digest(root/name) == new[name], 'Invalid source in '+name)
        plan.append(name)
    for name in plan:
        dest = live/name
        require((digest(dest) if dest.exists() else None) == old.get(name), 'Concurrent change in '+name)
        if name not in new:
            if name.endswith('.html') or not name.startswith('assets/'):
                dest.unlink()
        else:
            atomic(root/name, dest)
            require(digest(dest) == new[name], 'Write failed in '+name)
