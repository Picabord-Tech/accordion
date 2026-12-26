import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Col } from "@/components/kit"
import type { Row } from "@/lib/seed"

export type Op = "is" | "not" | "has" | "gt" | "lt" | "btw"
/** `v` may be "@column" to compare against another column of the same row (used by "Below reorder"). */
export interface Cond { k: string; op: Op; v: string; v2?: string }
export type Mode = "table" | "board"
export interface View { id: string; screen: string; path: string; name: string; q: string; f: string; filters: Cond[]; sort: { k: string; dir: 1 | -1 } | null; mode: Mode; pinned?: boolean }

const NUMERIC = ["money", "num", "bar", "level"]
export const opsFor = (c: Col): { op: Op; label: string }[] =>
  NUMERIC.includes(c.kind ?? "") ? [{ op: "is", label: "is" }, { op: "gt", label: ">" }, { op: "lt", label: "<" }, { op: "btw", label: "between" }]
  : c.kind === "date" ? [{ op: "is", label: "on" }, { op: "gt", label: "after" }, { op: "lt", label: "before" }, { op: "btw", label: "between" }]
  : [{ op: "is", label: "is" }, { op: "not", label: "is not" }, { op: "has", label: "contains" }]
export const opLabel = (c: Col, op: Op) => opsFor(c).find((o) => o.op === op)?.label ?? op

export function matches(r: Row, c: Cond, cols: Col[]) {
  const col = cols.find((x) => x.k === c.k)
  if (!col) return true
  const num = NUMERIC.includes(col.kind ?? "")
  const norm = (x: unknown) => (num ? Number(x) : String(x).toLowerCase())
  const ref = (x: string) => (x.startsWith("@") && x.slice(1) in r ? r[x.slice(1)] : x)
  const a = norm(r[c.k]), b = norm(ref(c.v))
  switch (c.op) {
    case "is": return a === b
    case "not": return a !== b
    case "has": return String(a).includes(String(b))
    case "gt": return a > b
    case "lt": return a < b
    case "btw": return c.v2 ? a >= b && a <= norm(c.v2) : a >= b
  }
}

const v = (screen: string, path: string, name: string, filters: Cond[], extra: Partial<View> = {}): View =>
  ({ id: `seed-${screen}-${name.toLowerCase().replace(/\W+/g, "-")}`, screen, path, name, q: "", f: "All", filters, sort: null, mode: "table", ...extra })
const SEEDS: View[] = [
  v("invoices", "/finance/invoices", "Overdue", [{ k: "status", op: "is", v: "Overdue" }], { sort: { k: "due", dir: 1 } }),
  v("invoices", "/finance/invoices", "Drafts to send", [{ k: "status", op: "is", v: "Draft" }]),
  v("products", "/inventory/products", "Below reorder", [{ k: "stock", op: "lt", v: "@reorder" }]),
  v("tickets", "/support/tickets", "Urgent", [{ k: "priority", op: "is", v: "Urgent" }]),
  v("expenses", "/finance/expenses", "Pending approval", [{ k: "status", op: "is", v: "Pending" }]),
  v("quotes", "/sales/quotes", "Awaiting reply", [{ k: "status", op: "is", v: "Sent" }]),
  v("customers", "/crm/customers", "At risk", [{ k: "status", op: "is", v: "At risk" }]),
]

export const useViews = create<{
  views: View[]; modes: Record<string, Mode>
  save: (x: View) => void; patch: (id: string, p: Partial<View>) => void; remove: (id: string) => void; setMode: (screen: string, m: Mode) => void
}>()(persist((set) => ({
  views: SEEDS, modes: {},
  save: (x) => set((s) => ({ views: [...s.views, x] })),
  patch: (id, p) => set((s) => ({ views: s.views.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
  remove: (id) => set((s) => ({ views: s.views.filter((x) => x.id !== id) })),
  setMode: (screen, m) => set((s) => ({ modes: { ...s.modes, [screen]: m } })),
}), { name: "accordion-views" }))
