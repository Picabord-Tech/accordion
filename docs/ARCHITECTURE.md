# Architecture

All data is seeded and held in browser stores. There is no network code.

## Data

- `src/lib/seed.ts` holds every table (`SEED`) and the 12-month series (`SERIES`). Every figure shown in the UI must be derived from these rows; do not hard-code numbers in components. `trend(history, now)` ends a series in the live value so sparklines and figures agree.
- `src/lib/data.ts` (`useData`) is the live copy: `add`, `update`, `remove`, `insertAt`. Every change is recorded in the activity log and can trigger automations.
- Persisted stores use `localStorage` keys starting with `accordion-`. Reset demo clears them all (`resetDemo` in `src/lib/shortcuts.ts`).

## Modules and screens

`src/modules/registry.tsx` lists modules (`MODULES`) and their screens. A screen is either a generic **list screen** (a `ListSpec`: columns, filter column, KPI function, optional row `actions`) rendered by `ListScreen` in `src/components/kit.tsx`, or a custom `page` component. Search, sorting, saved views, board mode, import/export, the create form, the detail panel and bulk actions all come from the `ListSpec`.

Read modules through `getModules()` / `useModules()`, not `MODULES`: custom modules from the Builder are merged in.

To add a module: add an entry to the registry, its tables to `seed.ts`, optionally widgets to `src/modules/widgets.tsx` and a preset in `src/lib/config.ts`.

## Extension points

`src/modules/extras.tsx`: `EXTRA_ROUTES` (inside the shell), `EXTRA_STANDALONE` (no shell: print, field app), `EXTRA_NAV` (sidebar and Ctrl+K entries, with optional `badge`, `module`, `owner`).

## Vocabulary and roles

- `src/lib/terms.ts`: strings use tokens such as `{Customers}` or `{deal}`; `useT()` resolves them for the chosen industry.
- `src/lib/roles.ts`: which modules each role sees (`visibleModules`).

## Generative UI (simulated)

`src/lib/genui.ts` defines a closed JSON vocabulary (KPIs, tables, bars, notes, explainers, proposals) validated with Zod. `GenView` renders it with the app's own components over live data. In this demo the specs are canned and matched to phrases; a real model would only need to produce the same JSON. Anything that changes data goes through the Today/proposal review flow and needs a human click.

## Responsive behaviour

Phones under 640px: bottom tab bar and drawer, rows as cards. 640-1023px: icon rail. 1024px and up: full sidebar. Touch sizing uses `pointer-coarse:` variants.
