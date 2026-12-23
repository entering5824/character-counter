# Testing and validation

Use Node 22 and run `npm ci` first. Never point integration or migration tests at production data.

| Command | Purpose |
| --- | --- |
| `npm test` | Architecture, unit, integration, contract, lint, type check and build |
| `npm run check` | Full validation including preview build, E2E, browser and smoke tests |
| `npm run lint:files` | Reject tracked local configuration, backups and sensitive file types |
| `npm run test:visual` | Production-build overlay visual checks |
| `npm run test:fidelity` | Overlay fidelity checks |

Install Chromium for Playwright when running browser checks:

```bash
npx playwright install chromium
npm run check
```

Review the [CI workflow](../.github/workflows/validate.yml) and [package scripts](../package.json) for authoritative commands and platform-specific dependencies. Keep test database configuration isolated; verify the target before running any data-writing test or migration.

Pull request titles follow Conventional Commits, e.g. `docs(readme): improve product overview`.

Unit and integration runs produce unit.lcov and integration.lcov. GitHub Actions publishes both in the coverage artifact. See [backup and staging](recovery.md) for the isolated restore drill.

## Error reporting and public reads

Set VITE_SENTRY_DSN to the browser project's public DSN before building and SENTRY_DSN to the API project's DSN when starting Node. Both are optional. Leave either empty to disable that client. Never put a Sentry auth token in a VITE_ variable. Rebuild after changing the browser DSN.

React error boundaries, uncaught browser errors, rejected Error objects and Express errors with status 500 or higher use sanitized events. Filter by runtime (web, obs or api), area and source. API events can include method, http_status and an allowlisted error_code. Fixed diagnostic labels replace raw messages. RENDER_GIT_COMMIT sets the release at build time for Vite and at startup for Node. Builds without a valid commit are labeled local.

The filter drops user data, raw URLs, request contents, source lines, local variables and breadcrumbs. No replay or performance tracing is configured. Configure IP scrubbing on the receiving project as well. The browser sends directly to the DSN host. Minified stack positions are retained without source map uploads.

Run npm run test:telemetry to build a separate browser bundle under node_modules/.cache and intercept the SDK request locally. The integration suite uses a temporary loopback receiver for Node.

TanStack Query owns only public stats and public profiles. Stats stay fresh for 30 seconds. Profile keys include both owner and game and expire on unmount. Transient fetch failures and 5xx responses get one retry. Private counters, writes and OBS streams keep their existing synchronization paths.

## Screenshot comparisons

Build the site and run npm run test:regression with Playwright Chromium on Windows. CI uses the Windows visual job for these OS-specific images. The Linux smoke suite runs the functional tests. The fixtures contain no real accounts. The 20 images cover landing, login, public stats and dashboard at 390 and 1366 pixels, plus three layouts for each of four games.

Review expected, actual and diff images under test-results before accepting a design change. To update only the intended cases, run npm run test:smoke -- visual.spec.mjs --grep "login at 1366" --update-snapshots=changed and review the PNG diff. Rerun without the update flag.

The separate legacy test:visual and test:fidelity scripts require private QA_ROSTER, QA_STORAGE, QA_WEAPONS and reference artwork (QA_ART). They are independent of the checked-in Playwright snapshots.
