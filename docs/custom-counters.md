# Custom counters

Dashboard: enter a label, press Enter or +. Up to five counters per account, game and counter ID; names are 1–10 uppercase ASCII letters/digits/spaces/hyphens, unique and not reserved. Rename preserves identity and count. Delete asks for confirmation when nonzero. Reset summary/all clears values without deleting names. OBS displays positive custom counters alongside presets; full headers use a two-row grid when more than three are visible.

Storage: optional `scores.customCounters` array (`{id,label,value}`); no new collection, index or migration. Existing documents without this field behave as empty. Read model uses flat `custom:<id>:<label>` keys; legacy snapshots cannot overwrite custom definitions. Custom mutations use the authenticated, revision-CAS, idempotent mutation endpoint and existing client queue. Structural edits are not added to undo history; numeric edits are. On a rejected concurrent custom action, the dashboard reports the rejection and refreshes from the server. Character/equipment histories and aggregate character counts exclude custom counters.

Deployment: back up MongoDB, deploy backend and frontend together, and refresh dashboard/OBS sources. Before rolling back, drain pending mutations. Old versions do not understand custom counter operations. Database backup export preserves the optional field as part of the complete score record.

Tests: run `node --test backend/src/modules/counters/customCounters.test.mjs frontend/src/features/dashboard/customCounters.test.mjs frontend/src/features/obs/tests/obsPulls.test.mjs frontend/src/features/obs/tests/giCompactLayout.test.mjs frontend/src/features/obs/tests/compactColumnGeometry.test.mjs` plus full build/lint/typecheck and browser tests in the normal installed environment.
