# Accordion

Modular ERP front-end demo (seed data only, no backend). Chalk & Graphite design language from muscleUp / wareMan.

    pnpm install && pnpm dev

First run opens a setup wizard: industry (drives terminology), modules, look, dashboard template.
Everything is driven by `src/modules/registry.tsx` (modules and screens) and `src/modules/widgets.tsx` (dashboard widgets).
To add a module, add one entry to `MODULES`; add its seed rows to `src/lib/seed.ts`.
