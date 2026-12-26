import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { Link } from "react-router"
import { ArrowLeft, Barcode, Bell, CalendarBlank, Check, CheckCircle, ListChecks, Minus, Plus, Sun, WifiSlash, WifiHigh, X } from "@phosphor-icons/react"
import { toast } from "sonner"
import { Status, Stat } from "@/components/kit"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import type { Row } from "@/lib/seed"
import { cn } from "@/lib/utils"

/** The signed-in field worker. Seeded rows (tickets, activities) are assigned to this person. */
const ME = "Priya Nair"
const TABS = [{ id: "today", label: "Today", icon: Sun }, { id: "tasks", label: "Tasks", icon: ListChecks }, { id: "scan", label: "Scan", icon: Barcode }, { id: "inbox", label: "Inbox", icon: Bell }] as const
type Tab = (typeof TABS)[number]["id"]
const today = () => new Date().toISOString().slice(0, 10)
const BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium outline-none transition-[background-color,scale] duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
const PRIMARY = `${BTN} bg-foreground text-background`
const SOFT = `${BTN} bg-muted hover:bg-accent`
const ICONBTN = "inline-flex size-11 items-center justify-center rounded-full bg-muted outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
const card = "rounded-[20px] bg-card p-4"

const useRows = (k: string) => useData((s) => s.rows[k]) ?? ([] as Row[])
const write = {
  add: (k: string, r: Row) => useData.setState((s) => ({ rows: { ...s.rows, [k]: [r, ...(s.rows[k] ?? [])] } })),
  patch: (k: string, match: (r: Row) => boolean, p: Row) => useData.setState((s) => ({ rows: { ...s.rows, [k]: (s.rows[k] ?? []).map((r) => (match(r) ? { ...r, ...p } : r)) } })),
}
const useMedia = (q: string) => useSyncExternalStore((cb) => { const m = matchMedia(q); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb) }, () => matchMedia(q).matches)
const buzz = () => navigator.vibrate?.(30)

interface Line { sku: string; name: string; bin: string; qty: number; done: boolean }
interface Task { id: string; kind: "pick" | "replen"; title: string; sub: string; lines: Line[] }

/** Pick lists from open orders (lines derived deterministically from the catalogue) plus low-stock replenishment. */
function useTasks(): Task[] {
  const orders = useRows("orders"), products = useRows("products"), picks = useRows("picks")
  return useMemo(() => {
    const done = new Set(picks.map((p) => `${p.task}|${p.sku}`))
    const open = orders.filter((o) => o.status === "Confirmed" || o.status === "Pending")
    const pickTasks: Task[] = open.map((o, i) => ({
      id: String(o.id), kind: "pick", title: String(o.id), sub: String(o.customer),
      lines: [0, 1, 2].map((k) => { const p = products[(i * 3 + k) % products.length]; return { sku: String(p.sku), name: String(p.name), bin: String(p.bin), qty: 1 + ((i + k) % 4), done: done.has(`${o.id}|${p.sku}`) } }),
    }))
    const rep: Task[] = products.filter((p) => Number(p.stock) < Number(p.reorder)).map((p) => ({
      id: `R-${p.sku}`, kind: "replen", title: `Replenish ${p.sku}`, sub: `${p.name} to bin ${p.bin}`,
      lines: [{ sku: String(p.sku), name: String(p.name), bin: String(p.bin), qty: Number(p.reorder) - Number(p.stock), done: done.has(`R-${p.sku}|${p.sku}`) }],
    }))
    return [...pickTasks, ...rep].filter((t) => !t.lines.every((l) => l.done) || picks.some((p) => p.task === t.id && p.at === "now"))
  }, [orders, products, picks])
}

/** Marks one line picked: logs the scan, takes stock off the shelf, closes the order when it was the last line. */
function commitScan(task: Task, sku: string) {
  const line = task.lines.find((l) => l.sku === sku && !l.done)!
  write.add("picks", { task: task.id, sku, qty: line.qty, who: ME, at: "now" })
  const prod = useData.getState().rows.products.find((p) => p.sku === sku)!
  write.patch("products", (p) => p.sku === sku, { stock: task.kind === "pick" ? Math.max(0, Number(prod.stock) - line.qty) : Number(prod.stock) + line.qty })
  if (task.kind === "pick" && task.lines.filter((l) => !l.done).length === 1) write.patch("orders", (o) => o.id === task.id, { status: "Fulfilled" })
}

function Scanner({ task, onClose }: { task?: Task; onClose: () => void }) {
  const products = useRows("products")
  const [v, setV] = useState("")
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [flash, setFlash] = useState(false)
  const want = task?.lines.filter((l) => !l.done) ?? []
  const chips = [...want.map((l) => l.sku), ...products.map((p) => String(p.sku)).filter((s) => !want.some((l) => l.sku === s)).slice(0, task ? 1 : 3)]
  const scan = (raw: string) => {
    const sku = raw.trim().toUpperCase()
    if (!sku) return
    const p = products.find((x) => x.sku === sku)
    if (!p) return setMsg({ ok: false, text: `${sku} is not in the catalogue.` })
    if (task && !want.some((l) => l.sku === sku)) return setMsg({ ok: false, text: `${sku} is not an open line on ${task.title}.` })
    if (task) commitScan(task, sku)
    buzz(); setFlash(true); setTimeout(() => setFlash(false), 450)
    setMsg({ ok: true, text: task ? `Picked ${sku}, ${p.name}` : `${p.name}: ${p.stock} on hand, bin ${p.bin}` }); setV("")
  }
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f) }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="Scanner" className="absolute inset-0 z-20 flex flex-col justify-end bg-black/50">
      <div className="flex flex-col gap-4 rounded-t-[28px] bg-popover p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:flex-1 max-sm:rounded-none max-sm:pt-[max(1.25rem,env(safe-area-inset-top))] md:mx-auto md:w-full md:max-w-lg">
        <div className="flex items-center"><h2 className="text-lg font-semibold">{task ? `Scan for ${task.title}` : "Scan a SKU"}</h2><button aria-label="Close scanner" onClick={onClose} className={`${ICONBTN} ml-auto`}><X className="size-5" /></button></div>
        <div aria-hidden className={cn("relative grid h-36 place-items-center max-sm:min-h-36 max-sm:flex-1 overflow-hidden rounded-2xl bg-neutral-900 transition-[box-shadow,scale] duration-300 motion-reduce:transition-none", flash && "scale-[1.03] shadow-[inset_0_0_0_4px_var(--success)]")}>
          <div className="relative h-20 w-56 rounded-lg border-2 border-white/70">
            <span className="absolute inset-x-2 top-1/2 h-0.5 bg-red-500/80 motion-safe:animate-pulse" />
          </div>
          {flash && <CheckCircle weight="fill" className="absolute size-14 text-success" />}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); scan(v) }} className="flex gap-2 max-[380px]:flex-col">
          <label className="sr-only" htmlFor="fld-sku">SKU</label>
          <Input id="fld-sku" autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Type a SKU, e.g. SKU-1001" className="h-11 flex-1 text-base" />
          <button type="submit" className={PRIMARY}>Scan SKU</button>
        </form>
        <div className="flex flex-wrap gap-2" aria-label="Sample barcodes">{chips.map((s) => <button key={s} onClick={() => scan(s)} className={`${SOFT} min-h-11 px-4 font-mono text-[0.8125rem]`}>{s}</button>)}</div>
        <p role="status" aria-live="polite" className={cn("min-h-5 text-sm", msg ? (msg.ok ? "text-success" : "text-destructive") : "text-muted-foreground")}>{msg?.text ?? "Point at a barcode, or tap a sample."}</p>
      </div>
    </div>
  )
}

function TaskCard({ t, onOpen }: { t: Task; onOpen: () => void }) {
  const left = t.lines.filter((l) => !l.done).length
  return (
    <button onClick={onOpen} className={`${card} flex min-h-16 w-full items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985]`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><ListChecks className="size-6" /></span>
      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{t.title}</span><span className="block truncate text-sm text-muted-foreground">{t.sub} · {left ? `${left} of ${t.lines.length} lines left` : "all picked"}</span></span>
      {t.kind === "replen" ? <Status v="Low stock" /> : <Status v={left ? "Pending" : "Done"} />}
    </button>
  )
}

function TaskDetail({ id, onBack, scan, pane }: { id: string; onBack: () => void; scan: (t: Task) => void; pane?: boolean }) {
  const t = useTasks().find((x) => x.id === id)
  if (!t) return <div className="flex flex-col gap-3"><button onClick={onBack} className={cn(SOFT, "self-start", pane && "md:hidden")}><ArrowLeft />Back</button><p className={card}>Task complete. Nice work.</p></div>
  const left = t.lines.filter((l) => !l.done).length
  return (
    <div className="flex flex-col gap-3">
      <button onClick={onBack} className={cn(SOFT, "self-start", pane && "md:hidden")}><ArrowLeft />Tasks</button>
      <div><h2 className="text-xl font-semibold">{t.title}</h2><p className="text-sm text-muted-foreground">{t.sub}</p></div>
      <ul className="flex flex-col gap-2">{t.lines.map((l) => (
        <li key={l.sku} className={cn(card, "flex min-h-16 items-center gap-3", l.done && "opacity-60")}>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", l.done ? "bg-success text-white" : "bg-muted")}>{l.done ? <Check weight="bold" /> : <span className="num text-sm">{l.qty}</span>}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{l.name}</span><span className="block text-sm text-muted-foreground"><span className="font-mono">{l.sku}</span> · bin <span className="font-mono">{l.bin}</span>{l.done && " · picked"}</span></span>
          <span className="num text-sm text-muted-foreground">×{l.qty}</span>
        </li>))}</ul>
      {left > 0 && <button onClick={() => scan(t)} className={PRIMARY}><Barcode className="size-5" />Scan SKU ({left} left)</button>}
    </div>
  )
}

function TimeLog() {
  const projects = useRows("projects"), sheets = useRows("timesheets")
  const [proj, setProj] = useState(String(projects.find((p) => p.status !== "Done")?.name ?? ""))
  const [h, setH] = useState(1)
  const [note, setNote] = useState("")
  const mine = sheets.filter((r) => r.who === ME && r.date === today())
  return (
    <div className="flex flex-col gap-3">
      <div className={`${card} flex flex-col gap-4`}>
        <h2 className="text-lg font-semibold">Quick log</h2>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Project
          <Select value={proj} onValueChange={setProj}><SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{projects.filter((p) => p.status !== "Done").map((p) => <SelectItem key={String(p.name)} value={String(p.name)}>{p.name}</SelectItem>)}</SelectContent></Select></label>
        <div className="flex items-center justify-between"><span className="text-sm font-medium" id="fld-h">Hours</span>
          <div role="group" aria-labelledby="fld-h" className="flex items-center gap-3">
            <button aria-label="Fewer hours" disabled={h <= 0.5} onClick={() => setH(h - 0.5)} className={`${ICONBTN}`}><Minus className="size-5" /></button>
            <output className="num w-12 text-center text-2xl font-semibold">{h}</output>
            <button aria-label="More hours" disabled={h >= 12} onClick={() => setH(h + 0.5)} className={`${ICONBTN}`}><Plus className="size-5" /></button>
          </div></div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Note<Input className="h-11" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you work on?" /></label>
        <button disabled={!proj} className={PRIMARY} onClick={() => { write.add("timesheets", { date: today(), who: ME, project: proj, hours: h, billable: "Yes", note: note.trim() || "Field log" }); buzz(); toast.success(`Logged ${h}h on ${proj}`); setNote("") }}>Save time</button>
      </div>
      <p className="label-caps px-1">Today, {mine.reduce((a, r) => a + Number(r.hours), 0)}h logged</p>
      {mine.length === 0 ? <p className="px-1 text-sm text-muted-foreground">Nothing logged yet today.</p> : mine.map((r, i) => <div key={i} className={`${card} flex items-center gap-3`}><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.project}</span><span className="block truncate text-sm text-muted-foreground">{r.note}</span></span><span className="num font-medium">{r.hours}h</span></div>)}
    </div>
  )
}

function Tickets() {
  const tickets = useRows("tickets")
  const [reply, setReply] = useState<string | null>(null)
  const [text, setText] = useState("")
  const mine = tickets.filter((t) => t.assignee === ME && t.status !== "Resolved")
  if (!mine.length) return <p className={card}>No tickets assigned to you. Enjoy the quiet.</p>
  return (
    <ul className="flex flex-col gap-3">{mine.map((t) => (
      <li key={String(t.id)} className={`${card} flex flex-col gap-3`}>
        <div className="flex items-start gap-2"><span className="min-w-0 flex-1"><span className="block font-medium">{t.subject}</span><span className="block text-sm text-muted-foreground"><span className="font-mono">{t.id}</span> · {t.customer}</span></span><Status v={String(t.priority)} /></div>
        {reply === t.id ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; write.patch("tickets", (x) => x.id === t.id, { status: "In progress" }); toast.success(`Reply sent on ${t.id}`); setReply(null); setText("") }}>
            <label className="sr-only" htmlFor={`rp-${t.id}`}>Reply</label>
            <Input id={`rp-${t.id}`} autoFocus className="h-11 flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" /><button className={PRIMARY}>Send</button></form>
        ) : (
          <div className="flex gap-2"><button className={`${SOFT} flex-1`} onClick={() => setReply(String(t.id))}>Reply</button>
            <button className={`${PRIMARY} flex-1`} onClick={() => { write.patch("tickets", (x) => x.id === t.id, { status: "Resolved" }); buzz(); toast.success(`${t.id} resolved`) }}><Check />Resolve</button></div>)}
      </li>))}</ul>
  )
}

function Approvals() {
  const exp = useRows("expenses"), leave = useRows("leave")
  const items = [
    ...exp.map((r, i) => ({ k: "expenses", i, r, title: `${r.who}, ${r.category}`, sub: `$${r.amount} · ${r.note}` })),
    ...leave.map((r, i) => ({ k: "leave", i, r, title: `${r.who}, ${r.kind} leave`, sub: `${r.days} days from ${r.from}` })),
  ].filter((x) => x.r.status === "Pending")
  const set = (x: (typeof items)[number], status: string) => { write.patch(x.k, (r) => r === x.r, { status }); buzz(); toast.success(`${status}: ${x.title}`) }
  if (!items.length) return <p className={card}>Nothing waiting for approval.</p>
  return <ul className="flex flex-col gap-3">{items.map((x) => (
    <li key={`${x.k}${x.i}`} className={`${card} flex flex-col gap-3`}>
      <span><span className="block font-medium">{x.title}</span><span className="block text-sm text-muted-foreground">{x.sub}</span></span>
      <div className="flex gap-2"><button className={`${SOFT} flex-1`} onClick={() => set(x, x.k === "leave" ? "Declined" : "Rejected")}>Reject</button><button className={`${PRIMARY} flex-1`} onClick={() => set(x, "Approved")}>Approve</button></div>
    </li>))}</ul>
}

function Appointments() {
  const acts = useRows("activities").filter((a) => (a.kind === "Call" || a.kind === "Meeting") && a.status !== "Done").sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 4)
  if (!acts.length) return null
  return <><p className="label-caps px-1">Next appointments</p>{acts.map((a, i) => <div key={i} className={`${card} flex items-center gap-3`}><CalendarBlank className="size-6 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.subject}</span><span className="block truncate text-sm text-muted-foreground">{a.kind} · {a.customer}</span></span><span className="num text-sm text-muted-foreground">{String(a.due).slice(5)}</span></div>)}</>
}

export function Field() {
  const industry = useConfig((s) => s.industry)
  const mfg = industry === "manufacturing", svc = industry === "services"
  const [tab, setTab] = useState<Tab>("today")
  const [open, setOpen] = useState<string | null>(null)
  const [scan, setScan] = useState<{ task?: Task } | null>(null)
  const [online, setOnline] = useState(true)
  const [sync, setSync] = useState<"synced" | "syncing">("synced")
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const toggle = () => { const n = !online; setOnline(n); if (n) { setSync("syncing"); timer.current = window.setTimeout(() => setSync("synced"), 1100) } }
  const tasks = useTasks(), picks = useRows("picks"), tickets = useRows("tickets"), sheets = useRows("timesheets")
  const exps = useRows("expenses"), leaves = useRows("leave")
  const pending = [...exps, ...leaves]
  const mineTickets = tickets.filter((t) => t.assignee === ME && t.status !== "Resolved")
  const hoursToday = sheets.filter((r) => r.who === ME && r.date === today()).reduce((a, r) => a + Number(r.hours), 0)
  const go = (t: Tab) => { setTab(t); setOpen(null) }
  // tablets and up: task list on the left, the open task on the right
  const wide = useMedia("(min-width: 768px)")
  useEffect(() => { const el = document.documentElement; el.style.overscrollBehavior = "none"; return () => { el.style.overscrollBehavior = "" } }, []) // no pull-to-refresh inside the app

  let body: ReactNode
  if (tab === "today") body = (
    <div className="flex flex-col gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">Hi, {ME.split(" ")[0]}</h1><p className="text-sm text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p></div>
      <div className="grid grid-cols-2 gap-3">
        {mfg ? <><Stat label="Pick lists" value={tasks.filter((t) => t.kind === "pick" && t.lines.some((l) => !l.done)).length} /><Stat label="Lines picked" value={picks.length} tone="success" /></>
          : svc ? <><Stat label="Hours today" value={hoursToday} /><Stat label="Entries" value={sheets.filter((r) => r.who === ME && r.date === today()).length} /></>
          : <><Stat label="My tickets" value={mineTickets.length} tone={mineTickets.length ? "danger" : "success"} /><Stat label="Approvals" value={pending.filter((r) => r.status === "Pending").length} /></>}
      </div>
      {mfg && tasks[0] && <><p className="label-caps px-1">Up next</p><TaskCard t={tasks[0]} onOpen={() => { setTab("tasks"); setOpen(tasks[0].id) }} /></>}
      {svc && <Appointments />}
      {!mfg && !svc && mineTickets[0] && <><p className="label-caps px-1">Up next</p><div className={card}><p className="font-medium">{mineTickets[0].subject}</p><p className="text-sm text-muted-foreground">{mineTickets[0].id} · {mineTickets[0].customer}</p><button className={`${PRIMARY} mt-3 w-full`} onClick={() => go("tasks")}>Open my tickets</button></div></>}
    </div>
  )
  else if (tab === "tasks") body = mfg && wide ? (
    <div className="grid h-full grid-cols-[19rem_1fr] gap-6">
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1"><h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        {tasks.length ? tasks.map((t) => <div key={t.id} className={cn("rounded-[20px]", (open ?? tasks[0].id) === t.id && "ring-2 ring-foreground")}><TaskCard t={t} onOpen={() => setOpen(t.id)} /></div>) : <p className={card}>All caught up.</p>}</div>
      <div className="min-h-0 overflow-y-auto overscroll-contain">{tasks.length ? <TaskDetail key={open ?? tasks[0].id} id={open ?? tasks[0].id} pane onBack={() => setOpen(null)} scan={(t) => setScan({ task: t })} /> : null}</div>
    </div>
  ) : mfg ? (open ? <TaskDetail id={open} onBack={() => setOpen(null)} scan={(t) => setScan({ task: t })} /> : (
    <div className="flex flex-col gap-3"><h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
      {tasks.length ? tasks.map((t) => <TaskCard key={t.id} t={t} onOpen={() => setOpen(t.id)} />) : <p className={card}>All caught up.</p>}</div>
  )) : svc ? <div className="flex flex-col gap-3"><h1 className="text-2xl font-semibold tracking-tight">Log time</h1><TimeLog /></div>
    : <div className="flex flex-col gap-3"><h1 className="text-2xl font-semibold tracking-tight">My tickets</h1><Tickets /></div>
  else if (tab === "scan") body = (
    <div className="flex flex-col gap-3"><h1 className="text-2xl font-semibold tracking-tight">Scan</h1>
      <button onClick={() => setScan({})} className={`${PRIMARY} min-h-16 text-lg`}><Barcode className="size-6" />Scan a SKU</button>
      <p className="text-sm text-muted-foreground">Look up stock and bin for any item. Inside a pick list, scanning marks the line picked.</p>
      <p className="label-caps px-1">Recent scans</p>
      {picks.length ? picks.slice(0, 6).map((p, i) => <div key={i} className={`${card} flex items-center gap-3`}><CheckCircle weight="fill" className="size-6 text-success" /><span className="min-w-0 flex-1"><span className="block font-mono text-sm">{p.sku}</span><span className="block truncate text-sm text-muted-foreground">{p.task}</span></span><span className="num text-sm">×{p.qty}</span></div>) : <p className="text-sm text-muted-foreground">No scans yet.</p>}
    </div>)
  else body = <div className="flex flex-col gap-3"><h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>{svc && <Appointments />}<p className="label-caps px-1">Approvals</p><Approvals /></div>

  return (
    <div className="grid min-h-dvh place-items-center bg-muted sm:p-6">
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground sm:h-[min(860px,calc(100dvh-3rem))] sm:w-[min(calc(100vw-3rem),880px)] sm:rounded-[44px] sm:ring-[10px] sm:ring-foreground/85 min-[1024px]:w-[min(calc(100vw-3rem),960px)]">
        <header className="flex shrink-0 items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <Link to="/" aria-label="Back to the desktop app" className={`${ICONBTN}`}><ArrowLeft className="size-5" /></Link>
          <span className="font-semibold">Field</span>
          <button onClick={toggle} aria-pressed={!online} aria-label={online ? "Go offline (simulated)" : "Go online (simulated)"} className={cn("ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium", online ? "bg-success/12 text-success" : "bg-warning/20 text-foreground")}>
            {online ? <WifiHigh className="size-4" /> : <WifiSlash className="size-4" />}{!online ? "Offline, saving here" : sync === "syncing" ? "Syncing…" : "Synced"}</button>
        </header>
        <main className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]", !(tab === "tasks" && mfg && wide) && "sm:[&>*]:mx-auto sm:[&>*]:max-w-xl")}>{body}</main>
        <nav aria-label="Field app" className="grid shrink-0 grid-cols-4 bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {TABS.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className={cn("grid h-8 w-14 place-items-center rounded-full", tab === t.id ? "bg-foreground text-background" : "text-muted-foreground")}><t.icon className="size-6" weight={tab === t.id ? "fill" : "regular"} /></span>
              <span className={tab === t.id ? "" : "text-muted-foreground"}>{t.label}</span></button>))}
        </nav>
        {scan && <Scanner task={scan.task} onClose={() => setScan(null)} />}
      </div>
    </div>
  )
}
