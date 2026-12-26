import { filterRows, type W } from "@/lib/genui"
import { money } from "@/lib/format"
import { BASE_CASH } from "@/lib/ledger"
import { SERIES, trend, type Row } from "@/lib/seed"

/**
 * "Why is this number what it is": one pure function per KPI tile, from the live rows to a plain-English account.
 * Everything is derived from the rows (and the seeded history in SERIES); nothing here is typed in by hand.
 */
export interface Explain {
  name: string; value: string; title: string; narrative: string; steps: string[]
  breakdown: { name: string; v: number; color: string }[]; breakdownTitle: string; isMoney: boolean
  /** the rows behind the figure; `where` is the same filter the tile uses, shown for reference */
  source: { table: string; where?: W[]; rows: Row[] }
  trend?: number[]; deltaText?: string; to: string; toLabel: string
}
export type Ctx = { paidExtra: number }
type D = Record<string, Row[]>

const dayNo = (s: string) => Math.round(Date.parse(s + "T00:00:00Z") / 864e5)
const addDays = (s: string, n: number) => new Date((dayNo(s) + n) * 864e5).toISOString().slice(0, 10)
const daysBetween = (a: string, b: string) => dayNo(b) - dayNo(a)
const COL = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"]
const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + Number(r[k]), 0)
const m = (n: number) => money(n, true)
const eq = (k: string, v: string): W => ({ k, op: "eq", v })
const isin = (k: string, v: string[]): W => ({ k, op: "in", v })
const nin = (k: string, v: string[]): W => ({ k, op: "nin", v })
const src = (D: D, table: string, where?: W[], pick?: (r: Row) => boolean) => ({ table, where, rows: filterRows(D[table] ?? [], where).filter(pick ?? (() => true)) })
const top = (rows: Row[], key: (r: Row) => string, val: (r: Row) => number = () => 1, n = 5) => {
  const g = new Map<string, number>()
  for (const r of rows) g.set(key(r), (g.get(key(r)) ?? 0) + val(r))
  return [...g].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, v], i) => ({ name, v, color: COL[i % 6] }))
}
const plus = (rows: Row[], k: string, id: string, n = 4) => rows.slice(0, n).map((r) => `${r[id]} ${m(Number(r[k]))}`).join(" + ") + (rows.length > n ? ` + ${rows.length - n} more` : "")
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`
const prevMonth = SERIES.months.at(-2)!
const mom = (s: number[]) => { const a = s.at(-1)!, b = s.at(-2)!, p = b ? ((a - b) / b) * 100 : 0; return `${p >= 0 ? "up" : "down"} ${Math.abs(p).toFixed(1)}% on ${prevMonth}` }
const dlt = (s: number[], f: (n: number) => string) => { const a = s.at(-1)!, b = s.at(-2)!; return `${a >= b ? "Up" : "Down"} ${f(Math.abs(a - b))} from ${SERIES.months.at(-2)}'s ${f(b)} to ${SERIES.months.at(-1)}'s ${f(a)}.` }
const E = (o: Omit<Explain, "title" | "breakdownTitle" | "isMoney"> & { breakdownTitle?: string; isMoney?: boolean }): Explain =>
  ({ breakdownTitle: "Biggest contributors", isMoney: true, ...o, title: `Why is ${o.name} ${o.value}?` })

const openInv = (D: D) => src(D, "invoices", [isin("status", ["Open", "Overdue"])])
const winLoss = (D: D) => ({ won: D.deals.filter((d) => d.stage === "Won"), lost: D.deals.filter((d) => d.stage === "Lost") })
const live = (D: D) => src(D, "deals", [nin("stage", ["Won", "Lost"])])
const plansMrr = (D: D) => top(D.plans, (r) => String(r.plan), (r) => Number(r.mrr))
const month = (r: Row, k: string) => String(r[k]).startsWith("2026-12")

export const EXPLAINERS: Record<string, (D: D, ctx: Ctx) => Explain> = {
  cash: (D, { paidExtra }) => {
    const v = BASE_CASH + paidExtra, paid = src(D, "invoices", [eq("status", "Paid")], (r) => month(r, "due")), lead = top(paid.rows, (r) => String(r.customer), (r) => Number(r.amount), 1)[0]
    const bills = D.bills.filter((b) => b.status !== "Paid" && String(b.due) <= addDays("2026-12-26", 7))
    return E({ name: "cash on hand", value: m(v), to: "/finance/forecast", toLabel: "Cash forecast", source: paid, trend: trend(SERIES.cash, v), deltaText: dlt(trend(SERIES.cash, v), m),
      narrative: `Cash is ${m(v)}: ${mom(trend(SERIES.cash, v))}. ${m(sum(paid.rows, "amount"))} came in from ${plural(paid.rows.length, "paid invoice")} this month${lead ? `, led by ${lead.name}` : ""}; ${m(sum(bills, "amount"))} of bills ${bills.length === 1 ? "is" : "are"} due this week or already overdue.`,
      steps: [`Start from the ledger's month-end balance: ${m(BASE_CASH)}.`, `Add cash recorded through "Mark paid" since: ${m(paidExtra)}.`, `Total: ${m(v)}.`],
      breakdownTitle: "Cash received this month, by customer", breakdown: top(paid.rows, (r) => String(r.customer), (r) => Number(r.amount)) })
  },
  "revenue-month": (D) => {
    const s = SERIES.revenue, inv = src(D, "invoices", undefined, (r) => month(r, "issued") && r.status !== "Draft")
    return E({ name: "revenue this month", value: m(s.at(-1)!), to: "/finance", toLabel: "Finance overview", source: inv, trend: s, deltaText: dlt(s, m),
      narrative: `Revenue is ${m(s.at(-1)!)} this month, ${mom(s)}. ${plural(inv.rows.length, "invoice")} worth ${m(sum(inv.rows, "amount"))} were raised in December${inv.rows.length ? `, the largest for ${top(inv.rows, (r) => String(r.customer), (r) => Number(r.amount), 1)[0].name}` : ""}.`,
      steps: [`Take December's revenue from the ledger series: ${m(s.at(-1)!)}.`, `Compare with ${prevMonth}: ${m(s.at(-2)!)}.`, `Invoices issued this month (shown below) are the documents behind it; the ledger also includes recognised revenue not yet invoiced.`],
      breakdownTitle: "Invoiced this month, by customer", breakdown: top(inv.rows, (r) => String(r.customer), (r) => Number(r.amount)) })
  },
  outstanding: (D) => {
    const s = openInv(D), v = sum(s.rows, "amount"), over = s.rows.filter((r) => r.status === "Overdue"), t = trend(SERIES.ar, v), c = top(s.rows, (r) => String(r.customer), (r) => Number(r.amount))
    return E({ name: "outstanding invoices", value: m(v), to: "/finance/invoices", toLabel: "Invoices", source: s, trend: t, deltaText: dlt(t, m),
      narrative: `${m(v)} is waiting to be paid across ${plural(s.rows.length, "invoice")}; ${c[0]?.name ?? "nobody"} owes the most (${m(c[0]?.v ?? 0)}) and ${m(sum(over, "amount"))} is already overdue.`,
      steps: ["Add every invoice whose status is Open or Overdue.", `${plus(s.rows, "amount", "id")} = ${m(v)}.`, "Paid and draft invoices are left out."],
      breakdownTitle: "Owed, by customer", breakdown: c })
  },
  overdue: (D) => {
    const s = src(D, "invoices", [eq("status", "Overdue")]), v = sum(s.rows, "amount"), oldest = [...s.rows].sort((a, b) => String(a.due).localeCompare(String(b.due)))[0]
    return E({ name: "overdue invoices", value: m(v), to: "/finance/invoices", toLabel: "Invoices", source: s,
      narrative: s.rows.length ? `${m(v)} is past its due date across ${plural(s.rows.length, "invoice")}. The oldest, ${oldest.id} for ${oldest.customer}, is ${daysBetween(String(oldest.due), "2026-12-26")} days late.` : "Nothing is overdue.",
      steps: ["Take invoices marked Overdue (due date passed, still unpaid).", `${plus(s.rows, "amount", "id")} = ${m(v)}.`],
      breakdownTitle: "Overdue, by customer", breakdown: top(s.rows, (r) => String(r.customer), (r) => Number(r.amount)) })
  },
  pipeline: (D) => {
    const s = live(D), v = sum(s.rows, "value"), t = trend(SERIES.pipeline, v), st = top(s.rows, (r) => String(r.stage), (r) => Number(r.value))
    return E({ name: "open pipeline", value: m(v), to: "/crm/deals", toLabel: "Deals", source: s, trend: t, deltaText: dlt(t, m),
      narrative: `Open pipeline is ${m(v)} across ${plural(s.rows.length, "deal")}, ${mom(t)}. ${st[0]?.name} holds the most at ${m(st[0]?.v ?? 0)}.`,
      steps: ["Add the value of every deal that is not Won or Lost.", `${plus(s.rows, "value", "name")} = ${m(v)}.`, "This is unweighted: it ignores how likely each stage is to close."],
      breakdownTitle: "Pipeline value, by stage", breakdown: st })
  },
  "won-month": (D) => {
    const s = src(D, "deals", [eq("stage", "Won")]), v = sum(s.rows, "value")
    return E({ name: "won this month", value: m(v), to: "/crm/deals", toLabel: "Deals", source: s,
      narrative: `${plural(s.rows.length, "deal")} closed as Won, worth ${m(v)}${s.rows.length ? `; the largest was ${[...s.rows].sort((a, b) => Number(b.value) - Number(a.value))[0].name}` : ""}.`,
      steps: ["Add the value of every deal in the Won stage.", `${plus(s.rows, "value", "name")} = ${m(v)}.`], breakdownTitle: "Won, by deal", breakdown: top(s.rows, (r) => String(r.name), (r) => Number(r.value)) })
  },
  "win-rate": (D) => {
    const { won, lost } = winLoss(D), p = Math.round((won.length / Math.max(1, won.length + lost.length)) * 100), s = src(D, "deals", undefined, (r) => r.stage === "Won" || r.stage === "Lost")
    return E({ name: "win rate", value: `${p}%`, to: "/crm/deals", toLabel: "Deals", source: s, isMoney: false, breakdownTitle: "Closed deals, by owner",
      narrative: `${won.length} of ${won.length + lost.length} closed deals were won, a ${p}% win rate. Deals still open do not count either way.`,
      steps: [`Count deals that closed as Won: ${won.length}.`, `Count deals closed as Lost: ${lost.length}.`, `${won.length} / (${won.length} + ${lost.length}) = ${p}%.`], breakdown: top(s.rows, (r) => String(r.stage), () => 1) })
  },
  "active-customers": (D) => {
    const s = src(D, "customers", [eq("status", "Active")]), t = trend(SERIES.customers, s.rows.length)
    return E({ name: "active customers", value: String(s.rows.length), to: "/crm/customers", toLabel: "Customers", source: s, trend: t, isMoney: false, deltaText: dlt(t, String),
      narrative: `${s.rows.length} of ${D.customers.length} customers are Active. The rest are leads, at risk or churned.`,
      steps: ["Count customers whose status is Active.", `${s.rows.length} of ${D.customers.length} records match.`], breakdownTitle: "All customers, by status", breakdown: top(D.customers, (r) => String(r.status)) })
  },
  mrr: (D) => {
    const v = SERIES.mrr.at(-1)!, p = plansMrr(D)
    return E({ name: "MRR", value: money(v), to: "/saas/metrics", toLabel: "MRR & churn", source: src(D, "plans"), trend: SERIES.mrr, deltaText: dlt(SERIES.mrr, m),
      narrative: `Monthly recurring revenue is ${money(v)}, ${mom(SERIES.mrr)}. ${p[0]?.name} is the biggest plan at ${m(p[0]?.v ?? 0)}.`,
      steps: ["For each plan, multiply its monthly price by its subscribers.", `${p.map((x) => `${x.name} ${m(x.v)}`).join(" + ")} = ${money(sum(D.plans, "mrr"))}.`], breakdownTitle: "MRR, by plan", breakdown: p })
  },
  arr: (D) => {
    const v = SERIES.mrr.at(-1)!, s = SERIES.mrr.map((x) => x * 12)
    return E({ name: "ARR", value: m(v * 12), to: "/saas/metrics", toLabel: "MRR & churn", source: src(D, "plans"), trend: s, deltaText: dlt(s, m),
      narrative: `Annual recurring revenue is ${m(v * 12)}, which is this month's MRR of ${money(v)} run for twelve months.`, steps: [`MRR now: ${money(v)}.`, `${money(v)} x 12 = ${m(v * 12)}.`], breakdownTitle: "ARR, by plan", breakdown: plansMrr(D).map((x) => ({ ...x, v: x.v * 12 })) })
  },
  churn: (D) => {
    const v = SERIES.churn.at(-1)!, s = src(D, "subscriptions", [isin("status", ["Cancelled", "Past due"])])
    return E({ name: "monthly churn", value: `${v}%`, to: "/saas/subscriptions", toLabel: "Subscriptions", source: s, trend: SERIES.churn, isMoney: false, deltaText: `Down from ${SERIES.churn[0]}% in Jan to ${v}% now; lower is better.`,
      narrative: `${v}% of recurring revenue was lost this month, ${v < SERIES.churn.at(-2)! ? "better" : "worse"} than ${prevMonth}'s ${SERIES.churn.at(-2)}%. ${plural(s.rows.length, "subscription")} (${m(sum(s.rows, "mrr"))} a month) ${s.rows.length === 1 ? "is" : "are"} cancelled or past due.`,
      steps: ["Churn = recurring revenue lost to cancellations in the month, divided by revenue at the start of the month.", `This month's reading: ${v}% (${prevMonth}: ${SERIES.churn.at(-2)}%).`, "Cancelled and past-due subscriptions are the ones to watch."],
      breakdownTitle: "MRR at risk, by account", breakdown: top(s.rows, (r) => String(r.account), (r) => Number(r.mrr)) })
  },
  trials: (D) => {
    const s = src(D, "subscriptions", [eq("status", "Trial")])
    return E({ name: "trials", value: String(s.rows.length), to: "/saas/subscriptions", toLabel: "Subscriptions", source: s, isMoney: false,
      narrative: `${plural(s.rows.length, "account")} on trial, worth ${money(sum(s.rows, "mrr"))} a month if they convert.`, steps: ["Count subscriptions whose status is Trial.", `${s.rows.length} of ${D.subscriptions.length} subscriptions match.`], breakdownTitle: "Subscriptions, by status", breakdown: top(D.subscriptions, (r) => String(r.status)) })
  },
  paying: (D) => {
    const n = sum(D.plans, "subscribers"), s = src(D, "plans")
    return E({ name: "paying customers", value: String(n), to: "/saas/plans", toLabel: "Plans & pricing", source: s, isMoney: false,
      narrative: `${n} customers pay for a plan. ${top(D.plans, (r) => String(r.plan), (r) => Number(r.subscribers), 1)[0].name} has the most subscribers.`,
      steps: ["Add the subscribers on every plan.", `${D.plans.map((p) => `${p.plan} ${p.subscribers}`).join(" + ")} = ${n}.`], breakdownTitle: "Subscribers, by plan", breakdown: top(D.plans, (r) => String(r.plan), (r) => Number(r.subscribers)) })
  },
  "revenue-ytd": (D) => {
    const v = sum(SERIES.revenue.map((x) => ({ x })), "x"), s = SERIES.revenue
    return E({ name: "revenue, year to date", value: m(v), to: "/finance", toLabel: "Finance overview", source: src(D, "invoices", [nin("status", ["Draft"])]), trend: s, deltaText: dlt(s, m),
      narrative: `Twelve months of revenue add up to ${m(v)}. ${SERIES.months.at(-1)} was the strongest month at ${m(s.at(-1)!)}.`,
      steps: ["Add the monthly revenue from January to December.", `${s.slice(0, 3).map(m).join(" + ")} + ... + ${m(s.at(-1)!)} = ${m(v)}.`],
      breakdownTitle: "Revenue, by month (latest six)", breakdown: SERIES.months.map((name, i) => ({ name, v: s[i], color: COL[i % 6] })).slice(-6).reverse() })
  },
  "expenses-ytd": (D) => {
    const s = SERIES.expenses, v = s.reduce((a, b) => a + b, 0), x = src(D, "expenses", [nin("status", ["Rejected"])])
    return E({ name: "expenses, year to date", value: m(v), to: "/finance/expenses", toLabel: "Expenses", source: x, trend: s, deltaText: dlt(s, m),
      narrative: `Costs for the year are ${m(v)}, ${mom(s)} month on month. In the expense log, ${top(x.rows, (r) => String(r.category), (r) => Number(r.amount), 1)[0]?.name ?? "nothing"} is the biggest claim category.`,
      steps: ["Add the monthly expenses from January to December.", `${s.slice(0, 3).map(m).join(" + ")} + ... + ${m(s.at(-1)!)} = ${m(v)}.`], breakdownTitle: "Expense claims, by category", breakdown: top(x.rows, (r) => String(r.category), (r) => Number(r.amount)) })
  },
  "net-profit": (D) => {
    const r = SERIES.revenue.reduce((a, b) => a + b, 0), e = SERIES.expenses.reduce((a, b) => a + b, 0), s = SERIES.revenue.map((x, i) => x - SERIES.expenses[i])
    return E({ name: "net profit", value: m(r - e), to: "/finance", toLabel: "Finance overview", source: src(D, "bills"), trend: s, deltaText: dlt(s, m),
      narrative: `The year's profit is ${m(r - e)}, a ${Math.round(((r - e) / r) * 100)}% margin. This month alone made ${m(s.at(-1)!)}, ${mom(s)}.`, steps: [`Revenue year to date: ${m(r)}.`, `Less expenses year to date: ${m(e)}.`, `${m(r)} - ${m(e)} = ${m(r - e)}.`],
      breakdownTitle: "Profit, by month (latest six)", breakdown: SERIES.months.map((name, i) => ({ name, v: s[i], color: COL[i % 6] })).slice(-6).reverse() })
  },
  "lifetime-value": (D) => {
    const s = src(D, "customers", undefined, (r) => Number(r.value) > 0), v = sum(s.rows, "value")
    return E({ name: "lifetime value", value: m(v), to: "/crm/customers", toLabel: "Customers", source: s,
      narrative: `Customers have brought in ${m(v)} over their lifetime. ${top(s.rows, (r) => String(r.name), (r) => Number(r.value), 2).map((x) => x.name).join(" and ")} together account for ${Math.round((top(s.rows, (r) => String(r.name), (r) => Number(r.value), 2).reduce((a, x) => a + x.v, 0) / v) * 100)}%.`,
      steps: ["Add the lifetime value recorded on each customer.", `${plus(s.rows, "value", "name", 3)} = ${m(v)}.`], breakdownTitle: "Lifetime value, by customer", breakdown: top(s.rows, (r) => String(r.name), (r) => Number(r.value)) })
  },
  "overdue-activities": (D) => {
    const s = src(D, "activities", [eq("status", "Overdue")])
    return E({ name: "overdue activities", value: String(s.rows.length), to: "/crm/activities", toLabel: "Activities", source: s, isMoney: false,
      narrative: `${plural(s.rows.length, "follow-up")} slipped past ${s.rows.length === 1 ? "its" : "their"} due date${s.rows[0] ? `, starting with "${s.rows[0].subject}" for ${s.rows[0].customer}` : ""}.`,
      steps: ["Count activities whose status is Overdue.", `${s.rows.length} of ${D.activities.length} activities match.`], breakdownTitle: "Overdue, by owner", breakdown: top(s.rows, (r) => String(r.owner)) })
  },
  "open-tickets": (D) => {
    const s = src(D, "tickets", [nin("status", ["Resolved"])]), t = trend(SERIES.tickets, s.rows.length)
    return E({ name: "open tickets", value: String(s.rows.length), to: "/support/tickets", toLabel: "Tickets", source: s, trend: t, isMoney: false, deltaText: dlt(t, String),
      narrative: `${s.rows.length} tickets are open or in progress; ${s.rows.filter((r) => r.priority === "Urgent").length} are urgent and ${s.rows.filter((r) => r.assignee === "Unassigned").length} have no assignee yet.`,
      steps: ["Count tickets whose status is not Resolved.", `${s.rows.length} of ${D.tickets.length} tickets match.`], breakdownTitle: "Open tickets, by priority", breakdown: top(s.rows, (r) => String(r.priority)) })
  },
  "urgent-tickets": (D) => {
    const s = src(D, "tickets", [isin("priority", ["Urgent", "High"]), nin("status", ["Resolved"])])
    return E({ name: "urgent and high tickets", value: String(s.rows.length), to: "/support/tickets", toLabel: "Tickets", source: s, isMoney: false,
      narrative: `${s.rows.length} unresolved tickets are Urgent or High priority. They are for ${top(s.rows, (r) => String(r.customer), () => 1, 3).map((x) => x.name).join(", ")}.`,
      steps: ["Keep tickets with priority Urgent or High.", "Leave out Resolved ones.", `${s.rows.length} remain.`], breakdownTitle: "By assignee", breakdown: top(s.rows, (r) => String(r.assignee)) })
  },
  "stock-value": (D) => {
    const v = D.products.reduce((a, p) => a + Number(p.stock) * Number(p.price), 0), s = src(D, "products")
    return E({ name: "stock value", value: m(v), to: "/inventory/products", toLabel: "Products", source: s,
      narrative: `Stock on the shelves is worth ${m(v)} at list price. ${top(D.products, (r) => String(r.name), (r) => Number(r.stock) * Number(r.price), 1)[0].name} is the biggest holding.`,
      steps: ["For each product multiply units on hand by unit price.", `${D.products.slice(0, 3).map((p) => `${p.stock} x ${money(Number(p.price))}`).join(" + ")} + ... = ${m(v)}.`], breakdownTitle: "Stock value, by product", breakdown: top(D.products, (r) => String(r.name), (r) => Number(r.stock) * Number(r.price)) })
  },
  "below-reorder": (D) => {
    const s = src(D, "products", [{ k: "stock", op: "ltField", v: "reorder" }])
    return E({ name: "items below reorder", value: String(s.rows.length), to: "/inventory/products", toLabel: "Products", source: s, isMoney: false,
      narrative: `${plural(s.rows.length, "product")} ${s.rows.length === 1 ? "has" : "have"} fallen under ${s.rows.length === 1 ? "its" : "their"} reorder point${s.rows[0] ? `; ${[...s.rows].sort((a, b) => Number(a.stock) / Number(a.reorder) - Number(b.stock) / Number(b.reorder))[0].name} is furthest below` : ""}.`,
      steps: ["Compare units on hand with the reorder point for each product.", "Count those where stock is lower.", `${s.rows.length} of ${D.products.length} products match.`], breakdownTitle: "Shortfall, in units", breakdown: top(s.rows, (r) => String(r.name), (r) => Number(r.reorder) - Number(r.stock)) })
  },
  "project-spend": (D) => {
    const sp = sum(D.projects, "spent"), b = sum(D.projects, "budget"), s = src(D, "projects")
    return E({ name: "project spend", value: m(sp), to: "/projects/all", toLabel: "Projects", source: s,
      narrative: `${m(sp)} has been spent against ${m(b)} of budget, a burn of ${Math.round((sp / b) * 100)}%. ${s.rows.filter((r) => Number(r.spent) > Number(r.budget)).length} project(s) are already over budget.`,
      steps: ["Add the spend recorded on each project.", `${plus(D.projects, "spent", "name", 3)} = ${m(sp)}.`, `Burn = ${m(sp)} / ${m(b)} = ${Math.round((sp / b) * 100)}%.`], breakdownTitle: "Spend, by project", breakdown: top(D.projects, (r) => String(r.name), (r) => Number(r.spent)) })
  },
  "at-risk-projects": (D) => {
    const s = src(D, "projects", [eq("status", "At risk")])
    return E({ name: "projects at risk", value: String(s.rows.length), to: "/projects/all", toLabel: "Projects", source: s, isMoney: false,
      narrative: `${plural(s.rows.length, "project")} ${s.rows.length === 1 ? "is" : "are"} marked At risk${s.rows[0] ? `: ${s.rows[0].name} has used ${m(Number(s.rows[0].spent))} of ${m(Number(s.rows[0].budget))}` : ""}.`,
      steps: ["Count projects whose status is At risk.", `${s.rows.length} of ${D.projects.length} projects match.`], breakdownTitle: "Budget at risk, by project", breakdown: top(s.rows, (r) => String(r.name), (r) => Number(r.budget)) })
  },
  "orders-booked": (D) => {
    const v = sum(D.orders, "total")
    return E({ name: "orders booked", value: m(v), to: "/sales/orders", toLabel: "Orders", source: src(D, "orders"),
      narrative: `${plural(D.orders.length, "order")} are booked for ${m(v)}, an average of ${m(v / Math.max(1, D.orders.length))}. ${top(D.orders, (r) => String(r.customer), (r) => Number(r.total), 1)[0]?.name} is the biggest customer.`,
      steps: ["Add the total of every order.", `${plus(D.orders, "total", "id", 3)} = ${m(v)}.`], breakdownTitle: "Booked, by customer", breakdown: top(D.orders, (r) => String(r.customer), (r) => Number(r.total)) })
  },
  "quote-conversion": (D) => {
    const a = D.quotes.filter((q) => q.status === "Accepted").length, p = D.quotes.length ? Math.round((a / D.quotes.length) * 100) : 0
    return E({ name: "quote conversion", value: `${p}%`, to: "/sales/quotes", toLabel: "Quotes", source: src(D, "quotes"), isMoney: false,
      narrative: `${a} of ${D.quotes.length} quotes were accepted, a ${p}% conversion. ${D.quotes.filter((q) => q.status === "Sent").length} more are out with customers.`,
      steps: [`Count quotes marked Accepted: ${a}.`, `Count all quotes: ${D.quotes.length}.`, `${a} / ${D.quotes.length} = ${p}%.`], breakdownTitle: "Quotes, by status", breakdown: top(D.quotes, (r) => String(r.status)) })
  },
  headcount: (D) => {
    const s = src(D, "employees")
    return E({ name: "headcount", value: String(s.rows.length), to: "/people/directory", toLabel: "Directory", source: s, isMoney: false,
      narrative: `${s.rows.length} people work here across ${new Set(s.rows.map((r) => r.team)).size} teams; ${s.rows.filter((r) => r.status === "On leave").length} are on leave.`,
      steps: ["Count every person in the directory.", `${s.rows.length} records.`], breakdownTitle: "People, by team", breakdown: top(s.rows, (r) => String(r.team)) })
  },
  "pending-leave": (D) => {
    const s = src(D, "leave", [eq("status", "Pending")])
    return E({ name: "pending leave", value: String(s.rows.length), to: "/people/leave", toLabel: "Leave", source: s, isMoney: false,
      narrative: `${plural(s.rows.length, "leave request")} ${s.rows.length === 1 ? "is" : "are"} waiting for a decision, covering ${sum(s.rows, "days")} days in total.`,
      steps: ["Count leave requests whose status is Pending.", `${s.rows.length} of ${D.leave.length} requests match.`], breakdownTitle: "Days requested, by person", breakdown: top(s.rows, (r) => String(r.who), (r) => Number(r.days)) })
  },
  "retainer-revenue": (D) => {
    const s = src(D, "retainers"), v = sum(s.rows, "monthly")
    return E({ name: "retainer revenue", value: m(v), to: "/services/retainers", toLabel: "Retainers", source: s,
      narrative: `Retainers bill ${m(v)} a month. ${top(s.rows, (r) => String(r.client), (r) => Number(r.monthly), 1)[0].name} is the largest.`,
      steps: ["Add the monthly fee of every retainer.", `${plus(s.rows, "monthly", "client", 3)} = ${m(v)}.`], breakdownTitle: "Monthly fee, by client", breakdown: top(s.rows, (r) => String(r.client), (r) => Number(r.monthly)) })
  },
  "retainers-over": (D) => {
    const s = src(D, "retainers", [{ k: "used", op: "gtField", v: "hours" }])
    return E({ name: "retainers over budget", value: String(s.rows.length), to: "/services/retainers", toLabel: "Retainers", source: s, isMoney: false,
      narrative: s.rows.length ? `${s.rows.map((r) => `${r.client} has used ${r.used} of ${r.hours} hours`).join("; ")}. Rescope or bill the overage.` : "No retainer has used more hours than it covers.",
      steps: ["Compare hours used with hours committed on each retainer.", "Count those where used is higher.", `${s.rows.length} of ${D.retainers.length} match.`], breakdownTitle: "Hours over, by client", breakdown: top(s.rows, (r) => String(r.client), (r) => Number(r.used) - Number(r.hours)) })
  },
  "delayed-orders": (D) => {
    const s = src(D, "workorders", [eq("status", "Delayed")])
    return E({ name: "delayed work orders", value: String(s.rows.length), to: "/mfg/workorders", toLabel: "Work orders", source: s, isMoney: false,
      narrative: s.rows.length ? `${plural(s.rows.length, "work order")} ${s.rows.length === 1 ? "is" : "are"} behind schedule, ${s.rows.map((r) => `${r.id} (${r.product}, ${r.progress}% done)`).join(", ")}.` : "Every work order is on schedule.",
      steps: ["Count work orders whose status is Delayed.", `${s.rows.length} of ${D.workorders.length} orders match.`], breakdownTitle: "Work orders, by status", breakdown: top(D.workorders, (r) => String(r.status)) })
  },
}
