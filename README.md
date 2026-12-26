# Accordion

A modular ERP / CRM **front-end demo** for startups. Pick your industry and the modules you want, and the sidebar, dashboard, vocabulary and look reshape around that choice. Everything runs in the browser on seed data: there is no backend, and nothing leaves your machine.

Design language: Chalk & Graphite, shared with Spotter (gym management) and Stockline (warehouse management).

## Run it

```sh
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # type-check + production build into dist/
pnpm lint
```

The first visit opens a setup wizard (industry, modules, look, dashboard). **Settings → Reset demo** starts over.

Embedding on a static host with no rewrites (for example under `/demos/accordion/`): build with hash routes, `VITE_HASH_ROUTER=1 pnpm exec vite build --base=/demos/accordion/`.

## What is in it

- **Modules:** CRM, Sales, Finance, People, Inventory, Projects, Time tracking, Support, Documents; industry packs for SaaS, Services and Manufacturing; a Startup pack (runway, cap table, fundraising, investor update, hiring plan); and custom modules you design in the Builder.
- **Industry vocabulary:** one switch changes Customers/Accounts/Clients, Deals/Opportunities/Proposals/RFQs, and so on across every screen.
- **Workspaces for people:** roles (Owner, Finance, Sales, Operations), saved and pinnable views, board and table modes, CSV import/export, comments with @mentions, activity feed and per-field history.
- **Workflows:** quote → order → invoice → paid, with undo; automations written as plain sentences that actually run, with a run history.
- **Numbers that explain themselves:** click a KPI for why it is what it is, with the rows behind it.
- **Today inbox:** exceptions with proposed actions shown as before/after diffs that need a human click, and an agent log with revert.
- **Ask:** type a question, get a generated screen. *Simulated:* questions are matched to prepared answers; the renderer is real (see `docs/ARCHITECTURE.md`).
- **Also:** calendar, approvals, cash and pipeline forecasts, Customer 360, printable documents, currency and tax, import hub (QuickBooks/Xero/Sheets/Stripe samples), email-in bill parsing, developer webhooks and API docs, keyboard shortcuts, field app, offline PWA, phone and tablet layouts.

## Honest limits

Seed data only. The "AI", integrations, email-in, webhooks and prices are simulated or fictional and labelled as demos. The demo date is fixed at 2026-12-26. Not tested on real devices or with assistive technology beyond basic checks. No automated test suite.

## Stack

Vite, React 19, TypeScript, Tailwind 4, shadcn/Radix, React Router 8, Zustand (persisted to `localStorage`, keys start with `accordion-`), Recharts, cmdk, Phosphor icons, Zod.

## Layout

```
src/
  modules/     registry (modules, screens), dashboard widgets, extension points
  pages/       screens (hubs/ = module overviews, startup/ = startup pack)
  components/  shell, tables and forms (kit.tsx), viz primitives, ui/ (shadcn)
  lib/         stores, seed data, formatting, workflows, automations, generative-UI specs
docs/          architecture notes
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how to add a module, a widget or a route.
