# GYMOS · Fitness Business Operating System

India-first subscription software for gym operators. Working brand. The root shows a synthetic design preview. Verified owners can register a gym locally through the accounts host.

Start with [instructions](AGENTS.md), [execution plan](PLANS.md), [status](docs/PROGRESS.md) and [phase gates](docs/ROADMAP.md).

- Product and sales — [PRD](docs/PRD.md), [business model](docs/BUSINESS_MODEL.md), [workflows](docs/BUSINESS_LOGIC.md)
- Engineering — [architecture](docs/ARCHITECTURE.md), [schema](docs/DATABASE.md), [relationships](docs/ERD.md), [API](docs/API_SPECIFICATION.md)
- Experience — [routes](docs/ROUTES.md), [design system](docs/DESIGN_SYSTEM.md)
- Trust — [permissions](docs/RBAC.md), [security](docs/SECURITY.md), [payments](docs/PAYMENTS.md)
- Delivery — [testing](docs/TESTING.md), [deployment](docs/DEPLOYMENT.md)

All behavior is proposed until implemented and verified. Render Mermaid blocks in a compatible Markdown viewer.

## Local setup

Use Node 24.20.0 from .node-version with Corepack. Run from this directory. Corepack reads the pnpm version from package.json. If pnpm shims are already enabled, plain pnpm works too.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open http://localhost:3000. The preview requires no credentials or running database. Stop the dev server before building. For optional local Supabase use Docker and the pinned CLI.

```sh
corepack pnpm db:start
corepack pnpm db:stop
```

Use only the isolated local gymos stack. Ports 55320–55329 must be available. No business migrations or seeds exist yet. Keep CLI output private. Copy .env.example to .env.local only if overriding defaults. Leave the optional public key blank until needed. Never use a secret key in browser configuration.

## Verification

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium --only-shell
corepack pnpm test:e2e
```

On a fresh Linux runner install Chromium system dependencies first (CI uses --with-deps). Smoke tests launch the production build on 127.0.0.1:3417. The workflow runs on pull requests and pushes to main without deployment access.

## Staging boundary

Use .env.staging.example as a checklist for a separate staging environment. Set APP_ENV=staging, an HTTPS application origin, the dedicated project's URL and publishable key, and a separately controlled STAGING_SUPABASE_REF. Verify the project identity with its administrator. Validation checks format and URL/reference agreement only. Preview builds require staging. APP_ENV=production remains blocked. The Vercel production build command explicitly sets APP_ENV=demo and statically exports only the synthetic dashboard via demo.tsx entries. Do not configure database secrets for this demo. NODE_ENV=production alone selects an optimized local build. No remote project is provisioned or linked.

## Local access and gym registration

The root remains a public synthetic design preview. Login uses separate accounts, gym and platform hosts. No default account is seeded.

With Docker, Node, Corepack and Python 3 installed, use the following steps on an isolated development machine. Keep local Supabase ports private.

```sh
corepack pnpm db:start
corepack pnpm exec supabase migration up --local
python3 scripts/local_auth.py
corepack pnpm dev
```

The one-time helper provisions the local gymos_runtime login and writes a mode 0600 .env.local only if neither password nor file exists. Keep this file private. Existing installations should preserve their configuration and use an independently provisioned runtime login. The restricted role is the only allowed application DB login. Never set its URL to the migration connection.

Open http://admin.localhost:3000/login for the platform gate. For gyms use http://{verified-slug}.localhost:3000/login after a domain has been provisioned. No permanent gym data is seeded. See [test instructions](docs/TESTING.md) for ephemeral local fixtures.

### Register a local gym

After the setup above, open http://accounts.localhost:3000/signup. Use a fictional address and a unique development password. Open http://127.0.0.1:55324 for the local confirmation email. Enter the six-digit code, sign in and enroll a TOTP authenticator. Save the gym details, select a trial plan, then choose a colour and optional logo. Resume via the accounts host if interrupted. A registered gym has an independent sign-in cookie. Use the generated subdomain for branch access.

Existing Phase 03 installations need the new migrations and a restart of the local Supabase stack to load the confirmation template. Preserve the existing .env.local. No remote service is configured by this setup.

### Member directory

On the registered gym subdomain sign in through /login, then select **Open members**. The private directory is at /desk/members. The synthetic root demo still uses temporary records. Directory users need a live trial and a staff grant in the selected branch.

Owners can export the current results as CSV or XLSX. Search for a non-existent member and export the empty result for a header-only template. Use one sheet and these columns in order.

| member_no | name | phone | status |
|---|---|---|---|
| M-1001 | Sample Member | 9876543210 | active |

Member numbers are permanent and unique within a gym. Use text cells for identifiers and international phones. CSV exports prefix these fields with an apostrophe to protect spreadsheet users. Use the preview to resolve duplicate numbers and review shared phones. Upload at most 1,000 new rows or 1 MiB. Confirm within 15 minutes. No batch updates or partial imports. Archive and restore from the status filter. An active directory record does not confer attendance or a purchased membership.
