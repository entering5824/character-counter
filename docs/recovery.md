# Backups and staging

## Daily recovery check

After merging to main, configure the GitHub environment `backup` with deployments restricted to main. Supply these secrets before the first run.

| Secret | Purpose |
| --- | --- |
| BACKUP_MONGODB_URI | Read-only MongoDB URI for GachaCounter with snapshot, listCollections and listIndexes access |
| BACKUP_SUPABASE_URL | HTTPS project origin. The environment secret takes precedence over the repository variable. |
| BACKUP_STORAGE_KEY | Server credential for listing and reading gachaCharacterCounter, restricted to read access where possible |
| BACKUP_AGE_RECIPIENT | Public age recipient generated offline with age-keygen |

Keep the age identity offline with a recovery copy. Never commit it or store it with the artifact. Allow database access only from an approved runner network. Run the workflow manually on main and verify both the artifact and the drill before relying on the schedule.

At 19:17 UTC daily the workflow snapshots users, characters, scores and, after [event migration](pull-events.md), pull_events and mutation_receipts, including password hashes, indexes, collection options and referenced images. It also copies the full bucket. Only the encrypted tar archive is uploaded, with fourteen days of retention. Monitor artifact quota and failed runs. The drill compares the downloaded ciphertext and tests a separate round trip with a disposable key. See [operations](operations.md). It does not test recovery of the offline identity.

## Recovery rehearsal

In a private directory on an isolated machine with age, MongoDB, Node 22 and a checkout with npm ci installed, decrypt a downloaded artifact with the offline identity. Run these commands from the checkout with absolute paths to the private files. Start a disposable MongoDB listening on loopback port 27017 first.

```sh
umask 077
age -d -i "$IDENTITY" -o "$PRIVATE/backup.tar" "$PRIVATE/backup.tar.age"
tar -xf "$PRIVATE/backup.tar" -C "$PRIVATE"
npm run verify:storage-backup -- "$PRIVATE/storage"
npm run restore:drill -- "$PRIVATE/data" 27017
```

The drill creates a random test database, checks image digests, recreates collections and indexes, compares canonical document digests and drops its temporary database. Destroy the disposable service and private plaintext workspace after use. A failed run requires investigation before any production restore.

## Staging

Use a clean checkout without a production .env. Copy .env.example to .env.staging.local and set APP_ENV=staging, MONGODB_DB=GachaCounter_staging and SUPABASE_BUCKET=gachaCharacterCounter-staging. Supply a distinct session secret and credentials scoped to staging. Keep registration disabled and leave ASSET_CUTOVER unset for read-only operations. The staging bucket is private and intended for authenticated migration and backup checks. Public image URLs will not render from it.

```sh
node --env-file=.env.staging.local scripts/ops/doctor.mjs
node --env-file=.env.staging.local scripts/ops/audit-storage.mjs
node --env-file=.env.staging.local backend/src/bootstrap.mjs
```

Use synthetic fixtures for persistent staging. Keep production credentials and user records out of it. Rehearse changes there, compare counts and checksums and run the isolated drill before a production migration.
