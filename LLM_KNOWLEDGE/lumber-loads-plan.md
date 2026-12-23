# Lumber loads: build plan

Status: approved 2026-12-23. Canceled loads stay out of all totals, and the PDF export (PR 5) is in scope.
Spec: `LLM_KNOWLEDGE/trucking-load-management-mvp-spec.md`. Where they differ, this plan wins.

Goal: track lumber loads, their hauling companies and running pay totals inside invoice-creator, without changing the existing client, pay period or fuel features.

## Changes from the spec

| Spec | Plan | Why |
|---|---|---|
| Census Geocoder for city autocomplete | Census Gazetteer place list, checked in as a trimmed data file | The geocoder matches street addresses. "Bloomfield, MO" and "Neosho, MO" both returned zero matches on 2026-12-23. Both are in the 2025 Gazetteer (32,350 places). |
| `CityCache`, `originLat/Lng`, `destinationLat/Lng` | Dropped | Nothing in the MVP shows a map or distance. |
| `haulingCompanyId` required | Nullable | An `open` load has no hauler yet. |
| `payType` plus optional pay period | Dropped `payType`. A load with a pay period is pay-period pay; a load without one is variable pay. | Two fields could contradict each other. |
| `payAmount Float` | `payCents Int` | Exact totals. |
| Archive companies, but no field for it | `Company.archivedAt DateTime?` | Archived companies leave the pickers but keep their history. |
| `/loads/companies` or `/companies` | `/companies` | The sidebar matches by prefix, so `/loads/companies` would highlight both tabs. |
| Totals rule unstated | Canceled loads are excluded from every total | |

## Data model

- `Company`: id, name, type (`lumber` or `hauling`), notes?, archivedAt?, createdAt. Unique on (type, name).
- `LumberPayPeriod`: id, label, startDate, endDate, status (`active` or `closed`), createdAt.
- `LumberLoad`: id, lumberCompanyId, haulingCompanyId?, loadReference, originCity, originState, destinationCity, destinationState, shipDate, status (`open`, `assigned`, `completed`, `canceled`), payCents, lumberPayPeriodId?, notes?, createdAt, updatedAt.
- Foreign keys use `onDelete: Restrict`, so deleting a company or period can't erase loads.
- Validation, in the server action: `assigned` and `completed` need a hauler. `open` must not have one.

## Rules for every PR

- Follow the current lint rules, not the old code. `components/edit-entry-dialog.tsx` and `app/fuel/page.tsx` show the layout, but contain patterns lint now bans.
- Return error strings from actions, show them with `toast.error`, format dates with `timeZone: "UTC"`, validate `FormData`, no `useEffect`.
- `.env` points at the live remote database. Never run `next dev`, `next start` or a Prisma database command with it. Use the Playwright setup, which builds its own database.
- Gate: `npx tsc --noEmit` passes, `npm run lint` reports no more than the existing 78 errors and none in new files, `npm run test:e2e` passes.
- Perf checks: skipped. These are small lists with no performance target.

## PRs, in landing order

### PR 1: Companies and pay periods
Depends on: nothing.
Files: `prisma/schema.prisma`, one new migration, `lib/format.ts`, `app/actions/companies.ts`, `app/actions/lumber-pay-periods.ts`, `app/companies/{page,loading}.tsx`, one company dialog, one period dialog, `components/nav-sidebar.tsx`, `e2e/companies.spec.ts`.
- [x] Add all three models and the migration.
- [x] Add, edit and archive companies. Create and close pay periods.
- [x] Test: create both company types, reject a duplicate name, archive one, create and close a period.

### PR 2: Loads and running totals
Depends on: PR 1.
Files: `app/actions/loads.ts`, `app/loads/{page,loading}.tsx`, one `load-dialog.tsx` for add and edit, `delete-load-button.tsx`, `components/nav-sidebar.tsx`, `app/companies/page.tsx`, `e2e/loads.spec.ts`.
- [x] Loads table, add/edit/delete, inline company creation. City is a plain text field and state is a picker.
- [x] Three total cards: pay period, variable, combined with load count.
- [x] Load count and total pay per company on `/companies`.
- [x] Test: Bloomfield, MO to Neosho, MO appears as one route. Totals are exact for $0.10 + $0.20, change after an edit, and exclude a canceled load. An assigned load without a hauler is rejected.

### PR 3: Filters and search
Depends on: PR 2. Independent of PR 4.
Files: `app/loads/page.tsx`, `components/load-filters.tsx`, `e2e/loads-filters.spec.ts`.
- [ ] Filter by lumber company, hauler, period and status, and search load or city. State lives in the URL.
- [ ] Cards total the filtered loads.
- [ ] Test: each filter changes both rows and totals, and survives a reload.

### PR 4: City autocomplete
Depends on: PR 2. Independent of PR 3.
Files: `scripts/build-cities.mjs`, generated city data file, `app/api/cities/route.ts`, `components/city-input.tsx`, `components/load-dialog.tsx`, `e2e/cities.spec.ts`.
- [ ] Script turns the Gazetteer file into city and state pairs. The app makes no outside calls.
- [ ] Suggestions fill city and state. Unlisted towns can still be typed.
- [ ] Test: "Bloomf" offers Bloomfield, MO, picking it fills both fields, and an unlisted town saves.

### PR 5: Pay period PDF
Depends on: PR 3.
- [ ] Export one pay period's loads with a total. Leave the invoice PDF alone.

## Token-efficient workflow

1. The main session (Opus 5.6) plans, owns every step and launches every agent. Execution agents run on Sonnet 5.6, or Haiku for mechanical work.
   Execution agents never launch agents. One that needs help stops and reports what it needs, and the main session decides and launches it.
   One fresh agent per PR. PRs 3 and 4 may run in parallel in separate worktrees. No competing versions or review panels.
2. Its brief is short: this file's path, the PR number, and at most three reference files. It does not explore the repo or reread the spec.
3. Tests do the checking. Command output is cut to failures only.
4. The agent returns at most 15 lines: files changed, gate results, anything unresolved.
5. The main session reads the diff, not the full files. A failed gate gets one fresh fix attempt with only the failing output. A second failure comes back to the main session.
6. One independent review each for PR 1 (database) and PR 2 (money). PRs 3 and 4 rely on tests and the main session's diff review.
7. Stop after each PR for approval to merge.

## Live database

Generate the migration by comparing the old and new schema files, without connecting to a database. It only adds tables. Apply it to the live database before deploying PR 1, after a backup and explicit approval.
