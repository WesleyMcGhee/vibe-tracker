# Project Overview — Invoice Creator

## What It Does

A personal invoicing tool for a transportation/rideshare operator. The owner services multiple clients, tracks daily rides (riders per shift), extras charges, and fuel costs, then generates printable PDF invoices per pay period.

Core workflow:
1. Create a **Client** with a per-rider rate (e.g. $10/rider).
2. Create a **Pay Period** for that client (1 week, 2 weeks, or 1 month).
3. Add daily **Entries** to the pay period — date, shift (AM/PM), rider count, extras, notes.
4. **Export a PDF invoice** from the pay period: totals are calculated as `(riders × rate) + extras` per day.
5. **Archive** the pay period when done; it stays accessible for records.
6. Separately, log **Fuel Entries** (gallons + cost) on the `/fuel` page for expense tracking.
7. Configure **business info** (name, address, phone, email) via `/settings` — this info populates PDF headers.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React Server Components + Server Actions) |
| UI | shadcn/ui components + Tailwind CSS v4 |
| Database | SQLite via libSQL (`@libsql/client` + `@prisma/adapter-libsql`) |
| ORM | Prisma 7 (generated client output at `lib/generated/prisma/`) |
| PDF generation | jsPDF + jspdf-autotable (client-side, lazy-imported) |
| Toasts | Sonner |
| Icons | Lucide React |
| Node requirement | >=22 |

> **Prisma note:** The client is generated to a non-default location (`lib/generated/prisma/`). Import from `@/lib/prisma` — not directly from `@prisma/client`.

> **Next.js note:** This project uses Next.js 15 which has breaking changes from earlier versions. Before writing any Next.js-specific code, read `node_modules/next/dist/docs/`.

---

## Data Models (`prisma/schema.prisma`)

```
Client
  id, name, rate (Float — $ per rider), createdAt
  → has many PayPeriods

PayPeriod
  id, clientId, startDate, endDate, status ("active" | "archived"), createdAt
  → belongs to Client
  → has many Entries

Entry
  id, payPeriodId, date, riders (Int), shift (AM/PM string), extras (Float), notes?, createdAt
  → belongs to PayPeriod

FuelEntry
  id, date, gallons (Float), cost (Float), notes?, createdAt

Setting
  id, key (unique), value
  Keys in use: businessName, businessAddress, businessPhone, businessEmail
```

Invoice formula per entry: `(riders × client.rate) + extras = dayTotal`

---

## File & Directory Structure

```
/
├── app/                         # Next.js App Router pages & API routes
│   ├── layout.tsx               # Root layout (nav sidebar, toaster)
│   ├── page.tsx                 # Home/dashboard
│   ├── globals.css              # Tailwind base styles
│   ├── favicon.ico
│   │
│   ├── clients/
│   │   ├── page.tsx             # Client list page
│   │   └── [id]/
│   │       ├── page.tsx         # Client detail — lists pay periods
│   │       ├── settings/page.tsx  # Edit client name + rate; delete client
│   │       └── pay-periods/
│   │           ├── new/page.tsx   # Create new pay period form
│   │           └── [periodId]/page.tsx  # Pay period detail — entry table + PDF export
│   │
│   ├── fuel/page.tsx            # Fuel expense log
│   ├── settings/page.tsx        # Global business settings (used in PDF header)
│   │
│   └── api/
│       └── clients/[id]/route.ts  # REST endpoint (GET client by id)
│
├── app/actions/                 # Next.js Server Actions ("use server")
│   ├── clients.ts               # createClient, updateClient, deleteClient
│   ├── entries.ts               # createEntry, updateEntry, deleteEntry
│   ├── fuel.ts                  # createFuelEntry, deleteFuelEntry
│   ├── pay-periods.ts           # createPayPeriod, archivePayPeriod, activatePayPeriod, deletePayPeriod
│   └── settings.ts              # saveSettings, upsertSetting, getSettings
│
├── components/                  # Reusable UI components
│   ├── nav-sidebar.tsx          # Left navigation sidebar
│   ├── add-entry-dialog.tsx     # Dialog to add/edit an entry row
│   ├── add-fuel-dialog.tsx      # Dialog to log fuel
│   ├── create-client-dialog.tsx # Dialog to create a client
│   ├── client-kebab-menu.tsx    # 3-dot menu on client cards
│   ├── delete-entry-button.tsx  # Calls deleteEntry server action
│   ├── delete-fuel-button.tsx   # Calls deleteFuelEntry server action
│   ├── export-pdf-button.tsx    # Client-side PDF generation (jsPDF)
│   ├── pay-period-actions.tsx   # Archive/activate/delete a pay period
│   ├── client-settings-form.tsx # Edit/delete form for the client settings page
│   ├── rate-input.tsx           # Numeric rate input with $ formatting
│   ├── rider-picker.tsx         # Numeric picker for rider count
│   └── ui/                     # shadcn primitives (badge, button, card, dialog, etc.)
│
├── lib/
│   ├── prisma.ts                # Prisma client singleton (import this everywhere)
│   ├── utils.ts                 # cn() utility (clsx + tailwind-merge)
│   └── generated/prisma/        # Auto-generated Prisma client — DO NOT edit manually
│
├── prisma/
│   ├── schema.prisma            # Source of truth for DB schema
│   └── migrations/              # SQL migration history
│
├── e2e/                         # Playwright baseline tests (own local database)
│
├── LLM_KNOWLEDGE/               # Context docs for AI assistants
├── CLAUDE.md / AGENTS.md        # AI coding instructions
├── prisma.config.ts             # Prisma adapter config (libSQL)
├── next.config.ts               # Next.js config
└── .env                         # DATABASE_URL (not committed)
```

---

## Key Patterns to Know

### Server Actions
All mutations go through `app/actions/*.ts` files marked `"use server"`. Pages and components call these directly — no API layer needed for mutations. After each mutation, `revalidatePath()` refreshes the relevant cached pages.

### No useEffect
`useEffect` is banned by lint. Load data in Server Components, derive values during render, and handle user actions in event handlers.

### Database Access
Always import Prisma from `@/lib/prisma`, not from the generated path directly:
```ts
import { prisma } from "@/lib/prisma";
```

### PDF Export
PDF generation is entirely client-side in `components/export-pdf-button.tsx`. jsPDF and jspdf-autotable are lazy-imported inside the click handler to avoid SSR issues. The PDF header pulls from the `Setting` model (business info). Invoice totals: `(riders × rate) + extras` per row, summed at the bottom.

### Pay Period Status
Pay periods have a `status` field: `"active"` or `"archived"`. Active periods show on the client detail page; archived ones are kept for history. Both states can be toggled via `pay-period-actions.tsx`.

### Settings
Global settings (businessName, businessAddress, businessPhone, businessEmail) are stored as key/value rows in the `Setting` table. They are fetched server-side and passed as a `Record<string, string>` to the PDF export button.

---

## Local Dev Setup

```bash
# Install deps (also runs prisma generate via postinstall)
npm install

# Run migrations on local SQLite
npx prisma migrate dev

# Start dev server
npm run dev
```

The SQLite database file is at `prisma/dev.db` (also symlinked/copied to `dev.db` at root). The `DATABASE_URL` is read from `.env`.
