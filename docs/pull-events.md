# Pull history and OBS updates

## Migration

Use a replica set or sharded MongoDB deployment with transactions. Stop old writers during the cutover. Export a verified backup first. Set MONGODB_URI and MONGODB_DB explicitly. Rehearse with an isolated copy before changing production.

```sh
npm run migrate:pull-events -- --dry-run
npm run migrate:pull-events -- --apply GachaCounter_staging
npm run migrate:pull-events -- --dry-run
```

The apply argument must match the configured database. The dry run verifies replay order and checks for duplicate scopes. Apply creates indexes, then converts one score per transaction. Repeating the operation skips converted scores. Expect zero remaining candidates. Start only the new server after conversion. New writes can also convert an individual old score before its first mutation. Do not run old and new writers together. To roll back, stop writes and restore the pre-migration snapshot and matching server version together. Reconcile any subsequent pulls before reopening writes.

## Data and API

Scores retain their counters and revision. The history field required by Atlas holds only `{source: "pull_events"}`. A write commits the score revision, optional event and optional receipt together. The event key is userId, game, counterId, revision and sequence. Use revision and sequence for ordering. Within a pool, adjacent identical legacy entries are represented by one delta. Historical timestamps are unknown and stored as null. Import time is recorded separately. No cross-pool timing can be inferred from the old arrays.

- A pull carries an entity such as `character:hero`, its pool, signed effective delta and timestamp. A negative delta removes the latest matching pulls from the reconstructed history.
- A selection clears only the listed entities. A reset ends the previous history. Snapshot replacement appends a reset and the supplied history. Summary-only changes do not create pulls.
- For time-based counts, use positive deltas on kind=pull. Include negative deltas for net changes. Exclude imports, snapshots and reset markers from historical time buckets.
- The authenticated GET `/api/counters/events?game=gi&counterId=default&limit=100` reads only the signed-in account. Follow `next` as the URL-encoded `before` parameter until null. The page size is 1–500. Unconverted histories require migration before export.
- Mutation receipts use a scoped unique index and a 30-day TTL. MongoDB removes expired documents asynchronously. An ID can be applied again after TTL deletion. The dashboard receives up to 5,000 recent IDs for offline reconciliation. OBS receives none.
- Version 5 management backups include both collections. Restoring a pre-event backup clears both and preserves the old history for subsequent migration.

## OBS

An owner-scoped overlay opens GET `/api/obs/events?game=gi&owner=...`. A single shared MongoDB change stream signals when the client should reload the existing state endpoint. The SSE response contains no scores or receipts. Allow unbuffered streaming through the proxy. Without a stream the normal polling loop remains active. A missing first signal for 10 seconds or missing heartbeats for 40 seconds triggers fallback. The client retries SSE after 30 seconds. Run `npm run test:mongo` with MONGOD_BINARY pointing to a local mongod to test migration, duplicate requests, event export, backup and live SSE.
