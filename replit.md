# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Application

**Wig Wholesale Inventory Management App** — A full-stack app for managing wig wholesale inventory.

### Features
- **Dashboard**: Summary stats (total wigs, available/assigned/sold/returned, sellers, revenue, cost, profit) with charts (purple/brown palette)
- **Inventory**: Add wigs; search/filter by style, color, size, status; view and delete
- **Sellers**: Add sellers; search by name/phone/email; view and delete
- **Assignments**: Assign available wigs to sellers; mark as sold or returned; delete. Filters by status/color/size/seller
- **Pending Shipments**: Shows only "pending" assignments. Features: checkboxes, print shipping label, "Dispatch" button (→ dispatched), address toggle (work/home), bulk "Group for Courier" modal grouped by ZIP
- **Dispatched**: Tracks all "dispatched" packages in transit. Per row: UPS tracking (number, "Track on UPS" link, "Check Status" auto-marks received) or Courier/Uber tracking (name, contact, phone link, custom URL). "Received" button manually marks as assigned. Auto-marks via UPS API when package is delivered (requires UPS_CLIENT_ID + UPS_CLIENT_SECRET)
- **Courier Modal**: Groups pending shipments by ZIP code, shows stop list per area, phone-call links, print dispatch sheet
- **Barcode Scan**: Scan wig barcodes
- **Reorder Center**: Manage reorders
- **My Order**: Purchase order flow

### Assignment Status Flow
```
pending → dispatched → assigned (active in DB) → sold / returned
```
- New assignments default to `pending` (Supabase DB)
- Click "Dispatch" → `dispatched` (package in transit)
- QR scan delivery or UPS auto-check → `active` in DB (API: `assigned`)
- Tracking data stored in local PostgreSQL `shipment_tracking` table (keyed by assignment_id)
- UPS auto-check requires `UPS_CLIENT_ID` + `UPS_CLIENT_SECRET` env vars (OAuth2)

### Artifact
- Frontend: `artifacts/wig-inventory` (React + Vite at `/`)
- Backend: `artifacts/api-server` (Express at `/api`)

### API Routes
- `GET/POST /api/wigs`, `DELETE /api/wigs/:id`
- `GET/POST /api/sellers`, `DELETE /api/sellers/:id`
- `GET/POST /api/assignments`, `PATCH /api/assignments/:id/status`, `DELETE /api/assignments/:id`
- `GET /api/assignments/:id/deliver` — QR delivery confirmation (marks dispatched → active)
- `GET /api/dashboard/stats`
- `GET /api/tracking` — all tracking records
- `GET /api/tracking/:assignmentId` — tracking for one assignment
- `PUT /api/tracking/:assignmentId` — upsert tracking info (UPS # or courier details)
- `POST /api/tracking/:assignmentId/check` — check UPS delivery status + auto-mark received

### DB Schema
- `wigs` table: id, style, color, size, cost_price, selling_price, status (available/assigned/sold/returned), created_at
- `sellers` table: id, name, contact_info, created_at
- `assignments` table: id, wig_id, seller_id, status (assigned/sold/returned), assigned_at, updated_at

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
