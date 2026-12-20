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
