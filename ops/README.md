# TradeCity releases on onerun

## Verify and promote

Use Node 24, Python 3.10 or newer and the three lockfiles. Run `bash ops/verify.sh` with root, server and commerce dependencies installed. This runs local tests, commerce type checking, recovery drills and a production build. GitHub verification also builds the two Docker images and has no access to production.

For a release, run `bash ops/deliver.sh deploy CURRENT_RELEASE_DIRECTORY_NAME` from the reviewed, committed checkout. Substitute the **currently live** release directory name containing required.sha. The tool builds from a fresh Git archive and tests it before shipping files through SSH. Production configuration stays on the server. No secrets go into CI. Only use for backwards-compatible, additive migrations. Review any changes to infrastructure, persistent data, proxy configuration, removed HTML pages or container settings separately. This procedure assumes the existing three-worker, single-host deployment with the shared static bind mount and the preview-named commerce stack. Rehearse on an isolated copy before first production use.

The operator script checks live files against the previous manifest and rejects drift, builds versioned images, verifies the backup archive listings, saves changed web files and checks occupancy twice before stopping the room server. Schedule a quiet window. A join can still race the last check. The API and room server restart briefly. On an ordinary failed switch it attempts to restore the old services and files. Inspect results after any interruption. Never delete the previous images, Compose files or room container until the rollback window closes.

From the new release directory on onerun, run `python3 -B ops/release.py check`. Confirm the public landing page and game entry, Studio, two clients in the same room and a sandbox order. To roll back the last completed release when idle, run `python3 -B ops/release.py rollback` in that directory. The tool checks container IDs, keeps previous and new hashed assets and preserves new orders. If players joined or state drifted, stop and review before retrying. Automatic recovery after process death or power loss is not guaranteed.

## Backups and monitoring

The room health check fails at 500 queued results or any recorded delivery loss or storage errors. Inspect Studio → System, the room service log, writable space and the private commerce route. A restart resets the error counters. Keep queued files intact during recovery.

### Optional remote mirror

Install restic and provision an encrypted off-host repository separately. Store the recovery password independently. Install `mirror.py` next to `web.py` and install `tradecity-mirror.service` alongside the updated backup unit. Only after checking the destination, create root-only `/etc/tradecity/mirror.env` with `RESTIC_REPOSITORY`, `RESTIC_PASSWORD_FILE` and the chosen backend credentials. Point the password setting at an absolute, root-only file. Reload systemd. The successful backup triggers the mirror. Without the environment file the mirror is skipped.

Only the latest completed UTC archive under 30 hours old is eligible. The mirror checks both file hashes and sends only the dump, uploads archive and manifest. It never initializes or prunes a repository. Monitor both services independently. Verify a remote restore in an isolated environment before relying on the copy.

### Local schedule

Run `python3 -B ops/release.py backup` on the host. Private archives appear under /opt/tradecity/backups. A directory starting with .pending is incomplete. The remote service user needs access to Docker. To schedule, install release.py and web.py under /opt/tradecity/ops, copy the four unit files to /etc/systemd/system and run `systemctl daemon-reload` followed by `systemctl enable --now tradecity-backup.timer tradecity-health.timer` after reviewing available space. These units are opt-in. Watch failures in journald and connect them to your alert provider. Deployments, rollbacks and backups share an exclusive lock. There is no outbound paging configured.

Backups contain private data. Transfer verified copies to encrypted storage outside onerun, set a retention policy and check disk usage. No backup is automatically deleted. Database and uploads are captured in sequence. Room logs, host settings, secrets and active games are outside this backup. Keep independent host backups. Never restore over a running database.

For a restore drill copy a completed archive to an isolated host with PostgreSQL tooling matching the source. Verify `sha256sum -c SHA256SUMS`. Create an empty scratch database, then run `pg_restore --exit-on-error --no-owner --no-acl -d tradecity_restore_drill database.dump` on that isolated host. Extract uploads into an empty scratch directory. Check migration counts, recent order totals and sampled media in a sandbox with email, webhooks and live payments disabled. Compare to the backup timestamp. A successful archive listing alone does not prove data recovery.

## Admission

Set ROOMS_MAX_PLAYERS and ROOMS_QUEUE_LIMIT in the room service environment. Defaults are 1000 occupied connections per node and 200 waiting connections. Set the queue to zero to decline excess joins immediately. Waiting clients have no game session. A place expires after five minutes and a released seat is reserved for twelve seconds. Older clients receive HTTP 503 when full. Each room still has its own capacity. Regional nodes have independent limits.

Run `node server/capacity-check.mjs` for repeatable, local-only measurements. Review Studio System and Rooms for queue depth, rejection, lag and snapshot drops. Track growth against measured capacity, especially before enabling large custom rooms.

### Isolated recovery rehearsal on onerun

The installed timers run a local health check every minute and an on-host backup daily between 03:10 and 03:20 UTC. Use `systemctl list-timers tradecity-health.timer tradecity-backup.timer` for the current schedule and `journalctl -u tradecity-health.service -u tradecity-backup.service` to inspect failures. A successful local health check alone cannot detect a public routing outage.

From `/opt/tradecity/ops`, run `bash restore-drill.sh YYYYMMDD-HHMMSS-ffffff` with the directory name of a completed backup. The script checks digests, starts an isolated disposable database using the installed image, restores the dump, counts migrations, orders and visits, and checks for a nonempty file for each media record. It never connects to the running database. The 512 MiB database and 128 MiB upload scratch limits are for the current small dataset. Move larger rehearsals to a suitably sized isolated host. Keep the off-host backup and alerting steps above on the operations checklist.
