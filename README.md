# Bakery Management System (BMS)

Full-stack TypeScript monorepo for internal bakery operations: ingredient & FIFO lot inventory, recipes (BOM) & costing, daily bake production batches, counter POS, pre-orders, and role-based staff access.

## Tech Stack
- **Web (`apps/web`):** Vite, React, TypeScript, Tailwind CSS, TanStack Query, React Router
- **API (`apps/api`):** NestJS, TypeScript, Prisma ORM, JWT + RBAC
- **Shared (`packages/shared`):** Shared enums, unit conversions, currency formatters, Zod
- **Database:** PostgreSQL 18

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment (`apps/api/.env`):**
   Copy `apps/api/.env.example` to `apps/api/.env` and set your PostgreSQL credentials in `DATABASE_URL`:
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/bms_dev?schema=public"
   JWT_SECRET="change-this-dev-secret-in-production"
   JWT_EXPIRES_IN="12h"
   PORT=3001
   WEB_ORIGIN="http://localhost:5173"
   ```

3. **Create the `bms_dev` database (if not created yet), run migrations & seed:**
   ```bash
   npm run db:generate
   npm run db:migrate --workspace=@bms/api
   npm run db:seed
   ```

4. **Start API & Web dev servers:**
   ```bash
   npm run dev
   ```
   - Web app: `http://localhost:5173`
   - API: `http://localhost:3001/api`

## Seeded Development Accounts
Password for all seeded dev accounts: `bakery123`
- `admin@bakery.local` (`ADMIN`)
- `baker@bakery.local` (`BAKER`)
- `cashier@bakery.local` (`CASHIER`)

## Build & Test
```bash
npm run build
npm test
```

## Deployment (Render — all-in-one)

The monorepo deploys as a **single Render web service**: the NestJS API serves the built React SPA from the same origin, backed by a managed PostgreSQL database. This sidesteps the "two/three apps" split seen on Vercel/Netlify, where a long-lived Nest server + Prisma/Postgres connection pool doesn't fit the serverless model.

`render.yaml` is a Render Blueprint that provisions both resources:
- a **PostgreSQL** database (`bestie-db`)
- the **web service** (`bestie`): builds with `npm ci --include=dev && npm run build:prod`, then starts with `npm run deploy:start` (applies `prisma migrate deploy`, then boots the API which also serves `apps/web/dist`).

### Deploy steps
1. Push the repository to GitHub (branch `main`).
2. In Render: **New → Blueprint**, select the repo — Render reads `render.yaml` and creates the database + service.
3. `JWT_SECRET` is auto-generated and `DATABASE_URL` is wired from the database. Adjust region/plan as needed.
4. After the first successful deploy, seed the initial data once from the Render **Shell**:
   ```bash
   npm run db:seed
   ```

Production env vars: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT` (injected by Render). `WEB_ORIGIN` falls back to `RENDER_EXTERNAL_URL`, so no extra CORS config is needed.

> The build command uses `npm ci --include=dev` on purpose: Render sets `NODE_ENV=production`, which makes `npm ci` skip devDependencies — but the build needs the toolchain (nest CLI, TypeScript, Vite, Prisma).
