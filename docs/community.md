# Community features

## Adding a game

Use the disabled demo entry in [the shared registry](../shared/games/ids.js) as a template. Copy the entry with a unique lowercase ID and aliases, a label, an existing OBS preset, theme overrides, and an equipment label. Leave the template disabled. Use authorized logos and backgrounds under frontend/public/games/<id>. Store portraits and equipment under <id>/characters and <id>/equipment in the configured bucket, then import the character records and select the roster.

The preset supplies colors, rarity formatting, elements and OBS artwork. Only reuse a preset where the artwork is appropriate and licensed. New rules, mechanics or a bespoke overlay require code. The generic configuration assumes standard and limited pools, one signature item and the existing counter model.

1. Enable the new entry in a staging checkout. Run npm run games:sync -- --dry-run with MONGODB_URI and MONGODB_DB for staging. Review custom validators manually if there is no top-level game enum.
2. Back up the database. Run npm run games:sync -- --apply GachaCounter_staging to append missing IDs to existing character and score enums. This requires collMod. It preserves other rules and existing IDs.
3. Verify catalog images, roster, a pull, undo, reset, profile, export and OBS. Rebuild both frontend and backend from the same registry. Repeat the reviewed steps with the intended production settings before enabling writes.

## Language resources

The source messages are Vietnamese. Add resource entries in frontend/src/shared/i18n/resources. Preserve the number and order of {} placeholders. Supply a locale and a native name in language.js. The language query parameter overrides the saved browser setting. Missing translations fall back to English, then Vietnamese. Do not translate user-entered names.

## Account and rights requests

Open the account menu and choose Account. GET /api/account/export returns the signed-in account’s JSON. DELETE /api/account requires authentication, the current password, the matching username and an explicit DELETE confirmation. Transfer administrator control before removing the last control account. Only records tied to a stable account ID can be exported or removed automatically. Investigate historical username-only rows manually without disclosing data to a recycled username.

Before restoring an old backup, reconcile account deletions that occurred after the snapshot in an isolated environment. Do not republish removed assets or deleted accounts. The site offers public privacy, terms and takedown pages under /privacy, /terms and /takedown. Check the contact mailbox, verify the sender's authority, remove affected links and files, request cache invalidation and reply with the decision. Keep only necessary correspondence. Confirm provider retention, service configuration and local legal obligations before release.

Support is voluntary and handled outside the application. No payment form, payment status tracking or in-app purchase is involved.
