# Backups and staging

GitHub Actions no longer creates backups. The instructions below apply only if you already have a compatible encrypted archive and its offline age identity.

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
