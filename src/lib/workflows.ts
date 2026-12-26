import { toast } from "sonner"
import { useData } from "@/lib/data"
import { useConfig } from "@/lib/config"
import { announce, labelOf } from "@/lib/activity"
import { useLedger } from "@/lib/ledger"
import { nextId } from "@/components/create-dialog"
import { money } from "@/lib/format"
import type { Row } from "@/lib/seed"
import type { ListSpec } from "@/components/kit"

type Actions = NonNullable<ListSpec["actions"]>
const on = (m: string) => useConfig.getState().modules.includes(m)
const rows = (k: string) => useData.getState().rows[k]
const next = (k: string, f = "id") => nextId(rows(k).map((r) => String(r[f])))
const today = () => new Date().toISOString().slice(0, 10)
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
const undoable = (msg: string, undo: () => void) => toast.success(msg, { action: { label: "Undo", onClick: undo } })

/** Set status on a row; Undo restores the previous one. `extra` runs on apply, `revert` on undo. */
const setStatus = (row: Row, ctx: Parameters<Actions>[1], status: string, msg: string, extra?: () => () => void) => {
  const prev = row.status
  announce(`marked ${labelOf(row)} as ${status.toLowerCase()}`)
  ctx.update({ status })
  const rev = extra?.()
  undoable(msg, () => { rev?.(); ctx.update({ status: prev }) })
}
/** Add a row; Undo removes it again (by document number or reference). */
const create = (key: string, row: Row, msg: string) => {
  useData.getState().add(key, row)
  undoable(msg, () => { const i = rows(key).findIndex((r) => r === row); if (i >= 0) useData.getState().remove(key, i) })
}
const act = (label: string, run: () => void) => ({ label, run })
const when = (row: Row, ...s: string[]) => s.includes(String(row.status))

export const createQuote = (deal: Row) => {
  const q: Row = { id: next("quotes"), customer: deal.customer, total: deal.value, valid: inDays(30), status: "Draft", owner: deal.owner, ref: String(deal.name) }
  create("quotes", q, `Quote ${q.id} created for ${deal.customer}`)
}
/** Call after a deal lands in Won. */
export const offerQuote = (deal: Row) => {
  if (rows("quotes").some((q) => q.ref === deal.name && q.status === "Draft")) return // an automation already drafted it
  if (on("sales")) toast.success(`Deal won: ${deal.name}`, { action: { label: "Create quote", onClick: () => createQuote(deal) } })
}

export const quoteActions: Actions = (r, c) => [
  ...(when(r, "Draft", "Sent") ? [act("Mark accepted", () => setStatus(r, c, "Accepted", `${r.id} accepted`))] : []),
  ...(when(r, "Draft", "Sent", "Accepted") && on("sales") && !rows("orders").some((o) => o.ref === r.id) ? [act("Convert to {order}", () => {
    const o: Row = { id: next("orders"), customer: r.customer, total: r.total, date: today(), status: "Pending", owner: r.owner, ref: String(r.id) }
    const prev = r.status
    announce(`converted ${r.id} to an order`, 2)
    c.update({ status: "Accepted" })
    useData.getState().add("orders", o)
    undoable(`${o.id} created from ${r.id}`, () => {
      c.update({ status: prev })
      const i = rows("orders").findIndex((x) => x.id === o.id)
      if (i >= 0) useData.getState().remove("orders", i)
    })
  })] : []),
]

export const orderActions: Actions = (r, c) => [
  ...(when(r, "Pending", "Confirmed") ? [act("Mark fulfilled", () => setStatus(r, c, "Fulfilled", `${r.id} fulfilled`))] : []),
  ...(on("finance") && !rows("invoices").some((i) => i.ref === r.id) ? [act("Create invoice", () => {
    const inv: Row = { id: next("invoices"), customer: r.customer, amount: r.total, issued: today(), due: inDays(30), status: "Draft", ref: String(r.id) }
    useData.getState().add("invoices", inv)
    undoable(`${inv.id} created for ${r.id}`, () => { const i = rows("invoices").findIndex((x) => x.id === inv.id); if (i >= 0) useData.getState().remove("invoices", i) })
  })] : []),
]

export const invoiceActions: Actions = (r, c) => [
  ...(when(r, "Draft") ? [act("Send", () => setStatus(r, c, "Open", `${r.id} sent`))] : []),
  ...(when(r, "Open", "Overdue") ? [act("Mark paid", () => {
    const n = Number(r.amount)
    useLedger.getState().add(n)
    setStatus(r, c, "Paid", `${r.id} paid, ${money(n)} added to cash`, () => () => useLedger.getState().add(-n))
  })] : []),
]

const approve: Actions = (r, c) =>
  when(r, "Pending") ? [act("Approve", () => setStatus(r, c, "Approved", "Approved")), act("Reject", () => setStatus(r, c, "Rejected", "Rejected"))] : []
export const expenseActions = approve, leaveActions = approve
export const ticketActions: Actions = (r, c) => when(r, "Open", "In progress") ? [act("Resolve", () => setStatus(r, c, "Resolved", `${r.id} resolved`))] : []
export const workOrderActions: Actions = (r, c) => when(r, "Scheduled", "In progress", "Delayed") ? [act("Mark done", () => setStatus(r, c, "Done", `${r.id} done`))] : []
export const purchaseActions: Actions = (r, c) =>
  when(r, "Draft") ? [act("Place order", () => setStatus(r, c, "Ordered", `${r.id} ordered`))]
  : when(r, "Ordered", "In transit") ? [act("Mark received", () => setStatus(r, c, "Received", `${r.id} received`))] : []
