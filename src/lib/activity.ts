import { uid } from "@/lib/utils"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useConfig } from "@/lib/config"
import { SEED, type Row } from "@/lib/seed"
import type { Role } from "@/lib/roles"

export interface ActivityEvent { id: string; at: string; actor: string; verb: string; table: string; rowLabel: string; to?: string; changes?: FieldChange[] }
/** One field edit: what it was and what it became. */
export interface FieldChange { k: string; from: string; to: string }

export const PERSONA: Record<Role, string> = { owner: "Maya Chen", finance: "Hana Kim", sales: "Arjun Rao", operations: "Liam O'Connor" }
export const persona = () => PERSONA[useConfig.getState().role]

/** Per table: screen, singular noun, owning module. */
export const TABLES: Record<string, { to: string; noun: string; mod: string }> = {
  customers: { to: "/crm/customers", noun: "customer", mod: "crm" }, deals: { to: "/crm/deals", noun: "deal", mod: "crm" },
  activities: { to: "/crm/activities", noun: "activity", mod: "crm" }, quotes: { to: "/sales/quotes", noun: "quote", mod: "sales" },
  orders: { to: "/sales/orders", noun: "order", mod: "sales" }, invoices: { to: "/finance/invoices", noun: "invoice", mod: "finance" },
  bills: { to: "/finance/bills", noun: "bill", mod: "finance" }, expenses: { to: "/finance/expenses", noun: "expense", mod: "finance" },
  employees: { to: "/people/directory", noun: "person", mod: "people" }, leave: { to: "/people/leave", noun: "leave request", mod: "people" },
  products: { to: "/inventory/products", noun: "product", mod: "inventory" }, purchase: { to: "/inventory/purchasing", noun: "purchase order", mod: "inventory" },
  projects: { to: "/projects/all", noun: "project", mod: "projects" }, timesheets: { to: "/time/entries", noun: "timesheet", mod: "time" },
  tickets: { to: "/support/tickets", noun: "ticket", mod: "support" }, documents: { to: "/documents/files", noun: "document", mod: "documents" },
  subscriptions: { to: "/saas/subscriptions", noun: "subscription", mod: "saas" }, plans: { to: "/saas/plans", noun: "plan", mod: "saas" },
  retainers: { to: "/services/retainers", noun: "retainer", mod: "services" }, utilisation: { to: "/services/utilisation", noun: "capacity plan", mod: "services" },
  workorders: { to: "/mfg/workorders", noun: "work order", mod: "manufacturing" }, boms: { to: "/mfg/boms", noun: "BOM", mod: "manufacturing" },
  quality: { to: "/mfg/quality", noun: "quality check", mod: "manufacturing" },
}

/** Human label of a record; the same function feeds events and the row panel so they match. */
export const labelOf = (r: Row) => String(r.id ?? r.name ?? r.subject ?? r.sku ?? r.code ?? r.account ?? r.client ?? r.note ?? Object.values(r)[0])

let pending: { verb: string; left: number; at: number } | null = null
/** Workflows call this just before acting: the next `n` data changes fold into one event worded `verb`. */
export const announce = (verb: string, n = 1) => { pending = { verb, left: n, at: Date.now() } }

const mk = (table: string, rowLabel: string, verb: string, actor = persona(), at = new Date().toISOString(), changes?: FieldChange[]): ActivityEvent =>
  ({ id: uid(), at, actor, verb, table, rowLabel, to: TABLES[table]?.to, ...(changes?.length ? { changes } : {}) })

export const useActivity = create<{ events: ActivityEvent[]; push: (e: ActivityEvent) => void }>()(
  persist((set) => ({ events: seedEvents(), push: (e) => set((s) => ({ events: [e, ...s.events].slice(0, 500) })) }), { name: "accordion-activity" }),
)

/** Called by useData actions. */
export function record(table: string, row: Row | undefined, kind: "created" | "edited" | "deleted" | "restored", changes?: FieldChange[]) {
  if (!row) return
  const label = labelOf(row)
  // an announcement that never led to a data change must not word some later, unrelated one
  if (pending && Date.now() - pending.at > 1500) pending = null
  if (pending) {
    const p = pending
    pending = p.left > 1 ? { verb: "", left: p.left - 1, at: p.at } : null
    if (p.verb) useActivity.getState().push(mk(table, label, p.verb, undefined, undefined, changes))
    return
  }
  useActivity.getState().push(mk(table, label, `${kind} ${TABLES[table]?.noun ?? table} ${label}`, undefined, undefined, changes))
}
export const logComment = (table: string, label: string) =>
  useActivity.getState().push(mk(table, label, `commented on ${TABLES[table]?.noun ?? table} ${label}`))

function seedEvents(): ActivityEvent[] {
  const rules: [string, string, (r: Row) => string, (r: Row) => string][] = [
    ["invoices", "Paid", (r) => `marked invoice ${r.id} as paid`, () => "Hana Kim"],
    ["deals", "Won", (r) => `won deal ${r.name}`, (r) => String(r.owner)],
    ["tickets", "Resolved", (r) => `resolved ticket ${r.id}`, (r) => String(r.assignee)],
    ["quotes", "Accepted", (r) => `marked quote ${r.id} as accepted`, (r) => String(r.owner)],
    ["orders", "Fulfilled", (r) => `fulfilled order ${r.id}`, (r) => String(r.owner)],
    ["leave", "Approved", (r) => `approved leave for ${r.who}`, () => "Maya Chen"],
    ["expenses", "Approved", (r) => `approved expense ${r.note}`, () => "Hana Kim"],
    ["workorders", "Done", (r) => `completed work order ${r.id}`, () => "Liam O'Connor"],
    ["purchase", "Received", (r) => `received purchase order ${r.id}`, () => "Liam O'Connor"],
    ["bills", "Paid", (r) => `paid bill ${r.id}`, () => "Hana Kim"],
    ["activities", "Done", (r) => `completed activity ${r.subject}`, (r) => String(r.owner)],
    ["projects", "Done", (r) => `closed project ${r.name}`, (r) => String(r.owner)],
  ]
  const lists = rules.map(([t, st, v, a]) => (SEED[t] ?? []).filter((r) => r.status === st || r.stage === st).map((r) => ({ t, r, v: v(r), a: a(r) })))
  const flat: { t: string; r: Row; v: string; a: string }[] = []
  for (let i = 0; flat.length < 25 && lists.some((l) => i < l.length); i++) lists.forEach((l) => l[i] && flat.push(l[i]))
  const now = Date.now()
  // Deterministic spacing: ~3h apart at first, widening so the feed spans about two weeks.
  const base = flat.slice(0, 25).map((e, i) => mk(e.t, labelOf(e.r), e.v, e.a, new Date(now - (i + 1) * 3.2 * 36e5 - i * i * 36e5 * 0.35).toISOString()))
  return [...base, ...seedHistory(now)].sort((a, b) => b.at.localeCompare(a.at))
}

/** Older field-level edits so the per-field history popovers are populated for a few invoices and deals. */
function seedHistory(now: number): ActivityEvent[] {
  const ev = (days: number, actor: string, table: string, label: string, changes: FieldChange[]) =>
    mk(table, label, `edited ${TABLES[table].noun} ${label}`, actor, new Date(now - days * 864e5).toISOString(), changes)
  const has = (t: string, id: string) => (SEED[t] ?? []).some((r) => labelOf(r) === id)
  return [
    ev(21, "Hana Kim", "invoices", "INV-3304", [{ k: "amount", from: "9500", to: "11000" }]),
    ev(18, "Hana Kim", "invoices", "INV-3304", [{ k: "status", from: "Open", to: "Overdue" }, { k: "due", from: "2026-11-14", to: "2026-11-29" }]),
    ev(9, "Maya Chen", "invoices", "INV-3305", [{ k: "amount", from: "14200", to: "15400" }]),
    ev(6, "Hana Kim", "invoices", "INV-3301", [{ k: "status", from: "Draft", to: "Open" }]),
    ev(12, "Maya Chen", "deals", "Platform rollout", [{ k: "stage", from: "Proposal", to: "Negotiation" }, { k: "value", from: "42000", to: "48000" }]),
    ev(4, "Maya Chen", "deals", "Platform rollout", [{ k: "close", from: "2027-01-31", to: "2027-01-15" }]),
    ev(15, "Sofia Alvarez", "deals", "Expansion, 3 sites", [{ k: "stage", from: "Qualified", to: "Proposal" }]),
    ev(7, "Sofia Alvarez", "deals", "Expansion, 3 sites", [{ k: "stage", from: "Proposal", to: "Negotiation" }, { k: "value", from: "85000", to: "92000" }]),
  ].filter((e) => has(e.table, e.rowLabel))
}

export const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 6e4))
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`
}
