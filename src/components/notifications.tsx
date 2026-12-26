import { useState } from "react"
import { Link } from "react-router"
import { Bell } from "@phosphor-icons/react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useConfig } from "@/lib/config"
import { PERSONA, TABLES } from "@/lib/activity"
import { mentions, useComments } from "@/lib/comments"
import { useData } from "@/lib/data"
import { visibleModules } from "@/lib/roles"
import { TEAM_ROLE, useNotices } from "@/lib/notices"
import type { Row } from "@/lib/seed"
import { cn } from "@/lib/utils"
import { useExceptionCount } from "@/lib/agent-log"

const ALERTS: { mod: string; to: string; key: string; test: (r: Row) => boolean; text: (n: number) => string }[] = [
  { mod: "finance", to: "/finance/invoices", key: "invoices", test: (r) => r.status === "Overdue", text: (n) => `${n} overdue invoice${n > 1 ? "s" : ""}` },
  { mod: "crm", to: "/crm/activities", key: "activities", test: (r) => r.status === "Overdue", text: (n) => `${n} overdue task${n > 1 ? "s" : ""}` },
  { mod: "inventory", to: "/inventory/products", key: "products", test: (r) => Number(r.stock) < Number(r.reorder), text: (n) => `${n} item${n > 1 ? "s" : ""} below reorder point` },
  { mod: "support", to: "/support/tickets", key: "tickets", test: (r) => r.status !== "Resolved" && (r.priority === "Urgent" || r.priority === "High"), text: (n) => `${n} urgent or high ticket${n > 1 ? "s" : ""} open` },
  { mod: "manufacturing", to: "/mfg/workorders", key: "workorders", test: (r) => r.status === "Delayed", text: (n) => `${n} delayed work order${n > 1 ? "s" : ""}` },
  { mod: "saas", to: "/saas/subscriptions", key: "subscriptions", test: (r) => r.status === "Past due", text: (n) => `${n} past-due subscription${n > 1 ? "s" : ""}` },
  { mod: "people", to: "/people/leave", key: "leave", test: (r) => r.status === "Pending", text: (n) => `${n} leave request${n > 1 ? "s" : ""} awaiting approval` },
]

export function NotificationBell({ side = "right", align = "start", className }: { side?: "right" | "bottom"; align?: "start" | "end"; className?: string }) {
  const [open, setOpen] = useState(false)
  const { modules, role } = useConfig()
  const rows = useData((s) => s.rows)
  const vis = visibleModules(modules, role)
  const alerts = ALERTS.filter((a) => vis.includes(a.mod))
    .map((a) => ({ ...a, n: (rows[a.key] ?? []).filter(a.test).length })).filter((a) => a.n > 0)
  const { list, read } = useComments()
  const me = PERSONA[role]
  const ments = list.filter((c) => mentions(c, me) && c.author !== me && !read.includes(c.id) && vis.includes(TABLES[c.table]?.mod))
  const exc = useExceptionCount()
  const notices = useNotices((s) => s.list).filter((n) => !n.read && (role === "owner" || TEAM_ROLE[n.team] === role))
  const total = alerts.reduce((n, a) => n + a.n, 0) + ments.length + notices.length + exc
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button data-tour="bell" aria-label={total ? `Notifications, ${total} need attention` : "Notifications"}
          className={cn("relative grid size-8 shrink-0 place-items-center rounded-full text-sidebar-foreground/70 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11", className)}>
          <Bell className="size-[1.125rem]" />
          {total > 0 && <span aria-hidden className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[0.625rem] leading-4 font-semibold text-white">{total}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} align={align} className="w-72 p-2">
        <p className="label-caps px-2 pt-1 pb-1.5">Needs attention</p>
        {exc > 0 && <Link to="/today" onClick={() => setOpen(false)} className="block rounded-[10px] px-2 py-2.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{exc} exception{exc > 1 ? "s" : ""} to decide on Today</Link>}
        {ments.map((c) => (
          <Link key={c.id} to={TABLES[c.table].to} onClick={() => setOpen(false)} className="block rounded-[10px] px-2 py-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <span className="font-medium">Mention:</span> {c.author} on {c.rowLabel}
          </Link>
        ))}
        {notices.map((n) => (
          <Link key={n.id} to={n.to ?? "/automations"} onClick={() => { useNotices.getState().markRead([n.id]); setOpen(false) }} className="block rounded-[10px] px-2 py-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <span className="font-medium">Automation:</span> {n.text}
          </Link>
        ))}
        {alerts.length || ments.length || exc || notices.length ? alerts.map((a) => (
          <Link key={a.key} to={a.to} onClick={() => setOpen(false)} className="block rounded-[10px] px-2 py-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{a.text(a.n)}</Link>
        )) : <p className="px-2 py-3 text-sm text-muted-foreground">You are all caught up.</p>}
      </PopoverContent>
    </Popover>
  )
}
