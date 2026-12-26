import { useMemo, useState, type ComponentType } from "react"
import { Link, useParams } from "react-router"
import { Briefcase, ClipboardText, Handshake, Lifebuoy, ListChecks, Receipt, Repeat, Tag } from "@phosphor-icons/react"
import { Page, Slab } from "@/components/page"
import { Stat, Status, type Col } from "@/components/kit"
import { Bars } from "@/pages/charts"
import { CreateDialog } from "@/components/create-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus } from "@/components/icons"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useData } from "@/lib/data"
import { useConfig } from "@/lib/config"
import { date, money, toneOf } from "@/lib/format"
import { SERIES, type Row } from "@/lib/seed"

type Icon = ComponentType<{ className?: string; weight?: "fill" | "regular" }>
const DAY = 864e5
const day = (s: unknown) => new Date(String(s) + "T00:00:00").getTime()
const num = (r: Row, k: string) => Number(r[k]) || 0

const DEAL_COLS: Col[] = [{ k: "name", h: "{Deal}", kind: "strong" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "stage", h: "Stage", kind: "status" }, { k: "value", h: "Value", kind: "money" }, { k: "owner", h: "Owner" }, { k: "close", h: "Expected close", kind: "date" }]
const INV_COLS: Col[] = [{ k: "id", h: "Invoice", kind: "mono" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "amount", h: "Amount", kind: "money" }, { k: "issued", h: "Issued", kind: "date" }, { k: "due", h: "Due", kind: "date" }, { k: "status", h: "Status", kind: "status" }]
const TKT_COLS: Col[] = [{ k: "id", h: "Ticket", kind: "mono" }, { k: "subject", h: "Subject", kind: "strong" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "priority", h: "Priority", kind: "status" }, { k: "assignee", h: "Assignee" }, { k: "opened", h: "Opened", kind: "date" }, { k: "status", h: "Status", kind: "status" }]

/** Health 0-100 from seeded signals; every deduction is listed so the score explains itself. */
function health(c: Row, d: { inv: Row[]; tix: Row[]; acts: Row[]; ord: Row[]; subs: Row[] }, now: number) {
  const f: { label: string; pts: number }[] = []
  const od = d.inv.filter((i) => i.status === "Overdue").length
  if (od) f.push({ label: `${od} overdue invoice${od > 1 ? "s" : ""}`, pts: -Math.min(45, od * 15) })
  const urg = d.tix.filter((t) => (t.priority === "Urgent" || t.priority === "High") && t.status !== "Resolved").length
  if (urg) f.push({ label: `${urg} open urgent/high ticket${urg > 1 ? "s" : ""}`, pts: -Math.min(30, urg * 12) })
  const late = d.acts.filter((a) => a.status === "Overdue" || (a.status === "Open" && day(a.due) < now)).length
  if (late) f.push({ label: `${late} overdue activit${late > 1 ? "ies" : "y"}`, pts: -Math.min(24, late * 8) })
  const last = Math.max(0, ...d.ord.map((o) => day(o.date)))
  const since = last ? Math.floor((now - last) / DAY) : null
  if (since === null) f.push({ label: "No orders yet", pts: -10 })
  else if (since > 120) f.push({ label: `${since} days since last order`, pts: -20 })
  else if (since > 60) f.push({ label: `${since} days since last order`, pts: -10 })
  const bad = d.subs.filter((s) => ["Churned", "Cancelled", "Past due"].includes(String(s.status))).length
  if (bad) f.push({ label: "Subscription not healthy", pts: -25 })
  if (c.status === "At risk") f.push({ label: "Flagged at risk", pts: -10 })
  if (c.status === "Churned") f.push({ label: "Churned", pts: -30 })
  return { score: Math.max(0, 100 + f.reduce((a, x) => a + x.pts, 0)), factors: f, since }
}

function Ring({ score }: { score: number }) {
  const tone = score >= 75 ? "var(--success)" : score >= 50 ? "var(--chart-4)" : "var(--destructive)"
  const label = score >= 75 ? "Healthy" : score >= 50 ? "Watch" : "At risk"
  return (
    <div role="img" aria-label={`Health score ${score} of 100, ${label}`} className="relative grid size-24 shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" className="size-24 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-muted" />
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" strokeLinecap="round" stroke={tone} strokeDasharray={`${(score / 100) * 97.4} 97.4`} /></svg>
      <div className="absolute text-center"><p className="num-hero text-2xl leading-none">{score}</p><p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{label}</p></div>
    </div>
  )
}

function Mini({ cols, rows, empty }: { cols: { h: string; cell: (r: Row) => React.ReactNode; right?: boolean }[]; rows: Row[]; empty: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <Table><TableHeader><TableRow>{cols.map((c) => <TableHead key={c.h} className={c.right ? "text-right" : undefined}>{c.h}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map((r, i) => <TableRow key={i}>{cols.map((c) => <TableCell key={c.h} className={c.right ? "num text-right" : undefined}>{c.cell(r)}</TableCell>)}</TableRow>)}</TableBody></Table>
  )
}

export function Customer360() {
  const name = decodeURIComponent(useParams().name ?? "")
  const rows = useData((s) => s.rows)
  const enabled = useConfig((s) => s.modules)
  const [creating, setCreating] = useState<"deals" | "invoices" | "tickets" | null>(null)
  const c = rows.customers.find((x) => x.name === name)
  const now = Date.now()
  const d = useMemo(() => {
    const by = (t: string, k: string) => (rows[t] ?? []).filter((r) => r[k] === name)
    return { deals: by("deals", "customer"), quotes: by("quotes", "customer"), ord: by("orders", "customer"), inv: by("invoices", "customer"), tix: by("tickets", "customer"), acts: by("activities", "customer"), proj: by("projects", "client"), subs: by("subscriptions", "account") }
  }, [rows, name])
  if (!c) return <Page title="Not found" crumbs={[{ label: "CRM" }, { label: "Customers", to: "/crm/customers" }]}><Slab><p className="text-sm">No customer called "{name}". <Link to="/crm/customers" className="underline">Back to customers</Link></p></Slab></Page>

  const h = health(c, d, now)
  // last 12 months ending this month: billed revenue and order count
  const buckets = Array.from({ length: 12 }, (_, i) => { const t = new Date(now); t.setDate(1); t.setMonth(t.getMonth() - (11 - i)); return { y: t.getFullYear(), m: t.getMonth(), x: SERIES.months[t.getMonth()] } })
  const inMonth = (s: unknown, b: { y: number; m: number }) => { const t = new Date(day(s)); return t.getFullYear() === b.y && t.getMonth() === b.m }
  const rev = buckets.map((b) => ({ x: b.x, rev: d.inv.filter((i) => i.status !== "Draft" && inMonth(i.issued, b)).reduce((a, i) => a + num(i, "amount"), 0) }))
  const ordN = buckets.map((b) => d.ord.filter((o) => inMonth(o.date, b)).length)
  const hasRev = rev.some((r) => r.rev > 0)
  const open = d.inv.filter((i) => i.status === "Open" || i.status === "Overdue")
  const pipeline = d.deals.filter((x) => x.stage !== "Won" && x.stage !== "Lost")
  const openTix = d.tix.filter((t) => t.status !== "Resolved")

  const T: Record<string, { icon: Icon; cls: string; label: string }> = {
    deal: { icon: Handshake, cls: "bg-chart-1/15 text-chart-1", label: "Deal" },
    quote: { icon: ClipboardText, cls: "bg-chart-2/15 text-chart-2", label: "Quote" },
    order: { icon: Tag, cls: "bg-chart-3/15 text-chart-3", label: "Order" },
    invoice: { icon: Receipt, cls: "bg-chart-4/15 text-chart-4", label: "Invoice" },
    ticket: { icon: Lifebuoy, cls: "bg-destructive/12 text-destructive", label: "Ticket" },
    activity: { icon: ListChecks, cls: "bg-chart-5/15 text-chart-5", label: "Activity" },
    project: { icon: Briefcase, cls: "bg-chart-6/15 text-chart-6", label: "Project" },
    sub: { icon: Repeat, cls: "bg-success/15 text-success", label: "Subscription" },
  }
  const ev: { t: keyof typeof T; when: string; text: string; status?: string; amt?: number }[] = [
    ...d.deals.map((r) => ({ t: "deal", when: String(r.close), text: String(r.name), status: String(r.stage), amt: num(r, "value") })),
    ...d.quotes.map((r) => ({ t: "quote", when: String(r.valid), text: `${r.id} valid until`, status: String(r.status), amt: num(r, "total") })),
    ...d.ord.map((r) => ({ t: "order", when: String(r.date), text: String(r.id), status: String(r.status), amt: num(r, "total") })),
    ...d.inv.map((r) => ({ t: "invoice", when: String(r.issued), text: `${r.id} issued`, status: String(r.status), amt: num(r, "amount") })),
    ...d.tix.map((r) => ({ t: "ticket", when: String(r.opened), text: String(r.subject), status: String(r.status) })),
    ...d.acts.map((r) => ({ t: "activity", when: String(r.due), text: `${r.kind}: ${r.subject}`, status: String(r.status) })),
    ...d.proj.map((r) => ({ t: "project", when: String(r.due), text: String(r.name), status: String(r.status), amt: num(r, "budget") })),
    ...d.subs.map((r) => ({ t: "sub", when: String(r.renews), text: `${r.plan} plan renews`, status: String(r.status), amt: num(r, "mrr") })),
  ].sort((a, b) => day(b.when) - day(a.when)) as never

  const tabs = [
    { id: "overview", label: "Overview", show: true },
    { id: "deals", label: "Deals & quotes", show: enabled.includes("crm") || enabled.includes("sales") },
    { id: "billing", label: "Billing", show: enabled.includes("finance") },
    { id: "support", label: "Support", show: enabled.includes("support") },
    { id: "projects", label: "Projects", show: enabled.includes("projects") },
  ].filter((x) => x.show)
  const creator = creating === "deals" ? { title: "New {deal}", cols: DEAL_COLS } : creating === "invoices" ? { title: "New invoice", cols: INV_COLS } : { title: "New ticket", cols: TKT_COLS }

  return (
    <Page title={name} crumbs={[{ label: "CRM" }, { label: "Customers", to: "/crm/customers" }]}
      actions={<>
        {enabled.includes("crm") && <Button variant="outline" onClick={() => setCreating("deals")}><Plus />New deal</Button>}
        {enabled.includes("finance") && <Button variant="outline" onClick={() => setCreating("invoices")}><Plus />New invoice</Button>}
        {enabled.includes("support") && <Button variant="outline" onClick={() => setCreating("tickets")}><Plus />New ticket</Button>}
      </>}>
      <div className="flex flex-col gap-4">
        <Slab>
          <div className="flex flex-wrap items-center gap-5">
            <div aria-hidden className="order-1 grid size-16 shrink-0 place-items-center rounded-full bg-foreground text-xl font-medium text-background">{name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</div>
            <div className="order-3 min-w-0 basis-full sm:order-2 sm:basis-0 sm:flex-1">
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-medium tracking-tight">{name}</h2><Status v={String(c.status)} /></div>
              <p className="mt-1 text-sm break-words text-muted-foreground">{String(c.contact)} · {String(c.email)}</p>
              <p className="text-sm text-muted-foreground">Owner {String(c.owner)} · Customer since {date(String(c.since))}</p>
              {h.factors.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{h.factors.map((f) => <li key={f.label}><Badge tone="amber">{f.label} ({f.pts})</Badge></li>)}</ul>}
            </div>
            <div className="order-2 ml-auto sm:order-3 sm:ml-0"><Ring score={h.score} /></div>
          </div>
        </Slab>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Lifetime value" value={money(num(c, "value"))} />
          <Stat label="Billed, last 12 months" value={money(rev.reduce((a, r) => a + r.rev, 0))} trend={hasRev ? rev.map((r) => r.rev) : undefined} />
          <Stat label="Open pipeline" value={money(pipeline.reduce((a, x) => a + num(x, "value"), 0))} hint={`${pipeline.length} deal${pipeline.length === 1 ? "" : "s"}`} />
          <Stat label="Outstanding" value={money(open.reduce((a, i) => a + num(i, "amount"), 0))} tone={open.some((i) => i.status === "Overdue") ? "danger" : undefined} hint={`${openTix.length} open ticket${openTix.length === 1 ? "" : "s"}`} />
        </div>
        <Tabs defaultValue="overview" className="gap-4">
          <TabsList>{tabs.map((x) => <TabsTrigger key={x.id} value={x.id}>{x.label}</TabsTrigger>)}</TabsList>
          <TabsContent value="overview" className="grid gap-4 lg:grid-cols-5">
            <Slab title="Timeline" sub="Everything for this customer, newest first" className="lg:col-span-3">
              {ev.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No activity yet.</p> : (
                <ol className="flex flex-col gap-3">
                  {ev.map((e, i) => { const m = T[e.t]; return (
                    <li key={i} className="flex items-center gap-3 text-[0.8125rem]">
                      <span className={`grid size-8 shrink-0 place-items-center rounded-full ${m.cls}`}><m.icon className="size-4" weight="fill" /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.text}</span><span className="text-muted-foreground">{m.label} · {date(e.when)}</span></span>
                      {e.status && <Badge tone={toneOf(e.status)} dot>{e.status}</Badge>}
                      {e.amt !== undefined && <span className="num w-20 text-right">{money(e.amt)}</span>}
                    </li>) })}
                </ol>)}
            </Slab>
            <Slab title="Billed by month" sub={hasRev ? "Issued invoices, last 12 months" : "No invoices issued in the last 12 months"} className="lg:col-span-2">
              {hasRev ? <Bars data={rev} keys={[{ k: "rev", color: "var(--chart-1)", name: "Billed" }]} h={240} /> : <Stat label="Orders, last 12 months" value={String(ordN.reduce((a, b) => a + b, 0))} />}
            </Slab>
          </TabsContent>
          <TabsContent value="deals" className="grid gap-4 lg:grid-cols-2">
            <Slab title="Deals"><Mini rows={d.deals} empty="No deals." cols={[{ h: "Deal", cell: (r) => String(r.name) }, { h: "Stage", cell: (r) => <Status v={String(r.stage)} /> }, { h: "Value", right: true, cell: (r) => money(num(r, "value")) }]} /></Slab>
            <Slab title="Quotes & orders"><Mini rows={[...d.quotes, ...d.ord]} empty="No quotes or orders." cols={[{ h: "Number", cell: (r) => String(r.id) }, { h: "Status", cell: (r) => <Status v={String(r.status)} /> }, { h: "Total", right: true, cell: (r) => money(num(r, "total")) }]} /></Slab>
          </TabsContent>
          <TabsContent value="billing"><Slab title="Invoices"><Mini rows={d.inv} empty="No invoices." cols={[{ h: "Invoice", cell: (r) => String(r.id) }, { h: "Issued", cell: (r) => date(String(r.issued)) }, { h: "Due", cell: (r) => date(String(r.due)) }, { h: "Status", cell: (r) => <Status v={String(r.status)} /> }, { h: "Amount", right: true, cell: (r) => money(num(r, "amount")) }]} />
            {d.subs.length > 0 && <p className="mt-3 text-[0.8125rem] text-muted-foreground">Subscription: {d.subs.map((s) => `${s.plan} (${money(num(s, "mrr"))}/mo, ${s.status})`).join(", ")}</p>}</Slab></TabsContent>
          <TabsContent value="support"><Slab title="Tickets"><Mini rows={d.tix} empty="No tickets." cols={[{ h: "Ticket", cell: (r) => String(r.id) }, { h: "Subject", cell: (r) => String(r.subject) }, { h: "Priority", cell: (r) => <Status v={String(r.priority)} /> }, { h: "Status", cell: (r) => <Status v={String(r.status)} /> }, { h: "Opened", cell: (r) => date(String(r.opened)) }]} /></Slab></TabsContent>
          <TabsContent value="projects"><Slab title="Projects"><Mini rows={d.proj} empty="No projects." cols={[{ h: "Project", cell: (r) => String(r.name) }, { h: "Progress", cell: (r) => `${r.progress}%` }, { h: "Status", cell: (r) => <Status v={String(r.status)} /> }, { h: "Budget", right: true, cell: (r) => money(num(r, "budget")) }]} /></Slab></TabsContent>
        </Tabs>
      </div>
      {creating && <CreateDialog open onOpenChange={(o) => !o && setCreating(null)} title={creator.title} dataKey={creating} cols={creator.cols}
        defaults={{ customer: name, ...(creating === "tickets" ? { assignee: String(c.owner) } : { owner: String(c.owner) }) }} />}
    </Page>
  )
}
