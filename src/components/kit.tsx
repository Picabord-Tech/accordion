import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLocation, useSearchParams } from "react-router"
import { ArrowsDownUp, Columns as ColumnsIcon, PushPin, UploadSimple as Upload } from "@phosphor-icons/react"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { RowDetail } from "@/components/row-detail"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Table, useFade, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUpIcon, Download, MoreHorizontal, Plus, Search, Trash2, X } from "@/components/icons"
import { Sparkline, StockBar } from "@/components/charts-mini"
import { useT } from "@/lib/use-t"
import { date, money, toneOf } from "@/lib/format"
import { useData } from "@/lib/data"
import type { Row } from "@/lib/seed"
import { CustLink } from "@/components/cust-link"
import { CreateDialog } from "@/components/create-dialog"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Board, FilterBuilder, ImportWizard, condText, rowsToCsv } from "@/components/list-tools"
import { matches, useViews, type Cond, type Mode } from "@/lib/views"
import { download } from "@/lib/csv"
import { Kbd } from "@/components/ui/kbd"
import { typing, useCreateRequest, useUi } from "@/lib/ui-bus"
import { usePhone } from "@/lib/use-media"

export const Status = ({ v }: { v: string }) => <Badge tone={toneOf(v)} dot>{v}</Badge>

/**
 * KPI tile. With a `trend` (twelve readings ending in today's figure) it gains a coloured change chip and a
 * sparkline: green when the move is good, red when bad (`invert` for costs and overdue). Colour is paired with
 * an arrow and a signed percentage, so it is never the only cue.
 */
const ExplainSheet = lazy(() => import("@/components/explain"))
export function Stat({ label, value, hint, tone, trend, delta, invert, explain }: {
  label: string; value: ReactNode; hint?: ReactNode; tone?: "danger" | "success"; trend?: number[]; delta?: number; invert?: boolean
  /** id in lib/explain.ts: makes the tile open a "Why is this number what it is" sheet */
  explain?: string
}) {
  const [ex, setEx] = useState<"closed" | "open" | "shut">("closed")
  const fig = typeof value === "string" || typeof value === "number" ? String(value) : ""
  const d = delta ?? (trend && trend.length > 1 && trend.at(-2) ? ((trend.at(-1)! - trend.at(-2)!) / trend.at(-2)!) * 100 : undefined)
  const good = d === undefined ? undefined : invert ? d <= 0 : d >= 0
  const go = explain ? { role: "button" as const, tabIndex: 0, "aria-label": `${label}: ${fig}. Why is this ${fig}?`, onClick: () => setEx("open"),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setEx("open") } } } : {}
  return (
    <>
    <div {...go} className={cn("flex min-w-0 flex-col rounded-[16px] bg-card p-4", explain && "cursor-pointer transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}>
      <p className="truncate text-xs text-muted-foreground" title={label}>{label}</p>
      <p className={cn("num-hero mt-2 text-[clamp(1.25rem,6.4vw,1.5rem)] leading-7 break-words sm:text-2xl", tone === "danger" && "text-destructive", tone === "success" && "text-success")}>{value}</p>
      {(d !== undefined || hint) && (
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
          {d !== undefined && (
            <span className={cn("num inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-px font-medium", good ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive")}>
              {d >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}{d >= 0 ? "+" : "−"}{Math.abs(d).toFixed(Math.abs(d) < 10 ? 1 : 0)}%
            </span>)}
          {hint && <span className="min-w-0 text-muted-foreground">{hint}</span>}
        </p>)}
      {trend && <div className="mt-3"><Sparkline data={trend} label={`${label}, last 12 months`} className={good === false ? "text-destructive" : good ? "text-success" : undefined} /></div>}
    </div>
      {explain && ex !== "closed" && <Suspense fallback={null}><ExplainSheet id={explain} open={ex === "open"} onOpenChange={(o) => setEx(o ? "open" : "shut")} /></Suspense>}
    </>
  )
}

export function Bar({ pct, over }: { pct: number; over?: boolean }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${Math.round(pct)}%`}>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", over ? "bg-destructive" : "bg-chart-1")} style={{ width: `${Math.min(100, pct)}%` }} /></div>
      <span className="num text-xs text-muted-foreground">{Math.round(pct)}%</span>
    </div>
  )
}

export type Col = { k: string; h: string; kind?: "level" | "money" | "status" | "date" | "num" | "mono" | "bar" | "strong" | "customer"
  /** 1 = always shown, 2 = shown from lg up (a Columns menu adds it on tablets), 3 = same, listed last. Default: the first column, status and the first money column are 1, the rest 2. */
  priority?: 1 | 2 | 3 }
export interface ListSpec {
  data: string
  cols: Col[]
  /** column whose values become filter chips */
  filter?: string
  kpis?: (rows: Row[]) => { label: string; value: string; hint?: string; tone?: "danger" | "success" }[]
  cta?: string
  /** extra buttons in the row detail panel's footer */
  actions?: (row: Row, ctx: { index: number; update: (patch: Row) => void; add: (key: string, row: Row) => void }) => { label: string; run: () => void }[]
}

const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + Number(r[k]), 0)
export const S = { sum, money, count: (rows: Row[], k: string, v: string) => rows.filter((r) => r[k] === v).length }

/** Below lg, columns the reader has not asked for are hidden (priority 1 stays). */
const prio = (cols: Col[], c: Col) => c.priority ?? (c === cols[0] || c.kind === "status" || c === cols.find((x) => x.kind === "money") ? 1 : 2)
const STICKY = "sticky left-8 z-[1] bg-card group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted group-active/row:bg-muted shadow-[1px_0_0_var(--border)] lg:shadow-none"

function Cell({ c, r, cn: extra }: { c: Col; r: Row; cn?: string }) {
  const v = r[c.k]
  const k = (s?: string) => cn(s, extra)
  switch (c.kind) {
    case "money": return <TableCell className={k("num text-right")}>{money(Number(v))}</TableCell>
    case "num": return <TableCell className={k("num text-right")}>{v}</TableCell>
    case "mono": return <TableCell className={k("num text-muted-foreground")}>{v}</TableCell>
    case "date": return <TableCell className={k("whitespace-nowrap text-muted-foreground")}>{date(String(v))}</TableCell>
    case "status": return <TableCell className={k()}><Status v={String(v)} /></TableCell>
    case "bar": return <TableCell className={k()}><Bar pct={Number(v)} /></TableCell>
    case "level": return <TableCell className={k()}><span className="flex items-center justify-end gap-2"><span className="num">{v}</span><StockBar onHand={Number(v)} reorder={Number(r.reorder)} /></span></TableCell>
    case "strong": return <TableCell className={k("font-medium")}>{v}</TableCell>
    case "customer": return <TableCell className={k()}><CustLink name={String(v)} /></TableCell>
    default: return <TableCell className={k()}>{v}</TableCell>
  }
}

/** Phone row: the strong column on top, one or two key columns beneath, status and the money/number figure on the right. */
const RowCard = memo(function RowCard({ r, i, cols, on, onOpen, onToggle }: { r: Row; i: number; cols: Col[]; on: boolean; onOpen: (i: number) => void; onToggle: (i: number) => void }) {
  const title = cols.find((c) => c.kind === "strong") ?? cols[0]
  const status = cols.find((c) => c.kind === "status" && c !== title)
  const fig = cols.find((c) => c.kind === "money") ?? cols.find((c) => c.kind === "num" || c.kind === "level")
  const sub = cols.filter((c) => c !== title && c !== status && c !== fig && c.kind !== "bar" && c.kind !== "level").slice(0, 2)
  const text = (c: Col) => (c.kind === "money" ? money(Number(r[c.k])) : c.kind === "date" ? date(String(r[c.k])) : String(r[c.k]))
  return (
    <li data-state={on ? "selected" : undefined} className="flex items-stretch border-b last:border-0 data-[state=selected]:bg-muted">
      <label className="grid w-12 shrink-0 place-items-center"><Checkbox aria-label={`Select ${r[title.k]}`} checked={on} onCheckedChange={() => onToggle(i)} /></label>
      <button type="button" onClick={() => onOpen(i)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pr-3 text-left outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[0.9375rem] font-medium">{String(r[title.k])}</span>
          {sub.length > 0 && <span className="truncate text-[0.8125rem] text-muted-foreground">{sub.map(text).join(" · ")}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {status && <Status v={String(r[status.k])} />}
          {fig && <span className="num text-[0.9375rem] font-medium">{fig.kind === "money" ? money(Number(r[fig.k])) : String(r[fig.k])}</span>}
        </span>
      </button>
    </li>
  )
})

/** A value formatted like its table cell, for the detail panel. */
export function Val({ c, v }: { c: Col; v: string | number }) {
  switch (c.kind) {
    case "money": return <span className="num">{money(Number(v))}</span>
    case "date": return <>{date(String(v))}</>
    case "status": return <Status v={String(v)} />
    case "bar": return <Bar pct={Number(v)} />
    case "strong": return <span className="font-medium">{v}</span>
    case "customer": return <CustLink name={String(v)} />
    case "level": return <span className="flex items-center gap-2"><span className="num">{v}</span></span>
    case "num": case "mono": return <span className="num">{v}</span>
    default: return <>{v}</>
  }
}

const NUMERIC = ["money", "num", "bar", "level"]
const cmp = (c: Col, a: Row, b: Row) => NUMERIC.includes(c.kind ?? "") ? Number(a[c.k]) - Number(b[c.k]) : String(a[c.k]).localeCompare(String(b[c.k]), undefined, { numeric: true }) // dates are ISO strings

/** One table row, memoised so a highlight move, selection or search keystroke only re-renders the rows whose own props changed. */
const DataRow = memo(function DataRow({ r, i, cols, hide, hl, on, onOpen, onToggle }: { r: Row; i: number; cols: Col[]; hide: Set<string>; hl: boolean; on: boolean; onOpen: (i: number) => void; onToggle: (i: number) => void }) {
  return (
    <TableRow tabIndex={0} data-state={on ? "selected" : undefined} data-hl={hl ? "true" : undefined} aria-current={hl ? "true" : undefined} className="cursor-pointer data-[hl=true]:bg-muted data-[hl=true]:shadow-[inset_3px_0_0_var(--color-foreground)]" onClick={() => onOpen(i)}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) { e.preventDefault(); onOpen(i) } }}>
      <TableCell className="sticky left-0 z-[1] w-8 bg-card group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted group-active/row:bg-muted" onClick={(e) => e.stopPropagation()}>
        <Checkbox aria-label={`Select ${r[cols[0].k]}`} checked={on} onCheckedChange={() => onToggle(i)} />
      </TableCell>
      {cols.map((c, n) => <Cell key={c.k} c={c} r={r} cn={cn(hide.has(c.k) && "max-lg:hidden", n === 0 && STICKY)} />)}
    </TableRow>
  )
})

export function ListScreen(props: { title: string; crumb: string; spec: ListSpec }) {
  return <ListScreenInner key={props.spec.data} {...props} /> // a fresh workspace per screen
}

function ListScreenInner({ title, crumb, spec }: { title: string; crumb: string; spec: ListSpec }) {
  const t = useT()
  const all = useData((s) => s.rows[spec.data])
  const { remove, insertAt, update } = useData.getState()
  const { views, modes, save, patch, remove: dropView, setMode } = useViews()
  const [sp, setSp] = useSearchParams()
  const { pathname } = useLocation()
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [q, setQ] = useState("")
  const [f, setF] = useState("All")
  const [conds, setConds] = useState<Cond[]>([])
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null)
  const [sel, setSel] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState<number | null>(null)
  const [hl, setHl] = useState(-1)
  const [confirm, setConfirm] = useState<number[] | null>(null)
  const [extra, setExtra] = useState<Set<string>>(new Set()) // low-priority columns the reader switched on (below lg)
  const phone = usePhone()
  const vfade = useFade(), cfade = useFade()
  const [naming, setNaming] = useState<{ id?: string; name: string } | null>(null)
  const mode: Mode = spec.filter ? modes[spec.data] ?? "table" : "table"
  const mine = views.filter((x) => x.screen === spec.data)
  const vid = sp.get("view")
  const active = mine.find((x) => x.id === vid)
  // selecting a view (tab, sidebar link or shared URL) applies it; "All" clears the working state
  useEffect(() => {
    setQ(active?.q ?? ""); setF(active?.f ?? "All"); setConds(active?.filters ?? []); setSort(active?.sort ?? null)
    if (active) setMode(spec.data, active.mode)
    setSel(new Set())
  }, [active?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const chips = useMemo(() => (spec.filter ? ["All", ...new Set(all.map((r) => String(r[spec.filter!])))] : []), [all, spec.filter])
  // each row carries its real index in the store array through search, filter and sort
  const rows = useMemo(() => {
    const list = all.map((r, i) => ({ r, i })).filter(({ r }) => (f === "All" || r[spec.filter!] === f) && conds.every((c) => matches(r, c, spec.cols)) && Object.values(r).join(" ").toLowerCase().includes(q.toLowerCase()))
    const c = sort && spec.cols.find((x) => x.k === sort.k)
    return c ? list.sort((a, b) => sort!.dir * cmp(c, a.r, b.r)) : list
  }, [all, f, q, conds, sort, spec.cols, spec.filter])
  const kpis = spec.kpis?.(all)
  const hide = useMemo(() => new Set(spec.cols.filter((c) => prio(spec.cols, c) > 1 && !extra.has(c.k)).map((c) => c.k)), [spec.cols, extra])
  const optional = spec.cols.filter((c) => prio(spec.cols, c) > 1).sort((a, b) => prio(spec.cols, a) - prio(spec.cols, b))
  const right = (k: Col["kind"]) => k === "money" || k === "num" || k === "level"
  const cycle = (k: string) => setSort(!sort || sort.k !== k ? { k, dir: 1 } : sort.dir === 1 ? { k, dir: -1 } : null)
  const shown = rows.filter(({ i }) => sel.has(i)).length
  const toggle = useCallback((i: number) => setSel((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n }), [])
  const state = { q, f, filters: conds, sort, mode }
  const dirty = !!active && JSON.stringify({ q: active.q, f: active.f, filters: active.filters, sort: active.sort, mode: active.mode }) !== JSON.stringify(state)
  const pick = (id?: string) => setSp((p) => { const n = new URLSearchParams(p); if (id) n.set("view", id); else n.delete("view"); return n }, { replace: true })
  const commitName = () => {
    const name = naming?.name.trim()
    if (!name) return
    if (naming?.id) patch(naming.id, { name })
    else { const id = crypto.randomUUID(); save({ id, screen: spec.data, path: pathname, name, ...state }); pick(id) }
    setNaming(null)
  }
  const exportCsv = (list: Row[], suffix = "") => { download(`${spec.data}${suffix}.csv`, rowsToCsv(spec.cols, list, t)); toast.success(`Exported ${list.length} ${list.length === 1 ? "row" : "rows"}`) }
  const del = (idx: number[]) => {
    const gone = [...idx].sort((a, b) => a - b).map((i) => ({ i, row: all[i] }))
    ;[...gone].reverse().forEach(({ i }) => remove(spec.data, i))
    setSel(new Set()); setOpen(null); setConfirm(null)
    // ascending re-insert puts every row back at its old index
    toast(gone.length === 1 ? "Deleted 1 record" : `Deleted ${gone.length} records`, { action: { label: "Undo", onClick: () => gone.forEach(({ i, row }) => insertAt(spec.data, i, row)) } })
  }
  useCreateRequest(spec.data, () => setCreating(true))
  const exportReq = useUi((s) => s.exportReq), seen = useRef(exportReq)
  useEffect(() => { if (exportReq !== seen.current) { seen.current = exportReq; exportCsv(rows.map((x) => x.r)) } }, [exportReq]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setHl(-1), [q, f, conds, sort, mode])
  // j/k move a row highlight, Enter opens it, Esc clears it; quiet while typing or when a panel is open
  useEffect(() => {
    if (mode === "board") return
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return
      if (e.key === "j" || e.key === "k") { e.preventDefault(); setHl((h) => Math.max(0, Math.min(rows.length - 1, h + (e.key === "j" ? 1 : -1)))) }
      else if (e.key === "Enter" && hl >= 0 && rows[hl] && e.target === document.body) { e.preventDefault(); setOpen(rows[hl].i) }
      else if (e.key === "Escape") { setHl(-1); setSel(new Set()) }
    }
    addEventListener("keydown", on)
    return () => removeEventListener("keydown", on)
  }, [rows, hl, mode])
  useEffect(() => { if (hl >= 0) document.querySelector("tr[data-hl=true]")?.scrollIntoView({ block: "nearest" }) }, [hl])
  const tab = (on: boolean) => cn("h-8 shrink-0 rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors max-sm:h-10 pointer-coarse:h-11 pointer-coarse:px-4 active:scale-[0.97]", on ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-accent active:bg-accent")
  const hideBar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  return (
    <Page title={title} crumbs={[{ label: crumb }]} actions={<>
      <Button variant="outline" onClick={() => setImporting(true)}><Upload />Import</Button>
      <Button variant="outline" onClick={() => exportCsv(rows.map((x) => x.r))}><Download />Export</Button>
      <Button onClick={() => setCreating(true)}><Plus />{t(spec.cta ?? "New")}<Kbd aria-hidden className="ml-1 hidden bg-background/20 text-inherit md:inline-flex">C</Kbd></Button></>}>
      <div className="flex flex-col gap-4">
        {kpis && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map((k) => <Stat key={k.label} {...k} label={t(k.label)} />)}</div>}
        <Slab className="max-sm:p-3">
          <div role="group" aria-label="Saved views" {...vfade} className={cn("mb-3 flex items-center gap-2 overflow-x-auto overscroll-x-contain sm:flex-wrap sm:overflow-visible", hideBar)}>
            <button type="button" aria-pressed={!active} onClick={() => pick()} className={tab(!active)}>All</button>
            {mine.map((v) => (
              <span key={v.id} className={cn("inline-flex shrink-0 items-center rounded-full", active?.id === v.id ? "bg-foreground text-background" : "bg-muted text-foreground")}>
                <button type="button" aria-pressed={active?.id === v.id} onClick={() => pick(v.id)} className="h-8 rounded-full pr-1 pl-3 text-[0.8125rem] font-medium whitespace-nowrap max-sm:h-10 pointer-coarse:h-11">{v.pinned && <PushPin weight="fill" className="mr-1 inline size-3" aria-label="Pinned" />}{v.name}</button>
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label={`${v.name} options`} className="mr-1 grid size-6 place-items-center rounded-full outline-none hover:bg-background/20 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-10"><MoreHorizontal /></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setNaming({ id: v.id, name: v.name })}>Rename</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => patch(v.id, { pinned: !v.pinned })}>{v.pinned ? "Unpin from sidebar" : "Pin to sidebar"}</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => { if (active?.id === v.id) pick(); dropView(v.id) }}>Delete view</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </span>))}
            <span className="flex-1 max-sm:hidden" />
            {dirty && <Button size="sm" variant="ghost" className="shrink-0 max-sm:h-10 pointer-coarse:h-11" onClick={() => { patch(active!.id, state); toast.success(`Updated "${active!.name}"`) }}>Update view</Button>}
            <Button size="sm" variant="outline" className="shrink-0 max-sm:h-10 pointer-coarse:h-11" onClick={() => setNaming({ name: "" })}>Save view</Button>
          </div>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} type="search" enterKeyHint="search" autoComplete="off" placeholder="Search  ( / )" aria-label="Search" aria-keyshortcuts="/" className="pl-9" />
            </div>
            {chips.length > 0 && (
              <div role="group" aria-label={`Filter by ${spec.filter}`} {...cfade} className={cn("flex min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain sm:contents", hideBar)}>
                {chips.map((c) => (
                  <button key={c} onClick={() => setF(c)} aria-pressed={f === c} className={tab(f === c)}>{c}</button>
                ))}
              </div>)}
            <span className="flex-1 max-sm:hidden" />
            <div className="flex items-center gap-2 sm:contents">
              <FilterBuilder cols={spec.cols} rows={all} onAdd={(c) => setConds([...conds, c])} />
              {phone && mode === "table" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-10 pointer-coarse:h-11"><ArrowsDownUp />Sort{sort ? `: ${t(spec.cols.find((c) => c.k === sort.k)?.h ?? "")}` : ""}</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-[60dvh]">
                    {spec.cols.map((c) => (
                      <DropdownMenuItem key={c.k} className="min-h-11" onSelect={() => setSort(sort?.k === c.k && sort.dir === 1 ? { k: c.k, dir: -1 } : { k: c.k, dir: 1 })}>
                        {t(c.h)}{sort?.k === c.k && <span className="ml-auto text-muted-foreground">{sort.dir === 1 ? "Ascending" : "Descending"}</span>}
                      </DropdownMenuItem>))}
                    {sort && <><DropdownMenuSeparator /><DropdownMenuItem className="min-h-11" onSelect={() => setSort(null)}>Clear sort</DropdownMenuItem></>}
                  </DropdownMenuContent>
                </DropdownMenu>)}
              {mode === "table" && optional.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="hidden sm:inline-flex max-lg:h-10 lg:hidden"><ColumnsIcon />Columns{extra.size ? ` (+${extra.size})` : ""}</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-h-[60dvh]">
                    {optional.map((c) => <DropdownMenuCheckboxItem key={c.k} className="min-h-10" checked={extra.has(c.k)} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => setExtra((x) => { const n = new Set(x); if (v) n.add(c.k); else n.delete(c.k); return n })}>{t(c.h)}</DropdownMenuCheckboxItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>)}
              {spec.filter && (
                <div role="group" aria-label="View mode" className="ml-auto inline-flex rounded-full bg-muted p-0.5 sm:ml-0">
                  {(["table", "board"] as const).map((m) => (
                    <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(spec.data, m)}
                      className={cn("h-7 rounded-full px-3 text-[0.8125rem] font-medium capitalize max-sm:h-9 pointer-coarse:h-10", mode === m ? "bg-card text-foreground" : "text-muted-foreground active:bg-accent")}>{m}</button>))}
                </div>)}
            </div>
          </div>
          {conds.length > 0 && (
            <div className="mb-3 flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Active filters">
              {conds.map((c, n) => (
                <span key={n} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-accent pr-1 pl-3 text-xs font-medium whitespace-nowrap max-sm:h-9">{condText(c, spec.cols, t)}
                  <button type="button" aria-label={`Remove filter ${condText(c, spec.cols, t)}`} onClick={() => setConds(conds.filter((_, j) => j !== n))} className="grid size-5 place-items-center rounded-full hover:bg-background/60 max-sm:size-7"><X className="size-3" /></button>
                </span>))}
              <Button size="sm" variant="ghost" className="shrink-0" onClick={() => setConds([])}>Clear filters</Button>
            </div>)}
          {sel.size > 0 && (
            <div role="region" aria-label="Bulk actions" className="mb-3 flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-4 text-[0.8125rem] max-md:sticky max-md:bottom-[calc(var(--bottom-bar,0px)+0.5rem)] max-md:z-20 max-md:order-last max-md:mt-3 max-md:mb-0 max-md:bg-popover max-md:shadow-(--float-shadow) max-md:ring-1 max-md:ring-foreground/10">
              <span className="font-medium" aria-live="polite">{sel.size} selected</span>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" className="pointer-coarse:h-11 pointer-coarse:min-w-11" aria-label="Export selected" onClick={() => exportCsv([...sel].sort((a, b) => a - b).map((i) => all[i]), "-selected")}><Download /><span className="max-sm:sr-only">Export selected</span></Button>
              <Button size="sm" variant="ghost" className="text-destructive pointer-coarse:h-11 pointer-coarse:min-w-11" aria-label="Delete selected" onClick={() => setConfirm([...sel])}><Trash2 /><span className="max-sm:sr-only">Delete</span></Button>
              <Button size="sm" variant="ghost" className="pointer-coarse:h-11 pointer-coarse:min-w-11" aria-label="Clear selection" onClick={() => setSel(new Set())}><X /><span className="max-sm:sr-only">Clear</span></Button>
            </div>
          )}
          {mode === "board" && spec.filter ? (
            <Board cols={spec.cols} rows={rows} all={all} by={spec.filter} onOpen={setOpen}
              onMove={(i, v) => { update(spec.data, i, { [spec.filter!]: v }); toast(`Moved to ${v || "None"}`) }} />
          ) : phone ? (
            <>
              <label className="flex min-h-11 items-center gap-3 border-b pl-4 text-[0.8125rem] text-muted-foreground">
                <Checkbox aria-label="Select all" checked={shown > 0 && (shown === rows.length ? true : "indeterminate")} onCheckedChange={(v) => setSel(v ? new Set(rows.map(({ i }) => i)) : new Set())} />
                {rows.length} {rows.length === 1 ? "record" : "records"}{sort ? `, sorted by ${t(spec.cols.find((c) => c.k === sort.k)?.h ?? "")}` : ""}
              </label>
              <ul>
                {rows.map(({ r, i }) => <RowCard key={i} r={r} i={i} cols={spec.cols} on={sel.has(i)} onOpen={setOpen} onToggle={toggle} />)}
                {!rows.length && <li className="py-10 text-center text-muted-foreground">Nothing matches.</li>}
              </ul>
            </>
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-[1] w-8 bg-card">
                  <Checkbox aria-label="Select all" checked={shown > 0 && (shown === rows.length ? true : "indeterminate")}
                    onCheckedChange={(v) => setSel(v ? new Set(rows.map(({ i }) => i)) : new Set())} />
                </TableHead>
                {spec.cols.map((c, n) => (
                  <TableHead key={c.k} className={cn(right(c.kind) && "text-right", hide.has(c.k) && "max-lg:hidden", n === 0 && STICKY)} aria-sort={sort?.k === c.k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                    <button type="button" onClick={() => cycle(c.k)} className={cn("inline-flex items-center gap-1 rounded-sm hover:text-muted-foreground pointer-coarse:min-h-11", right(c.kind) && "flex-row-reverse")}>
                      {t(c.h)}
                      {sort?.k === c.k && (sort.dir === 1 ? <ChevronUpIcon className="size-3" aria-hidden /> : <ChevronDown className="size-3" aria-hidden />)}
                    </button>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ r, i }, n) => <DataRow key={i} r={r} i={i} cols={spec.cols} hide={hide} hl={hl === n} on={sel.has(i)} onOpen={setOpen} onToggle={toggle} />)}
              {!rows.length && <TableRow><TableCell colSpan={spec.cols.length + 1} className="py-10 text-center text-muted-foreground">Nothing matches.</TableCell></TableRow>}
            </TableBody>
          </Table>)}
        </Slab>
      </div>
      <CreateDialog open={creating} onOpenChange={setCreating} title={spec.cta ?? "New"} dataKey={spec.data} cols={spec.cols} />
      <ImportWizard open={importing} onOpenChange={setImporting} data={spec.data} cols={spec.cols} title={title} />
      <RowDetail spec={spec} row={open === null ? undefined : all[open]} index={open} onClose={() => setOpen(null)} onDelete={(i) => setConfirm([i])} />
      <Dialog open={!!naming} onOpenChange={(o) => !o && setNaming(null)}>
        <DialogContent className="max-w-sm">
          <form onSubmit={(e) => { e.preventDefault(); commitName() }} className="flex flex-col gap-4">
            <DialogHeader><DialogTitle>{naming?.id ? "Rename view" : "Save view"}</DialogTitle><DialogDescription>{naming?.id ? "Give this view a new name." : "Keeps the current search, filters, sort and layout."}</DialogDescription></DialogHeader>
            <Input autoFocus aria-label="View name" placeholder="View name" autoComplete="off" enterKeyHint="done" maxLength={60} value={naming?.name ?? ""} onChange={(e) => setNaming({ ...naming!, name: e.target.value })} />
            <DialogFooter className="[&>button]:max-sm:h-11"><Button type="button" variant="ghost" onClick={() => setNaming(null)}>Cancel</Button><Button type="submit" disabled={!naming?.name.trim()}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {confirm?.length === 1 ? "this record" : `${confirm?.length} records`}?</AlertDialogTitle>
            <AlertDialogDescription>You can undo right after.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => confirm && del(confirm)}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  )
}
