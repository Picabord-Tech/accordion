import { useState } from "react"
import { Link } from "react-router"
import { Page, Slab } from "@/components/page"
import { Avatar } from "@/components/collab"
import { ago, TABLES, useActivity, type ActivityEvent } from "@/lib/activity"
import { useConfig } from "@/lib/config"
import { visibleModules } from "@/lib/roles"
import { cn } from "@/lib/utils"

const useVisible = () => {
  const { modules, role } = useConfig(), vis = visibleModules(modules, role)
  return useActivity((s) => s.events).filter((e) => !TABLES[e.table] || vis.includes(TABLES[e.table].mod))
}

const Item = ({ e }: { e: ActivityEvent }) => {
  const body = <><span className="font-medium">{e.actor}</span>{e.actor === "Automation" && <span className="ml-1.5 rounded-full bg-muted px-1.5 py-px text-[0.6875rem] font-medium text-muted-foreground">automation</span>} {e.verb}</>
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm pointer-coarse:py-3">
      <Avatar name={e.actor} />
      {e.to ? <Link to={e.to} className="min-w-0 flex-1 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : <span className="min-w-0 flex-1">{body}</span>}
      <time dateTime={e.at} className="shrink-0 text-xs text-muted-foreground">{ago(e.at)}</time>
    </li>
  )
}

export function ActivityWidget() {
  const ev = useVisible().slice(0, 6)
  return <ul className="flex flex-col divide-y divide-foreground/6">{ev.map((e) => <Item key={e.id} e={e} />)}</ul>
}

const day = (iso: string) => {
  const d = new Date(iso), n = new Date(), diff = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5)
  return diff <= 0 ? "Today" : diff === 1 ? "Yesterday" : d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
}

export function ActivityPage() {
  const all = useVisible()
  const [f, setF] = useState<string | null>(null)
  const tables = [...new Set(all.map((e) => e.table))]
  const ev = f ? all.filter((e) => e.table === f) : all
  const groups = ev.reduce<[string, ActivityEvent[]][]>((g, e) => {
    const k = day(e.at), last = g.at(-1)
    if (last?.[0] === k) last[1].push(e); else g.push([k, [e]])
    return g
  }, [])
  const chip = (on: boolean) => cn("h-8 shrink-0 rounded-full px-3 text-[0.8125rem] font-medium outline-none pointer-coarse:h-10 focus-visible:ring-2 focus-visible:ring-ring", on ? "bg-foreground text-background" : "bg-muted hover:bg-accent")
  return (
    <Page title="Activity" toolbar={
      <div role="group" aria-label="Filter by table" className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0">
        <button aria-pressed={!f} className={chip(!f)} onClick={() => setF(null)}>All</button>
        {tables.map((t) => <button key={t} aria-pressed={f === t} className={cn(chip(f === t), "capitalize")} onClick={() => setF(t)}>{(TABLES[t]?.noun ?? t).replace(/y$/, "ie")}s</button>)}
      </div>}>
      <div className="flex flex-col gap-4">
        {groups.map(([k, items]) => (
          <Slab key={k} title={k} sub={`${items.length} ${items.length === 1 ? "event" : "events"}`}>
            <ul className="flex flex-col divide-y divide-foreground/6">{items.map((e) => <Item key={e.id} e={e} />)}</ul>
          </Slab>
        ))}
        {!groups.length && <Slab><p className="py-8 text-center text-muted-foreground">No activity yet.</p></Slab>}
      </div>
    </Page>
  )
}
