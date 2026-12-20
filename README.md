# GYMOS · Fitness Business Operating System

India-first subscription software for gym operators. Working brand. Phase 01 provides a local application shell and development tools. Product features remain scheduled for later phases.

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

Open http://localhost:3000. The placeholder requires no credentials or running database. Stop the dev server before building. For optional local Supabase use Docker and the pinned CLI.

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

Use .env.staging.example as a checklist for a separate staging environment. Set APP_ENV=staging, an HTTPS application origin, the dedicated project's URL and publishable key, and a separately controlled STAGING_SUPABASE_REF. Verify the project identity with its administrator. Validation checks format and URL/reference agreement only. Preview builds require staging. APP_ENV=production and Vercel production are blocked in this phase. NODE_ENV=production alone selects an optimized local build. No remote project is provisioned or linked.
