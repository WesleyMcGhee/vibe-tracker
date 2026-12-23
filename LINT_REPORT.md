# Lint report

Generated 2026-12-22 with `npm run lint` (ESLint 9.39.4, config in `eslint.config.mjs`).

**78 errors, 0 warnings, in 20 of the 64 files linted.** `tsc --noEmit` passes.

The first run found 90. Removing `useEffect` from `rate-input.tsx` and the client settings page cleared 12.

## Fix first: user-visible bugs

### 1. Dates show a day early in US timezones (19)

Dates are saved as UTC midnight but formatted in the local timezone. With the timezone set to Chicago, `2026-06-15` displays as `6/14/2026`. The PDF is generated in the browser, so **exported invoices carry the wrong dates** for US users. Server-rendered pages depend on the server's timezone.

Fix: pass `{ timeZone: "UTC" }`, ideally through one shared `formatDate` helper.

| File | Lines |
|---|---|
| `components/export-pdf-button.tsx` | 63 (x2), 84, 117 (x2) |
| `app/clients/[id]/pay-periods/[periodId]/page.tsx` | 63 (x2), 68 (x2), 112, 166 |
| `app/clients/[id]/page.tsx` | 73, 74, 105, 106 |
| `app/fuel/page.tsx` | 63, 98 |
| `app/page.tsx` | 97, 98 |

### 2. Failed saves and deletes look like they worked (11)

Server actions return an error string on failure, and the callers below ignore it. Dialogs close as if the save worked.

Fix: `const error = await action(...); if (error) { toast.error(error); return; }`

| File | Lines |
|---|---|
| `components/pay-period-actions.tsx` | 33, 41, 52 |
| `app/clients/[id]/pay-periods/new/page.tsx` | 29 |
| `components/add-entry-dialog.tsx` | 35 |
| `components/add-fuel-dialog.tsx` | 18 |
| `components/client-kebab-menu.tsx` | 39 |
| `components/create-client-dialog.tsx` | 19 |
| `components/delete-entry-button.tsx` | 24 |
| `components/delete-fuel-button.tsx` | 21 |
| `components/edit-entry-dialog.tsx` | 62 |

`app/actions/settings.ts:28` has the related problem (1): `saveSettings` returns nothing on failure, so the caller can't tell.

### 3. The default date is tomorrow during the evening (3)

`new Date().toISOString().split("T")[0]` is the UTC date. At 7pm in Chicago on June 15 it gives June 16.

- `components/add-entry-dialog.tsx:62`
- `components/add-fuel-dialog.tsx:41`
- `app/clients/[id]/pay-periods/new/page.tsx:25`

### 4. An unknown pay period duration is accepted (1)

The `switch` at `app/actions/pay-periods.ts:17` has no `default`, so an unexpected duration creates a period that ends on the day it starts.

### 5. A failed PDF export shows nothing (1)

`components/export-pdf-button.tsx:125`: `handleExport` has `try/finally` but no `catch`, so the spinner stops with no message.

## Fix next: validation

| Problem | Count | Where |
|---|---|---|
| `formData.get(...) as string` hides missing values and files | 21 | `entries.ts` 8, 9, 10, 11, 12, 38, 39, 40, 41, 42; `clients.ts` 9, 10, 23, 24; `fuel.ts` 8, 9, 10, 11; `pay-periods.ts` 9, 10; `settings.ts` 22 |
| Invalid input throws instead of returning an error | 5 | `clients.ts` 12, 26; `entries.ts` 14; `fuel.ts` 13; `pay-periods.ts` 12 |
| Global `isNaN` instead of `Number.isNaN` | 5 | `clients.ts` 12, 26; `entries.ts` 14; `fuel.ts` 13 (x2) |
| `parseInt` without a radix | 2 | `entries.ts` 9, 39 |

All of these files are in `app/actions/`. A small parsing helper per form would clear most of them.

## Fix later: accessibility and structure

| Problem | Count | Where |
|---|---|---|
| Icon-only button without `aria-label` | 5 | `client-kebab-menu.tsx` 25; `delete-entry-button.tsx` 18; `delete-fuel-button.tsx` 16; `edit-entry-dialog.tsx` 71; `pay-period-actions.tsx` 26 |
| Mobile menu backdrop is a clickable `div` with no keyboard support | 2 | `nav-sidebar.tsx` 65 |
| `NavLinks` is defined inside `NavSidebar`, so it remounts on every render | 1 | `nav-sidebar.tsx` 24 |
| `as unknown as` cast to read `lastAutoTable` | 1 | `export-pdf-button.tsx` 112 |

All of these files are in `components/`.

## Found while reading, not caught by lint

- **The dashboard goes stale in production, and the client list can too.** The build prerenders `/` and `/clients` as static pages. No action revalidates `/`, and entry and pay period changes don't revalidate `/clients`, so its totals can stay out of date. The dashboard case is reproduced by a known-failure test in `e2e/app.spec.ts`; the client list case is from reading the code.
- **There is no authentication.** Anyone who can reach the deployed URL can read and change the data, unless access is restricted at the host.
- **`updateEntry` skips the validation that `createEntry` does.**
- **Entries and fuel records are deleted without confirmation**, unlike clients and pay periods.
- **Currency formatting and the totals calculation are duplicated** across pages and the PDF export. Some totals skip rounding, so values like `$12.299999999999999` are possible.
