# Installation and deployment

## Prerequisites

Use Node.js 22.12+ (CI and Render use Node 22), npm, Git, a reachable MongoDB instance, and mongosh. Do not reuse production credentials or data for development.

```bash
git clone https://github.com/entering5824/character-counter.git
cd character-counter
npm ci
```

## Environment

Create a root `.env` (never commit it):

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=GachaCounter
SESSION_SECRET=replace-with-a-unique-random-secret
PORT=8787
```

Generate a random session secret locally:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

For optional image storage, consult the [Render configuration](../render.yaml) and [asset target configuration](../backend/src/modules/assets/target.mjs). Public image settings include `VITE_ASSET_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_BUCKET`. The current destination uses `SUPABASE_URL`, `SUPABASE_BUCKET=gachaCharacterCounter`, and server-only `SUPABASE_SECRET_KEY`. Never place a secret in a `VITE_` variable or enable a storage cutover without reviewing the migration and backups.

## MongoDB and first account

Connect mongosh to the configured database and create the required collections if they do not already exist:

```javascript
use GachaCounter
db.createCollection('users')
db.createCollection('characters')
db.createCollection('scores')
```

Runtime creates additional security state and indexes as required. A fresh database is empty; the character catalog and appropriately licensed images need to be populated separately through the administration workflow. Operations using transactions require a MongoDB deployment that supports transactions (e.g. a replica set).

Create or update an admin account:

```text
npm run user:set -- <username> <password> admin
```

Replace placeholders with your own values. Use role `user` for ordinary accounts. The command changes credentials and revokes existing sessions for the named account. Passwords passed on the command line may be visible in shell history or process listings; use a trusted local environment.

## Development

```bash
npm run dev
```

Frontend: http://localhost:5173; backend: http://localhost:8787. Run `npm run dev:web` and `npm run dev:api` separately if needed. If the API port changes, set `VITE_DEV_API_TARGET` accordingly.

## Production

```bash
npm run build
npm start
```

Express serves the built frontend and API on `PORT`. The [Render manifest](../render.yaml) configures build, startup and `/ready` health check. Review TLS, proxy trust, sessions, registration and Turnstile settings in [runtime configuration](../backend/src/start.mjs) before opening a deployment to the public. Test using staging and isolated credentials; verify backups and recovery before migration.

See [security](../SECURITY.md) and [testing](testing.md).
