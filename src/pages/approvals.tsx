import { Link } from "react-router"
import { CheckCircle } from "@phosphor-icons/react"
import { Page, Slab, washPill } from "@/components/page"
import { Stat, Status } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { ChevronRight } from "@/components/icons"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { visibleModules } from "@/lib/roles"
import { date, money } from "@/lib/format"
import { expenseActions, invoiceActions, leaveActions, purchaseActions, quoteActions, ticketActions } from "@/lib/workflows"
import { useT } from "@/lib/use-t"
import type { Row } from "@/lib/seed"
import { TODAY } from "@/pages/calendar"

type Actions = NonNullable<import("@/components/kit").ListSpec["actions"]>
interface Group { id: string; title: string; mod: string; table: string; to: string; pick: (r: Row) => boolean; actions: Actions; head: (r: Row) => string; sub: (r: Row) => string; amount?: (r: Row) => number; since?: (r: Row) => string; status: (r: Row) => string }
const GROUPS: Group[] = [
  { id: "expenses", title: "Expenses to approve", mod: "finance", table: "expenses", to: "/finance/expenses", pick: (r) => r.status === "Pending", actions: expenseActions, head: (r) => `${r.who}, ${r.category}`, sub: (r) => String(r.note), amount: (r) => Number(r.amount), since: (r) => String(r.date), status: (r) => String(r.status) },
  { id: "leave", title: "Leave requests", mod: "people", table: "leave", to: "/people/leave", pick: (r) => r.status === "Pending", actions: leaveActions, head: (r) => `${r.who}, ${r.kind} leave`, sub: (r) => `${date(String(r.from))} to ${date(String(r.to))}, ${r.days} days`, status: (r) => String(r.status) },
  { id: "quotes", title: "Quotes awaiting a reply", mod: "sales", table: "quotes", to: "/sales/quotes", pick: (r) => r.status === "Sent" || r.status === "Draft", actions: quoteActions, head: (r) => `${r.id}, ${r.customer}`, sub: (r) => `Valid until ${date(String(r.valid))}, owner ${r.owner}`, amount: (r) => Number(r.total), status: (r) => String(r.status) },
  { id: "invoices", title: "Draft invoices to send", mod: "finance", table: "invoices", to: "/finance/invoices", pick: (r) => r.status === "Draft", actions: invoiceActions, head: (r) => `${r.id}, ${r.customer}`, sub: (r) => `Due ${date(String(r.due))}`, amount: (r) => Number(r.amount), since: (r) => String(r.issued), status: (r) => String(r.status) },
  { id: "po", title: "Purchase orders in draft", mod: "inventory", table: "purchase", to: "/inventory/purchasing", pick: (r) => r.status === "Draft", actions: purchaseActions, head: (r) => `${r.id}, ${r.supplier}`, sub: (r) => `${r.items} lines, ETA ${date(String(r.eta))}`, amount: (r) => Number(r.total), status: (r) => String(r.status) },
  { id: "tickets", title: "Urgent tickets with no owner", mod: "support", table: "tickets", to: "/support", pick: (r) => r.priority === "Urgent" && (!r.assignee || r.assignee === "Unassigned") && r.status !== "Resolved", actions: ticketActions, head: (r) => `${r.id}, ${r.subject}`, sub: (r) => String(r.customer), since: (r) => String(r.opened), status: (r) => String(r.priority) },
]

const days = (s: string) => Math.max(0, Math.round((Date.parse(TODAY) - Date.parse(s)) / 864e5))

/** Pending items across visible modules; also feeds the sidebar badge. */
function usePending() {
  const rows = useData((s) => s.rows)
  const mods = visibleModules(useConfig((s) => s.modules), useConfig((s) => s.role))
  return GROUPS.filter((g) => mods.includes(g.mod)).map((g) => ({ g, items: rows[g.table].map((r, i) => ({ r, i })).filter((x) => g.pick(x.r)) }))
}
export const useApprovalCount = () => usePending().reduce((a, x) => a + x.items.length, 0)

export function ApprovalsPage() {
  const groups = usePending()
  const t = useT()
  const upd = useData((s) => s.update)
  const all = groups.flatMap((x) => x.items.map((it) => ({ g: x.g, ...it })))
  const ages = all.map((a) => (a.g.since ? days(a.g.since(a.r)) : -1)).filter((n) => n >= 0)
  const oldest = ages.length ? Math.max(...ages) : null
  const value = all.reduce((a, x) => a + (x.g.amount?.(x.r) ?? 0), 0)

  return (
    <Page title="Approvals" crumbs={[{ label: "Workspace" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Awaiting a decision" value={all.length} hint={all.length ? `across ${groups.filter((x) => x.items.length).length} queues` : "nothing pending"} tone={all.length ? undefined : "success"} />
          <Stat label="Oldest waiting" value={oldest === null ? "None" : `${oldest} days`} hint="from the date it was raised" tone={oldest !== null && oldest > 7 ? "danger" : undefined} />
          <Stat label="Value awaiting" value={money(value, true)} hint="expenses, quotes, invoices, orders" />
          <Stat label="Queues" value={groups.length} hint="in your visible modules" />
        </div>
        {all.length === 0 && (
          <Slab className="items-center gap-2 py-16 text-center">
            <CheckCircle weight="fill" className="size-14 text-success" aria-hidden />
            <h2 className="text-xl font-medium">All caught up</h2>
            <p className="text-sm text-muted-foreground">Nothing is waiting for a decision.</p>
          </Slab>)}
        {groups.filter((x) => x.items.length).map(({ g, items }) => (
          <Slab key={g.id} title={`${g.title} (${items.length})`} aside={<Link to={g.to} className={washPill}>Open screen<ChevronRight className="size-3.5" /></Link>}>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map(({ r, i }) => {
                const acts = g.actions(r, { index: i, update: (p) => upd(g.table, i, p), add: (k, row) => useData.getState().add(k, row) })
                return (
                  <li key={`${g.id}-${i}`} className="flex flex-col gap-3 rounded-[16px] bg-muted/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-medium">{t(g.head(r))}</p>
                        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{t(g.sub(r))}</p>
                      </div>
                      <Status v={g.status(r)} />
                    </div>
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
                      <div>
                        {g.amount && <p className="num-hero text-2xl">{money(g.amount(r))}</p>}
                        {g.since && <p className="text-xs text-muted-foreground">Waiting {days(g.since(r))} days</p>}
                      </div>
                      <div className="flex flex-wrap justify-end gap-2 max-sm:w-full max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1">
                        {acts.map((a, n) => <Button key={a.label} size="sm" variant={n === 0 ? "default" : a.label === "Reject" ? "destructive" : "outline"} onClick={a.run}>{t(a.label)}</Button>)}
                      </div>
                    </div>
                  </li>)
              })}
            </ul>
          </Slab>))}
      </div>
    </Page>
  )
}
