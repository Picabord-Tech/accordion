import type { Row } from "@/lib/seed"
import { PERSONA } from "@/lib/activity"
import { date, money } from "@/lib/format"
import { nextId } from "@/components/create-dialog"

/** The demo "today"; the seed is dated around it. */
export const TODAY = "2026-12-26"
const DAY = 864e5
const ago = (s: string) => Math.round((Date.parse(TODAY) - Date.parse(s)) / DAY)
const plus = (n: number) => new Date(Date.parse(TODAY) + n * DAY).toISOString().slice(0, 10)

export type Severity = "critical" | "warning" | "info"
/** One concrete change. Rows to update are found by `match` (field, value) at apply time. */
export type Change =
  | { op: "update"; table: string; match: [string, string]; label: string; before: Row; after: Row }
  | { op: "add"; table: string; label: string; row: Row }
export interface Draft { to: string; subject: string; body: string }
export interface Proposal {
  id: string; kind: string; mod: string; severity: Severity
  title: string; why: string; verb: string
  changes: Change[]; draft?: Draft
}

export const KINDS: Record<string, string> = {
  "invoice-overdue": "Overdue invoices", "invoice-draft": "Draft invoices", "quote-expiring": "Expiring quotes", "deal-late": "Deals past close date",
  "deal-stalled": "Stalled deals", reorder: "Low stock", "ticket-urgent": "Urgent tickets", "expense-pending": "Pending expenses",
  "sub-pastdue": "Past-due subscriptions", "wo-delayed": "Delayed work orders",
}

/** Proposals ranked critical first, then by id for a stable order. */
export function detect(D: Record<string, Row[]>, mods: string[]): Proposal[] {
  const out: Proposal[] = []
  const has = (m: string) => mods.includes(m)
  const R = (k: string) => D[k] ?? []
  const contact = (name: string) => R("customers").find((c) => c.name === name)
  const upd = (table: string, r: Row, field: string, label: string, after: Row): Change => ({ op: "update", table, match: [field, String(r[field])], label, before: Object.fromEntries(Object.keys(after).map((k) => [k, r[k]])), after })
  const activity = (subject: string, customer: string, owner: string, status = "Open", due = TODAY, kind = "Email"): Change =>
    ({ op: "add", table: "activities", label: "activity", row: { subject, kind, customer, owner, due, status } })
  const mail = (c: string, subject: string, body: string): Draft => ({ to: String(contact(c)?.email ?? ""), subject, body: `Hi ${String(contact(c)?.contact ?? c).split(" ")[0]},\n\n${body}\n\nBest regards,\nAccounts team` })
  const me = Object.values(PERSONA)

  if (has("finance")) {
    for (const r of R("invoices")) {
      const late = ago(String(r.due))
      if (r.status === "Overdue") out.push({
        id: `invoice-overdue:${r.id}`, kind: "invoice-overdue", mod: "finance", severity: late > 30 ? "critical" : "warning",
        title: `Send a payment reminder to ${r.customer}`, why: `${r.id} for ${money(Number(r.amount))} was due ${date(String(r.due))}, ${late} days ago.`, verb: `sent a payment reminder for ${r.id}`,
        draft: mail(String(r.customer), `Payment reminder: invoice ${r.id}`, `A quick reminder that invoice ${r.id} for ${money(Number(r.amount))}, issued ${date(String(r.issued))}, was due on ${date(String(r.due))} and is now ${late} days overdue.\nCould you let us know when payment will be made, or if anything is holding it up?`),
        changes: [activity(`Payment reminder emailed: ${r.id}`, String(r.customer), me[1], "Done")],
      })
      if (r.status === "Draft" && ago(String(r.issued)) > 3) out.push({
        id: `invoice-draft:${r.id}`, kind: "invoice-draft", mod: "finance", severity: "info",
        title: `Send draft invoice ${r.id}`, why: `Drafted ${ago(String(r.issued))} days ago for ${money(Number(r.amount))} and still not sent to ${r.customer}.`, verb: `sent invoice ${r.id}`,
        changes: [upd("invoices", r, "id", `invoice ${r.id}`, { status: "Open" })],
      })
    }
    for (const r of R("expenses")) if (r.status === "Pending" && ago(String(r.date)) > 5) out.push({
      id: `expense-pending:${r.who}:${r.date}:${r.note}`, kind: "expense-pending", mod: "finance", severity: "info",
      title: `Decide on ${r.who}'s expense`, why: `${money(Number(r.amount))} for "${r.note}" has waited ${ago(String(r.date))} days for approval.`, verb: `approved expense ${r.note}`,
      changes: [upd("expenses", r, "note", `expense ${r.note}`, { status: "Approved" })],
    })
  }
  if (has("sales")) for (const r of R("quotes")) {
    const left = -ago(String(r.valid))
    if ((r.status === "Sent" || r.status === "Draft") && left >= 0 && left <= 7) out.push({
      id: `quote-expiring:${r.id}`, kind: "quote-expiring", mod: "sales", severity: "warning",
      title: `Follow up on quote ${r.id}`, why: `${money(Number(r.total))} quote to ${r.customer} expires ${left === 0 ? "today" : `in ${left} days`}.`, verb: `scheduled a follow-up on quote ${r.id}`,
      changes: [activity(`Follow up on expiring quote ${r.id}`, String(r.customer), String(r.owner), "Open", plus(1), "Call")],
    })
  }
  if (has("crm")) {
    const busy = new Set(R("activities").filter((a) => a.status !== "Done").map((a) => String(a.customer)))
    for (const r of R("deals")) {
      if (r.stage === "Won" || r.stage === "Lost") continue
      if (String(r.close) < TODAY) out.push({
        id: `deal-late:${r.name}`, kind: "deal-late", mod: "crm", severity: "warning",
        title: `Reset the close date on "${r.name}"`, why: `Expected to close ${date(String(r.close))}, ${ago(String(r.close))} days ago, and still in ${r.stage}.`, verb: `rescheduled deal ${r.name}`,
        changes: [upd("deals", r, "name", `deal ${r.name}`, { close: plus(14) }), activity(`Confirm timing on ${r.name}`, String(r.customer), String(r.owner), "Open", plus(2), "Call")],
      })
      else if (!busy.has(String(r.customer))) out.push({
        id: `deal-stalled:${r.name}`, kind: "deal-stalled", mod: "crm", severity: "info",
        title: `Follow up on "${r.name}"`, why: `${money(Number(r.value))} in ${r.stage} with ${r.customer}, and no open activity planned.`, verb: `planned a follow-up on deal ${r.name}`,
        changes: [activity(`Follow up: ${r.name}`, String(r.customer), String(r.owner), "Open", plus(2), "Call")],
      })
    }
  }
  if (has("inventory")) {
    const pos = R("purchase"), freq = new Map<string, number>()
    for (const p of pos) freq.set(String(p.supplier), (freq.get(String(p.supplier)) ?? 0) + 1)
    const top = [...freq].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""
    const tokens = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5))
    let n = 0
    for (const r of R("products")) {
      const stock = Number(r.stock), re = Number(r.reorder)
      if (stock >= re) continue
      const qty = Math.max(1, 2 * re - stock), tk = tokens(`${r.name} ${r.category}`)
      const supplier = [...freq.keys()].find((s) => tokens(s).some((w) => tk.includes(w))) ?? top
      const m = /^(.*?)(\d+)$/.exec(nextId(pos.map((p) => String(p.id))))
      const id = m ? m[1] + String(Number(m[2]) + n).padStart(m[2].length, "0") : ""
      n++
      out.push({
        id: `reorder:${r.sku}`, kind: "reorder", mod: "inventory", severity: stock < re / 2 ? "critical" : "warning",
        title: `Reorder ${r.name}`, why: `${stock} on hand against a reorder point of ${re}. Suggested ${qty} units (2 x ${re} - ${stock}) from ${supplier || "a supplier"}.`, verb: `drafted a purchase order for ${r.name}`,
        changes: [{ op: "add", table: "purchase", label: "purchase order", row: { id, supplier, items: 1, total: Math.round(qty * Number(r.price) * 100) / 100, eta: plus(14), status: "Draft" } }],
      })
    }
  }
  if (has("support")) {
    const load = (p: string) => R("tickets").filter((t) => t.assignee === p && t.status !== "Resolved").length
    for (const r of R("tickets")) if (r.priority === "Urgent" && r.status !== "Resolved" && (!r.assignee || r.assignee === "Unassigned")) {
      const who = [...me].sort((a, b) => load(a) - load(b))[0]
      out.push({
        id: `ticket-urgent:${r.id}`, kind: "ticket-urgent", mod: "support", severity: "critical",
        title: `Assign ${r.id} to ${who}`, why: `Urgent ticket "${r.subject}" from ${r.customer} has had no owner since ${date(String(r.opened))}. ${who} has the fewest open tickets.`, verb: `assigned ticket ${r.id} to ${who}`,
        changes: [upd("tickets", r, "id", `ticket ${r.id}`, { assignee: who })],
      })
    }
  }
  if (has("saas")) for (const r of R("subscriptions")) if (r.status === "Past due") out.push({
    id: `sub-pastdue:${r.account}`, kind: "sub-pastdue", mod: "saas", severity: "critical",
    title: `Send a dunning email to ${r.account}`, why: `${r.plan} plan (${money(Number(r.mrr))} per month) is past due and renews ${date(String(r.renews))}.`, verb: `sent a dunning email to ${r.account}`,
    draft: mail(String(r.account), "Your subscription payment did not go through", `We could not collect the latest payment of ${money(Number(r.mrr))} for your ${r.plan} plan (${r.seats} seats).\nPlease update your payment method so the service continues without interruption.`),
    changes: [activity(`Dunning email sent to ${r.account}`, String(r.account), me[1], "Done")],
  })
  if (has("manufacturing")) for (const r of R("workorders")) if (r.status === "Delayed") out.push({
    id: `wo-delayed:${r.id}`, kind: "wo-delayed", mod: "manufacturing", severity: "warning",
    title: `Reschedule ${r.id} and notify operations`, why: `${r.product} on ${r.line} is ${r.progress}% done and was due ${date(String(r.due))}, ${ago(String(r.due))} days ago.`, verb: `rescheduled work order ${r.id}`,
    draft: { to: "operations@accordion.example", subject: `${r.id} is delayed`, body: `Hi team,\n\n${r.id} (${r.qty} x ${r.product}, ${r.line}) is ${r.progress}% complete and past its due date of ${date(String(r.due))}. I propose a new due date of ${date(plus(7))}. Please confirm capacity.\n\nThanks` },
    changes: [upd("workorders", r, "id", `work order ${r.id}`, { due: plus(7), status: "In progress" })],
  })
  const rank = { critical: 0, warning: 1, info: 2 }
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || a.id.localeCompare(b.id))
}
