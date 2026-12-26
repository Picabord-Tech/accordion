import { useMemo, useState, type KeyboardEvent } from "react"
import { Link } from "react-router"
import { Page, Slab, washPill } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { ChevronLeft, ChevronRight } from "@/components/icons"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { visibleModules } from "@/lib/roles"
import { date, money } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Row } from "@/lib/seed"
import { usePhone } from "@/pages/charts"

export const TODAY = "2026-12-26"
const DAY = 864e5
const ts = (s: string) => Date.parse(s + "T00:00:00Z")
const iso = (n: number) => new Date(n).toISOString().slice(0, 10)
const addDays = (s: string, n: number) => iso(ts(s) + n * DAY)
const diff = (a: string, b: string) => Math.round((ts(b) - ts(a)) / DAY)
const monthOf = (s: string) => s.slice(0, 7) + "-01"
const addMonths = (s: string, n: number) => { const d = new Date(ts(s)); d.setUTCMonth(d.getUTCMonth() + n, 1); return iso(+d) }
const monthName = (s: string) => new Date(ts(s)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })

type Type = "leave" | "invoice" | "bill" | "deal" | "quote" | "renewal" | "workorder" | "project" | "po" | "activity"
export const TYPES: Record<Type, { label: string; color: string; mod: string; to: string }> = {
  leave: { label: "Leave", color: "var(--chart-1)", mod: "people", to: "/people/leave" },
  invoice: { label: "Invoice due", color: "var(--chart-2)", mod: "finance", to: "/finance/invoices" },
  bill: { label: "Bill due", color: "var(--chart-3)", mod: "finance", to: "/finance/bills" },
  deal: { label: "Deal close", color: "var(--chart-4)", mod: "crm", to: "/crm/deals" },
  quote: { label: "Quote expires", color: "var(--chart-5)", mod: "sales", to: "/sales/quotes" },
  renewal: { label: "Renewal", color: "var(--chart-6)", mod: "saas", to: "/saas/subscriptions" },
  workorder: { label: "Work order", color: "var(--volt)", mod: "manufacturing", to: "/mfg/workorders" },
  project: { label: "Project due", color: "var(--success)", mod: "projects", to: "/projects" },
  po: { label: "PO arrives", color: "var(--muted-foreground)", mod: "inventory", to: "/inventory/purchasing" },
  activity: { label: "Activity", color: "color-mix(in srgb, var(--foreground) 70%, var(--chart-2))", mod: "crm", to: "/crm/activities" },
}
interface Ev { id: string; type: Type; title: string; start: string; end: string; detail: string; status?: string }

/** Every dated thing in the enabled, visible modules, as calendar events. */
export function buildEvents(rows: Record<string, Row[]>, mods: string[]): Ev[] {
  const out: Ev[] = []
  const add = (type: Type, i: number, title: string, start: unknown, end: unknown, detail: string, status?: string) => {
    if (mods.includes(TYPES[type].mod) && start) out.push({ id: `${type}-${i}`, type, title, start: String(start), end: String(end || start), detail, status })
  }
  const live = (r: Row, ...skip: string[]) => !skip.includes(String(r.status))
  rows.leave.forEach((r, i) => live(r, "Rejected") && add("leave", i, `${r.who}, ${String(r.kind).toLowerCase()} leave`, r.from, r.to, `${r.days} days`, String(r.status)))
  rows.invoices.forEach((r, i) => live(r, "Paid", "Draft") && add("invoice", i, `${r.id} due, ${r.customer}`, r.due, r.due, money(Number(r.amount)), String(r.status)))
  rows.bills.forEach((r, i) => live(r, "Paid") && add("bill", i, `${r.id} due, ${r.vendor}`, r.due, r.due, `${money(Number(r.amount))}, ${r.category}`, String(r.status)))
  rows.deals.forEach((r, i) => live(r, "Won", "Lost") && add("deal", i, `${r.name} expected`, r.close, r.close, `${money(Number(r.value))}, ${r.customer}`, String(r.stage)))
  rows.quotes.forEach((r, i) => live(r, "Accepted", "Expired") && add("quote", i, `${r.id} valid until, ${r.customer}`, r.valid, r.valid, money(Number(r.total)), String(r.status)))
  rows.subscriptions.forEach((r, i) => add("renewal", i, `${r.account} renews`, r.renews, r.renews, `${r.plan}, ${money(Number(r.mrr))} per month`, String(r.status)))
  rows.workorders.forEach((r, i) => live(r, "Done") && add("workorder", i, `${r.id} ${r.product}`, r.start, r.due, `${r.qty} units on ${r.line}, ${r.progress}% done`, String(r.status)))
  rows.projects.forEach((r, i) => live(r, "Done") && add("project", i, `${r.name} due`, r.due, r.due, `${r.client}, ${r.progress}% done`, String(r.status)))
  rows.purchase.forEach((r, i) => live(r, "Received") && add("po", i, `${r.id} arrives, ${r.supplier}`, r.eta, r.eta, money(Number(r.total)), String(r.status)))
  rows.activities.forEach((r, i) => live(r, "Done") && add("activity", i, String(r.subject), r.due, r.due, `${r.kind}, ${r.customer}`, String(r.status)))
  return out
}

const pillStyle = (c: string) => ({ background: `color-mix(in srgb, ${c} 22%, transparent)`, boxShadow: `inset 3px 0 0 ${c}` })

function Details({ e }: { e: Ev }) {
  const t = TYPES[e.type]
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full" style={{ background: t.color }} />{t.label}{e.status && <> · {e.status}</>}</p>
      <PopoverTitle className="text-sm font-medium">{e.title}</PopoverTitle>
      <PopoverDescription>{e.start === e.end ? date(e.start) : `${date(e.start)} to ${date(e.end)}`}<br />{e.detail}</PopoverDescription>
      <Link to={t.to} className={cn(washPill, "mt-1 self-start")}>Open {t.label.toLowerCase()} screen<ChevronRight className="size-3.5" /></Link>
    </div>
  )
}

export function CalendarPage() {
  const rows = useData((s) => s.rows)
  const enabled = useConfig((s) => s.modules), role = useConfig((s) => s.role)
  const mods = visibleModules(enabled, role)
  const all = useMemo(() => buildEvents(rows, mods), [rows, enabled, role]) // eslint-disable-line react-hooks/exhaustive-deps
  const present = (Object.keys(TYPES) as Type[]).filter((k) => all.some((e) => e.type === k))
  const [off, setOff] = useState<Type[]>([])
  const [month, setMonth] = useState(monthOf(TODAY))
  const [focus, setFocus] = useState(TODAY)
  const phone = usePhone()
  const [pick, setView] = useState<"month" | "agenda" | null>(null)
  const view = pick ?? (phone ? "agenda" : "month")
  const [open, setOpen] = useState<string | null>(null)
  const evs = all.filter((e) => !off.includes(e.type))

  const first = addDays(month, -new Date(ts(month)).getUTCDay())
  const last = addMonths(month, 1)
  const weeks = Array.from({ length: Math.ceil((diff(first, last) + 0) / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)))
  const onDay = (d: string) => evs.filter((e) => e.start <= d && e.end >= d)

  const go = (d: string) => { setFocus(d); setMonth(monthOf(d)) }
  const key = (e: KeyboardEvent, d: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (step) { e.preventDefault(); const n = addDays(d, step); go(n); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-day="${n}"]`)?.focus()) }
    else if (e.key === "Enter" && e.target === e.currentTarget) { e.preventDefault(); setOpen(d) }
  }

  const agenda = useMemo(() => {
    const m0 = month, m1 = addDays(last, -1)
    const g = new Map<string, Ev[]>()
    evs.filter((e) => e.end >= m0 && e.start <= m1).forEach((e) => { const k = e.start < m0 ? m0 : e.start; g.set(k, [...(g.get(k) ?? []), e]) })
    return [...g.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
  }, [evs, month, last])

  const MAXL = 3
  const row = (wk: string[]) => {
    const [ws, we] = [wk[0], wk[6]]
    const lanes: (Ev | undefined)[][] = []
    evs.filter((e) => e.start <= we && e.end >= ws).sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end)).forEach((e) => {
      const a = e.start < ws ? 0 : diff(ws, e.start), b = e.end > we ? 6 : diff(ws, e.end)
      let l = lanes.findIndex((ln) => ln.slice(a, b + 1).every((x) => !x))
      if (l < 0) { lanes.push([]); l = lanes.length - 1 }
      for (let i = a; i <= b; i++) lanes[l][i] = e
    })
    return lanes
  }

  return (
    <Page title="Calendar" crumbs={[{ label: "Workspace" }]}
      actions={<div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => go(addMonths(month, -1))}><ChevronLeft /></Button>
        <Button variant="outline" onClick={() => go(TODAY)}>Today</Button>
        <Button variant="outline" size="icon" aria-label="Next month" onClick={() => go(addMonths(month, 1))}><ChevronRight /></Button>
      </div>}>
      <div className="flex flex-col gap-4">
        <Slab>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-xl font-medium tracking-[-0.02em]" aria-live="polite">{monthName(month)}</h2>
            <div role="group" aria-label="View" className="flex rounded-full bg-muted p-0.5">
              {(["month", "agenda"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                  className={cn("h-8 rounded-full px-4 pointer-coarse:h-10 text-[0.8125rem] font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring", view === v ? "bg-card text-foreground" : "text-muted-foreground")}>{v}</button>))}
            </div>
          </div>
          <ul role="group" aria-label="Filter by type" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {present.map((k) => {
              const on = !off.includes(k)
              return (
                <li key={k} className="shrink-0"><button type="button" aria-pressed={on} onClick={() => setOff(on ? [...off, k] : off.filter((x) => x !== k))}
                  className={cn("inline-flex h-8 items-center gap-2 rounded-full px-3 pointer-coarse:h-10 text-[0.8125rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "bg-muted text-foreground" : "text-muted-foreground line-through opacity-60")}>
                  <span className="size-2.5 rounded-full" style={{ background: TYPES[k].color }} />{TYPES[k].label}
                  <span className="num text-xs text-muted-foreground">{all.filter((e) => e.type === k).length}</span></button></li>)
            })}
          </ul>
        </Slab>

        {view === "month" && phone ? (
          <Slab>
            <div role="grid" aria-label={monthName(month)}>
              <div role="row" className="grid grid-cols-7 pb-2">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i} role="columnheader" className="label-caps text-center">{d}</div>)}</div>
              {weeks.map((wk) => (
                <div key={wk[0]} role="row" className="grid grid-cols-7">
                  {wk.map((d) => {
                    const inM = monthOf(d) === month, isToday = d === TODAY, list = onDay(d)
                    const types = [...new Set(list.map((e) => e.type))].slice(0, 4)
                    return (
                      <button key={d} type="button" role="gridcell" data-day={d} onClick={() => { setFocus(d); setOpen(d) }}
                        aria-label={`${date(d)}, ${list.length} events${isToday ? ", today" : ""}`}
                        className={cn("flex h-12 flex-col items-center justify-center gap-1 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring", !inM && "text-muted-foreground opacity-50")}>
                        <span className={cn("num grid size-7 place-items-center rounded-full text-sm", isToday && "bg-primary font-semibold text-primary-foreground")}>{Number(d.slice(8))}</span>
                        <span className="flex h-1.5 gap-0.5">{types.map((ty) => <span key={ty} className="size-1.5 rounded-full" style={{ background: TYPES[ty].color }} />)}</span>
                      </button>)
                  })}
                </div>))}
            </div>
          </Slab>
        ) : view === "month" ? (
          <Slab className="overflow-x-auto">
            <div role="grid" aria-label={monthName(month)} className="min-w-[44rem]">
              <div role="row" className="grid grid-cols-7 pb-2">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} role="columnheader" className="label-caps px-2">{d}</div>)}</div>
              <div className="flex flex-col gap-px overflow-hidden rounded-[12px] bg-muted">
                {weeks.map((wk) => {
                  const lanes = row(wk)
                  return (
                    <div key={wk[0]} role="row" className="grid grid-cols-7 gap-px">
                      {wk.map((d, col) => {
                        const inM = monthOf(d) === month, isToday = d === TODAY
                        const hidden = lanes.slice(MAXL).filter((ln) => ln[col]).length
                        return (
                          <div key={d} role="gridcell" data-day={d} tabIndex={d === focus ? 0 : -1} onFocus={() => setFocus(d)} onKeyDown={(e) => key(e, d)} onDoubleClick={() => setOpen(d)}
                            aria-label={`${date(d)}, ${onDay(d).length} events${isToday ? ", today" : ""}. Enter to open.`} aria-selected={d === focus}
                            className={cn("flex min-h-[7.5rem] flex-col gap-0.5 bg-card pb-1.5 outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", !inM && "bg-card/60 text-muted-foreground")}>
                            <span className={cn("num m-1.5 grid size-6 place-items-center rounded-full text-xs", isToday ? "bg-primary font-semibold text-primary-foreground" : !inM && "opacity-60")}>{Number(d.slice(8))}</span>
                            {lanes.slice(0, MAXL).map((ln, l) => {
                              const e = ln[col]
                              if (!e) return <div key={l} className="h-5" />
                              const starts = e.start === d || col === 0, ends = e.end === d || col === 6
                              const cont = !(e.start === d), contEnd = !(e.end === d)
                              return (
                                <Popover key={l}>
                                  <PopoverTrigger asChild>
                                    <button type="button" tabIndex={-1} aria-label={`${TYPES[e.type].label}: ${e.title}`} style={pillStyle(TYPES[e.type].color)}
                                      className={cn("h-5 truncate text-left text-[0.6875rem] leading-5 font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring", cont ? "rounded-l-none pl-2" : "ml-1 rounded-l-md pl-2", contEnd ? "rounded-r-none" : "mr-1 rounded-r-md", ends && "pr-1")}>
                                      {starts ? e.title : " "}
                                    </button>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-72"><Details e={e} /></PopoverContent>
                                </Popover>)
                            })}
                            {hidden > 0 && <button type="button" tabIndex={-1} onClick={() => setOpen(d)} className="mx-1 rounded-md px-1 text-left text-[0.6875rem] font-medium text-muted-foreground hover:bg-muted">+{hidden} more</button>}
                          </div>)
                      })}
                    </div>)
                })}
              </div>
            </div>
          </Slab>
        ) : (
          <Slab title="Agenda" sub={`${agenda.reduce((a, [, v]) => a + v.length, 0)} events in ${monthName(month)}`}>
            {agenda.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nothing scheduled this month.</p>}
            <div className="flex flex-col gap-5">
              {agenda.map(([d, list]) => (
                <section key={d} aria-label={date(d)} className="grid gap-2 md:grid-cols-[9rem_1fr]">
                  <h3 className={cn("num text-sm font-medium", d === TODAY && "text-volt-ink")}>{new Date(ts(d)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}{d === TODAY && " · Today"}</h3>
                  <ul className="flex flex-col gap-1.5">{list.map((e) => (
                    <li key={e.id}>
                      <Popover open={phone ? false : undefined}><PopoverTrigger asChild>
                        <button type="button" onClick={() => phone && setOpen(e.start < d ? d : e.start)} style={pillStyle(TYPES[e.type].color)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5 rounded-lg px-3 rounded-lg px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <span className="text-xs text-muted-foreground sm:min-w-24">{TYPES[e.type].label}</span><span className="font-medium">{e.title}</span>
                          <span className="num text-xs text-muted-foreground sm:ml-auto">{e.start === e.end ? e.detail : `${date(e.start)} to ${date(e.end)}`}</span>
                        </button></PopoverTrigger>
                        <PopoverContent className="w-72"><Details e={e} /></PopoverContent></Popover>
                    </li>))}</ul>
                </section>))}
            </div>
          </Slab>
        )}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{open && date(open)}</DialogTitle><DialogDescription>{open && onDay(open).length} events on this day</DialogDescription></DialogHeader>
          <ul className="flex flex-col gap-2">{open && onDay(open).map((e) => (
            <li key={e.id} style={pillStyle(TYPES[e.type].color)} className="rounded-lg px-3 py-2 text-sm"><Details e={e} /></li>))}</ul>
        </DialogContent>
      </Dialog>
    </Page>
  )
}
