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
