import type { ReactNode } from "react"
import { Link } from "react-router"
import { ActivityWidget } from "@/pages/activity"
import { Bar, Stat, Status } from "@/components/kit"
import { Bars, Lines } from "@/pages/charts"
import { monthly } from "@/pages/finance"
import { mrrData } from "@/pages/saas"
import { STAGES } from "@/pages/deals"
import { BASE_CASH, useLedger } from "@/lib/ledger"
import { date, money } from "@/lib/format"
import { Legend, Mix, StockBar } from "@/components/charts-mini"
import { SERIES, trend, type Row } from "@/lib/seed"

export interface Widget { title: string; needs: string[]; span: 1 | 2 | 4; render: (t: (s: string) => string, D: Record<string, Row[]>) => ReactNode }
const sum = (k: string, rows: Row[]) => rows.reduce((a, r) => a + Number(r[k]), 0)
const List = ({ rows, to }: { rows: { a: ReactNode; b: ReactNode; c?: ReactNode }[]; to: string }) => (
  <div className="flex flex-col">
    {rows.map((r, i) => (
      <div key={i} className="flex items-center gap-3 border-b border-foreground/6 py-2.5 last:border-0">
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.a}</p><p className="truncate text-xs text-muted-foreground">{r.b}</p></div>
        {r.c}
      </div>
    ))}
    <Link to={to} className="mt-2 self-start text-[0.8125rem] font-medium text-volt-ink hover:underline">View all</Link>
  </div>
)
const REV_KEYS = [{ name: "Revenue", color: "var(--chart-1)" }, { name: "Expenses", color: "var(--chart-2)" }]
export const STAGE_COLOR: Record<string, string> = { New: "var(--chart-6)", Qualified: "var(--chart-2)", Proposal: "var(--chart-4)", Negotiation: "var(--chart-3)", Won: "var(--chart-5)", Lost: "var(--alert)" }
const grid = "grid grid-cols-2 gap-3 lg:grid-cols-4"

export const WIDGETS: Record<string, Widget> = {
  "kpi-money": { title: "Money at a glance", needs: ["finance"], span: 4, render: (_t, D) => {
    const open = D.invoices.filter((r) => r.status === "Open" || r.status === "Overdue"), over = D.invoices.filter((r) => r.status === "Overdue")
    const cash = BASE_CASH + useLedger.getState().paidExtra, rev = SERIES.revenue.at(-1)!, net = rev - SERIES.expenses.at(-1)!
    return (
      <div className={grid}>
        <Stat explain="revenue-month" label="Revenue this month" value={money(rev, true)} trend={SERIES.revenue} hint="vs last month" />
        <Stat explain="outstanding" label="Outstanding invoices" value={money(sum("amount", open), true)} trend={trend(SERIES.ar, sum("amount", open))} invert hint={`${open.length} invoices`} />
        <Stat explain="overdue" label="Overdue" value={money(sum("amount", over), true)} tone={over.length ? "danger" : undefined} hint={`${over.length} ${over.length === 1 ? "invoice" : "invoices"}`} />
        <Stat explain="cash" label="Cash on hand" value={money(cash, true)} trend={trend(SERIES.cash, cash)} hint={`Net ${net >= 0 ? "+" : "−"}${money(Math.abs(net), true)} this month`} />
      </div>)
  } },
  "kpi-sales": { title: "Sales at a glance", needs: ["crm"], span: 4, render: (t, D) => {
    const open = D.deals.filter((d) => !["Won", "Lost"].includes(String(d.stage)))
    const won = D.deals.filter((d) => d.stage === "Won"), lost = D.deals.filter((d) => d.stage === "Lost")
    const active = D.customers.filter((c) => c.status === "Active").length
    return (
      <div className={grid}>
        <Stat explain="pipeline" label="Open pipeline" value={money(sum("value", open), true)} trend={trend(SERIES.pipeline, sum("value", open))} hint={`${open.length} open`} />
        <Stat explain="won-month" label="Won this month" value={money(sum("value", won), true)} tone="success" hint={`${won.length} won`} />
        <Stat explain="win-rate" label="Win rate" value={`${Math.round((won.length / Math.max(1, won.length + lost.length)) * 100)}%`} hint={`${won.length} won, ${lost.length} lost`} />
        <Stat explain="active-customers" label={t("Active {customers}")} value={String(active)} trend={trend(SERIES.customers, active)} />
      </div>)
  } },
  "kpi-saas": { title: "Subscription metrics", needs: ["saas"], span: 4, render: (_t, D) => {
    const mrr = SERIES.mrr.at(-1)!, churn = SERIES.churn.at(-1)!
    return (
      <div className={grid}>
        <Stat explain="mrr" label="MRR" value={money(mrr)} trend={SERIES.mrr} hint="vs last month" />
        <Stat explain="arr" label="ARR" value={money(mrr * 12, true)} trend={SERIES.mrr.map((v) => v * 12)} />
        <Stat explain="churn" label="Monthly churn" value={`${churn}%`} trend={SERIES.churn} invert hint={`was ${SERIES.churn[0]}% in Jan`} />
        <Stat explain="trials" label="Trials" value={String(D.subscriptions.filter((s) => s.status === "Trial").length)} hint={`${D.subscriptions.filter((s) => s.status === "Past due").length} past due`} />
      </div>)
  } },
  "chart-revenue": { title: "Revenue vs expenses", needs: ["finance"], span: 2, render: () => <><Legend items={REV_KEYS} /><Bars h={180} data={monthly} keys={REV_KEYS.map((x, i) => ({ ...x, k: ["revenue", "expenses"][i] }))} /></> },
  mrr: { title: "Monthly recurring revenue", needs: ["saas"], span: 2, render: () => <><Legend items={[{ name: "MRR", color: "var(--chart-1)" }]} /><Lines h={180} data={mrrData} k="mrr" name="MRR" /></> },
  pipeline: { title: "Pipeline by stage", needs: ["crm"], span: 2, render: (_t, D) => {
    const rows = STAGES.slice(0, 4).map((s) => ({ s, v: sum("value", D.deals.filter((d) => d.stage === s)) })), max = Math.max(...rows.map((r) => r.v))
    return <div className="flex flex-col gap-3">{rows.map((r) => (
      <div key={r.s} className="grid grid-cols-[5.5rem_1fr_4rem] items-center gap-3 text-sm"><span>{r.s}</span>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(r.v / max) * 100}%`, background: STAGE_COLOR[r.s] }} /></div>
        <span className="num text-right">{money(r.v, true)}</span></div>))}</div>
  } },
  "invoice-mix": { title: "Invoices by status", needs: ["finance"], span: 2, render: (_t, D) => {
    const by = (st: string) => sum("amount", D.invoices.filter((r) => r.status === st))
    return <Mix label="Invoice value by status" money={(n) => money(n, true)} parts={[{ name: "Paid", v: by("Paid"), color: "var(--chart-5)" }, { name: "Open", v: by("Open"), color: "var(--chart-6)" }, { name: "Overdue", v: by("Overdue"), color: "var(--alert)" }, { name: "Draft", v: by("Draft"), color: "var(--chart-4)" }]} />
  } },
  "ticket-mix": { title: "Tickets by priority", needs: ["support"], span: 2, render: (_t, D) => {
    const open = D.tickets.filter((r) => r.status !== "Resolved"), n = (p: string) => open.filter((r) => r.priority === p).length
    return <><div className="mb-4 flex items-baseline gap-2"><span className="num-hero text-2xl">{open.length}</span><span className="text-xs text-muted-foreground">open</span></div>
      <Mix label="Open tickets by priority" parts={[{ name: "Urgent", v: n("Urgent"), color: "var(--alert)" }, { name: "High", v: n("High"), color: "var(--chart-3)" }, { name: "Normal", v: n("Normal"), color: "var(--chart-6)" }, { name: "Low", v: n("Low"), color: "var(--chart-4)" }]} /></>
  } },
  overdue: { title: "Overdue invoices", needs: ["finance"], span: 2, render: (_t, D) => (
    <List to="/finance/invoices" rows={D.invoices.filter((r) => r.status === "Overdue").map((r) => ({ a: r.customer, b: `${r.id} · due ${date(String(r.due))}`, c: <span className="num text-sm font-medium text-destructive">{money(Number(r.amount))}</span> }))} />) },
  tasks: { title: "Activities", needs: ["crm"], span: 2, render: (_t, D) => (
    <List to="/crm/activities" rows={D.activities.filter((r) => r.status !== "Done").slice(0, 5).map((r) => ({ a: r.subject, b: `${r.customer} · ${date(String(r.due))}`, c: <Status v={String(r.status)} /> }))} />) },
  "stock-low": { title: "Below reorder point", needs: ["inventory"], span: 2, render: (_t, D) => (
    <List to="/inventory/products" rows={D.products.filter((r) => Number(r.stock) < Number(r.reorder)).map((r) => ({ a: r.name, b: `${r.sku} · bin ${r.bin}`, c: <span className="flex items-center gap-2 text-sm"><span className="num"><b className="text-destructive">{r.stock}</b> / {r.reorder}</span><StockBar onHand={Number(r.stock)} reorder={Number(r.reorder)} /></span> }))} />) },
  tickets: { title: "Open tickets", needs: ["support"], span: 2, render: (_t, D) => (
    <List to="/support/tickets" rows={D.tickets.filter((r) => r.status !== "Resolved").slice(0, 5).map((r) => ({ a: r.subject, b: `${r.id} · ${r.customer}`, c: <Status v={String(r.priority)} /> }))} />) },
  projects: { title: "{Projects} in flight", needs: ["projects"], span: 2, render: (_t, D) => (
    <List to="/projects/all" rows={D.projects.filter((r) => r.status !== "Done").slice(0, 5).map((r) => ({ a: r.name, b: r.client, c: <Bar pct={Number(r.progress)} over={r.status === "At risk"} /> }))} />) },
  workorders: { title: "Work orders", needs: ["manufacturing"], span: 2, render: (_t, D) => (
    <List to="/mfg/workorders" rows={D.workorders.filter((r) => r.status !== "Done").slice(0, 5).map((r) => ({ a: `${r.id} · ${r.product}`, b: `${r.qty} units · ${r.line}`, c: <Bar pct={Number(r.progress)} over={r.status === "Delayed"} /> }))} />) },
  activity: { title: "Activity", needs: [], span: 2, render: () => <><ActivityWidget /><Link to="/activity" className="mt-2 inline-block text-[0.8125rem] font-medium text-volt-ink hover:underline">View all</Link></> },
  utilisation: { title: "Team utilisation", needs: ["services"], span: 2, render: (_t, D) => (
    <div className="flex flex-col gap-3">{D.utilisation.map((r) => { const p = (Number(r.billable) / Number(r.capacity)) * 100
      return <div key={r.name} className="grid grid-cols-[8rem_1fr] items-center gap-3 text-sm"><span className="truncate">{r.name}</span><Bar pct={p} /></div> })}</div>) },
  hours: { title: "Hours logged", needs: ["time"], span: 2, render: (_t, D) => {
    const b = sum("hours", D.timesheets.filter((r) => r.billable === "Yes")), n = sum("hours", D.timesheets.filter((r) => r.billable === "No"))
    return <div className="grid grid-cols-2 gap-3"><Stat label="Billable" value={`${b} h`} tone="success" /><Stat label="Non-billable" value={`${n} h`} /></div>
  } },
}

export const TEMPLATES = {
  executive: { name: "Executive", blurb: "Money first, then sales and delivery", widgets: ["kpi-money", "kpi-saas", "kpi-sales", "chart-revenue", "mrr", "pipeline", "invoice-mix", "overdue", "projects", "workorders", "utilisation", "ticket-mix", "tickets"] },
  sales: { name: "Sales-led", blurb: "Pipeline and follow-ups up front", widgets: ["kpi-sales", "pipeline", "tasks", "kpi-money", "chart-revenue", "invoice-mix", "overdue", "kpi-saas", "mrr"] },
  operations: { name: "Operations", blurb: "Stock, production and delivery up front", widgets: ["workorders", "stock-low", "ticket-mix", "tickets", "projects", "utilisation", "hours", "kpi-money", "tasks", "chart-revenue"] },
} as const
export type TemplateId = keyof typeof TEMPLATES

