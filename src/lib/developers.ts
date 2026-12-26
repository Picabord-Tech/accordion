import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Row } from "@/lib/seed"

/** Everything here is simulated: no request ever leaves the browser. */
export const EVENTS = ["invoice.paid", "invoice.overdue", "deal.created", "deal.won", "ticket.created", "ticket.resolved", "order.confirmed", "customer.created", "bill.approved"]

export interface Hook { id: string; url: string; events: string[]; active: boolean }
export interface Delivery { id: string; hook: string; event: string; status: number; ms: number; attempt: number; at: string }
export interface ApiKey { id: string; name: string; key: string; created: string; revoked: boolean }

export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const HEX = "0123456789abcdef"
/** Deterministic fake token body, so seeded secrets look the same on every visit. */
export const token = (seed: string, n = 24) => Array.from({ length: n }, (_, i) => HEX[hash(`${seed}:${i}`) % 16]).join("")
export const secretOf = (id: string) => `whsec_${token(id, 32)}`
export const flaky = (url: string) => url.includes("staging")
export const mask = (k: string) => `${k.slice(0, 8)}${"•".repeat(12)}${k.slice(-4)}`

const SEED_HOOKS: Hook[] = [
  { id: "wh_1", url: "https://hooks.example-ci.dev/accordion", events: ["invoice.paid", "invoice.overdue"], active: true },
  { id: "wh_2", url: "https://crm-sync.example.com/webhooks/deals", events: ["deal.created", "deal.won"], active: true },
  { id: "wh_3", url: "https://staging.example.com/hooks/support", events: ["ticket.created", "ticket.resolved"], active: true },
]
const mk = (id: string, name: string, created: string, revoked = false): ApiKey => ({ id, name, key: `ak_live_${token(id)}`, created, revoked })
const SEED_KEYS: ApiKey[] = [mk("k1", "Reporting dashboard", "2026-10-02"), mk("k2", "Zapier, read only", "2026-11-14"), mk("k3", "Old billing sync", "2026-03-08", true)]
const SEED_LOG: Delivery[] = [
  { id: "d1", hook: "wh_1", event: "invoice.paid", status: 200, ms: 112, attempt: 1, at: "2026-12-25T16:04:00Z" },
  { id: "d2", hook: "wh_3", event: "ticket.created", status: 503, ms: 2041, attempt: 1, at: "2026-12-25T11:20:00Z" },
  { id: "d3", hook: "wh_3", event: "ticket.created", status: 200, ms: 187, attempt: 2, at: "2026-12-25T11:20:02Z" },
]

export const useDev = create<{
  hooks: Hook[]; keys: ApiKey[]; log: Delivery[]
  addHook: (url: string, events: string[]) => void
  toggleHook: (id: string) => void
  removeHook: (id: string) => void
  push: (d: Delivery) => void
  addKey: (name: string) => ApiKey
  revoke: (id: string) => void
}>()(persist((set, get) => ({
  hooks: SEED_HOOKS, keys: SEED_KEYS, log: SEED_LOG,
  addHook: (url, events) => set((s) => ({ hooks: [...s.hooks, { id: `wh_${Date.now().toString(36)}`, url, events, active: true }] })),
  toggleHook: (id) => set((s) => ({ hooks: s.hooks.map((h) => (h.id === id ? { ...h, active: !h.active } : h)) })),
  removeHook: (id) => set((s) => ({ hooks: s.hooks.filter((h) => h.id !== id) })),
  push: (d) => set((s) => ({ log: [d, ...s.log].slice(0, 30) })),
  addKey: (name) => {
    const id = `k${Date.now().toString(36)}`, k = { id, name, key: `ak_live_${token(id + Math.random())}`, created: new Date().toISOString().slice(0, 10), revoked: false }
    set({ keys: [k, ...get().keys] }); return k
  },
  revoke: (id) => set((s) => ({ keys: s.keys.map((k) => (k.id === id ? { ...k, revoked: true } : k)) })),
}), { name: "accordion-dev" }))

/** Simulated delivery: a flaky endpoint fails once with 503, then succeeds on the retry. Returns a cancel function. */
export function sendTest(hook: Hook, event: string) {
  const { push } = useDev.getState(), id = `d${Date.now().toString(36)}`
  const ms = (n: number) => 60 + (hash(`${hook.id}${event}${n}`) % 240)
  const bad = flaky(hook.url)
  push({ id, hook: hook.id, event, status: bad ? 503 : 200, ms: bad ? 2000 + ms(1) : ms(1), attempt: 1, at: new Date().toISOString() })
  if (!bad) return () => {}
  const t = setTimeout(() => push({ id: id + "r", hook: hook.id, event, status: 200, ms: ms(2), attempt: 2, at: new Date().toISOString() }), 1400)
  return () => clearTimeout(t)
}

const camel = (r: Row) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_(\w)/g, (_, c) => c.toUpperCase()), v]))
export interface Endpoint { method: "GET" | "POST"; path: string; title: string; curl: string; json: string }
const BASE = "https://api.accordion.app"

/** Eight sample endpoints whose responses come straight from the live rows. */
export function apiReference(rows: Record<string, Row[]>): Endpoint[] {
  const get = (table: string, path: string, title: string): Endpoint => {
    const list = rows[table] ?? []
    return { method: "GET", path, title, curl: `curl ${BASE}${path}?limit=2 \\\n  -H "Authorization: Bearer ak_live_••••"`, json: JSON.stringify({ data: list.slice(0, 2).map(camel), total: list.length }, null, 2) }
  }
  const o = rows.orders?.[0] ?? {}
  return [
    get("customers", "/v1/customers", "List customers"), get("invoices", "/v1/invoices", "List invoices"), get("bills", "/v1/bills", "List bills"), get("products", "/v1/products", "List products"),
    get("deals", "/v1/deals", "List deals"), get("tickets", "/v1/tickets", "List tickets"), get("expenses", "/v1/expenses", "List expenses"),
    { method: "POST", path: "/v1/orders", title: "Create an order",
      curl: `curl -X POST ${BASE}/v1/orders \\\n  -H "Authorization: Bearer ak_live_••••" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(camel({ customer: o.customer ?? "", total: o.total ?? 0, status: "Draft" }))}'`,
      json: JSON.stringify({ id: "SO-new", ...camel({ customer: o.customer ?? "", total: o.total ?? 0, status: "Draft" }) }, null, 2) },
  ]
}
