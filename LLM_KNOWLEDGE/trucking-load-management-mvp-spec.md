# Lumber Load Tracker (Merged into Invoice Creator) — MVP Architecture Spec

**Date:** December 22, 2026  
**Status:** Revised Draft (Integrated into Existing `invoice-creator` App)  
**Target Codebase:** `/Users/wesleymcghee/personal/invoice-creator`

---

## 1. Product Purpose & Integration Strategy

Instead of building a separate standalone app, we are merging the **Lumber Load Tracker** directly into the existing **Invoice Creator** app as new sidebar tabs—following the exact same pattern already used for `/fuel` alongside `/clients`.

Core principles:
- **Lumber Load Tracker, Not a Fleet Manager:** Tracks where lumber loads are going, which hauling company is moving them, and running pay totals.
- **One-and-Done Trip Model:** Every load is a single direct trip from an **origin city** to a **destination city** (e.g., Bloomfield to Neosho). No multi-stop or multi-leg workflows.
- **Company-First Tracking:** Track the **hauling company** taking the load. Driver names are **not required**.
- **Zero Breaking Changes:** Existing `Client`, `PayPeriod`, `Entry`, `FuelEntry`, and `Setting` models and routes stay completely untouched.
- **Zero External API Cost:** City-state autocomplete uses the free, keyless **US Census Bureau Geocoder** backed by a local SQLite `CityCache` table. No Truckstop or DAT load-board adapters in MVP.

---

## 2. Existing App Stack & Conventions to Match

The existing `invoice-creator` codebase already provides everything we need:
- **Framework & UI:** Next.js 15 (`15.3.8`, App Router) + React 19 + TypeScript + Tailwind CSS v4 + `shadcn/ui` (`@base-ui/react`, `lucide-react`, `sonner` toasts, `Geist` font).
- **Database:** Prisma 7 (`@prisma/adapter-libsql` / SQLite — Turso-compatible), generated to `lib/generated/prisma`.
- **Navigation Shell:** Left `NavSidebar` (`components/nav-sidebar.tsx`) with top-level routes (`/clients`, `/fuel`, `/settings`).
- **Data Flow:** Next.js Server Actions (`app/actions/*.ts`) + dialog modals (`components/add-*-dialog.tsx`, `components/edit-*-dialog.tsx`) + optional PDF export (`jspdf` + `jspdf-autotable`).

---

## 3. Prisma Schema Additions (SQLite / libSQL)

Keep existing models (`Client`, `PayPeriod`, `Entry`, `FuelEntry`, `Setting`) intact and add three lightweight models:

### 3.1 `Company`
Normalized directory for both **lumber companies** and **hauling companies** (powers fast dropdowns/filters and clean totals):
- `id`: `String @id @default(cuid())`
- `name`: `String`
- `type`: `String` (`"lumber"` | `"hauling"`)
- `notes`: `String?`
- `createdAt`: `DateTime @default(now())`

### 3.2 `LumberLoad`
Single one-and-done lumber load record:
- `id`: `String @id @default(cuid())`
- `lumberCompanyId`: `String` (FK → `Company`)
- `haulingCompanyId`: `String` (FK → `Company`) — *no driver name required*
- `loadReference`: `String` (load number, ticket/BOL, or short label)
- `originCity`: `String`
- `originState`: `String` (2-letter US state)
- `originLat` / `originLng`: `Float?` (cached from US Census Geocoder)
- `destinationCity`: `String`
- `destinationState`: `String` (2-letter US state)
- `destinationLat` / `destinationLng`: `Float?` (cached from US Census Geocoder)
- `shipDate`: `DateTime` (used for pay-period grouping & sorting)
- `status`: `String @default("open")` (`"open"` | `"assigned"` | `"completed"` | `"canceled"`)
- `payType`: `String @default("pay_period")` (`"pay_period"` | `"variable"`)
- `payAmount`: `Float` (load pay / rate for running totals)
- `lumberPayPeriodId`: `String?` (optional FK → `LumberPayPeriod` when `payType === "pay_period"`)
- `notes`: `String?` (optional freeform notes)
- `createdAt` / `updatedAt`: `DateTime`

### 3.3 `LumberPayPeriod` *(Optional / Recommended)*
Decoupled from `Client`-scoped `PayPeriod` so lumber pay periods don't force a fake `Client` row:
- `id`: `String @id @default(cuid())`
- `label`: `String` (e.g., `"Dec 15 – Dec 28, 2026"`)
- `startDate`: `DateTime`
- `endDate`: `DateTime`
- `status`: `String @default("active")` (`"active"` | `"closed"`)
- `createdAt`: `DateTime @default(now())`

### 3.4 `CityCache`
Local cache for US Census city-state autocomplete:
- `id`: `String @id @default(cuid())`
- `city`: `String`
- `state`: `String`
- `normalizedKey`: `String @unique` (e.g., `"bloomfield|mo"`)
- `lat`: `Float?`
- `lng`: `Float?`
- `createdAt`: `DateTime @default(now())`

---

## 4. Navigation & UI Architecture (New Tabs in `NavSidebar`)

Add two clean top-level tabs to `components/nav-sidebar.tsx` alongside existing **Clients**, **Fuel**, and **Settings**:

### Tab 1: **Lumber Loads** (`/loads`)
- **Top Running Totals Bar (3 Summary Cards):**
  1. **Pay-Period Running Total** (filterable by active/selected pay period)
  2. **Variable Pay Running Total**
  3. **Combined Running Total** (with load count)
- **Filter & Search Row:** Filter by Lumber Company, Hauling Company, Pay Period, Status, or search by Load / City.
- **Loads Table (`shadcn/ui` `Table`):** Columns for **Lumber Company**, **Load**, **Route (`Origin City, ST → Destination City, ST`)**, **Hauling Company**, **Date**, **Pay (`$amount` + Pay Period / Variable badge)**, **Status**, and row actions (Edit / Delete).
- **Quick Add / Edit Load Dialog (`add-load-dialog.tsx` / `edit-load-dialog.tsx`):** Single-step modal—Lumber Company picker (with inline quick-create), Load reference, Origin City/State autocomplete, Destination City/State autocomplete, Hauling Company picker (no driver field), Ship Date, Pay Type (`Pay Period` vs `Variable`), Pay Amount, and Status.
- **Optional PDF Export:** Reuse the app's existing `jspdf` + `jspdf-autotable` pattern for exporting a pay-period lumber load summary.

### Tab 2: **Companies & Pay Periods** (`/loads/companies` or `/companies`)
- Simple two-section management view:
  - **Lumber Companies & Hauling Companies** list (add/edit/archive companies, plus quick load count & total pay per company).
  - **Lumber Pay Periods** list (create/close pay-period date windows).

---

## 5. Server Actions & Geocoding Flow

Match the existing `app/actions/*.ts` pattern:
- `app/actions/loads.ts` — CRUD for `LumberLoad` + running total aggregation queries.
- `app/actions/companies.ts` — CRUD for `Company` (`lumber` / `hauling`).
- `app/actions/lumber-pay-periods.ts` — Create/close `LumberPayPeriod`.
- `app/api/cities/route.ts` (or server action) — City-state autocomplete endpoint:
  1. Query local `CityCache` first (instant, offline-friendly).
  2. On cache miss, query the free [US Census Bureau Geocoding Services API](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html), store the normalized `city`, `state`, `lat`, `lng` in `CityCache`, and return matches.

---

## 6. Explicitly Out of Scope for MVP
- Driver management, driver rosters, or required driver names.
- Multi-stop / multi-leg trip sequences.
- Truckstop.com and DAT load-board API adapters (and web scraping).
- Changing or migrating existing `Client` / `PayPeriod` / `Entry` / `FuelEntry` workflows.
