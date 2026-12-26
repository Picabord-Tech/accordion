import { useEffect, useRef, useState, type ReactNode } from "react"
import { Page } from "@/components/page"
import { cn } from "@/lib/utils"
import { useData } from "@/lib/data"

/** The demo's "today": seeded dates cluster around it, so hubs measure ages and windows from here. */
export const TODAY = "2026-12-26"
const DAY = 864e5
export const dayNo = (s: string) => Math.round(Date.parse(s + "T00:00:00Z") / DAY)
export const addDays = (s: string, n: number) => new Date((dayNo(s) + n) * DAY).toISOString().slice(0, 10)
export const daysBetween = (a: string, b: string) => dayNo(b) - dayNo(a)
export const dow = (s: string) => new Date(s + "T00:00:00Z").getUTCDay()
export const short = (s: string) => new Date(s + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
export const initials = (n: string) => n.split(/[\s.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase()
const NONE: never[] = []
export const useRows = (k: string) => useData((s) => s.rows[k] ?? NONE)
export const num = (v: unknown) => Number(v) || 0
/** Group rows by a key and fold them into a number. */
export function group<T>(rows: T[], key: (r: T) => string, val: (r: T) => number = () => 1) {
  const m = new Map<string, number>()
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + val(r)))
  return [...m].map(([name, v]) => ({ name, v }))
}
export const PAL = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"]

/** A hub is a Page whose body is a calm stack of Stat tiles and Slabs. */
export const Hub = ({ title = "Overview", crumb, children }: { title?: string; crumb: string; children: ReactNode }) =>
  <Page title={title} crumbs={[{ label: crumb }]}><div className="flex flex-col gap-4">{children}</div></Page>
export const Grid = ({ cols = 2, children }: { cols?: 2 | 3; children: ReactNode }) =>
  <div className={cn("grid gap-4", cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>{children}</div>
export const Avatar = ({ name, className }: { name: string; className?: string }) =>
  <span aria-hidden className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[0.6875rem] font-medium text-foreground", className)}>{initials(name)}</span>

/** Horizontal scroller with a fade on whichever edge still has content, so wide grids announce themselves on touch. */
export function HScroll({ children, className, ...rest }: { children: ReactNode; className?: string } & React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ l: false, r: false })
  useEffect(() => {
    const el = ref.current!
    const f = () => setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
    f(); el.addEventListener("scroll", f, { passive: true })
    const ro = new ResizeObserver(f); ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => { el.removeEventListener("scroll", f); ro.disconnect() }
  }, [])
  return (
    <div className="relative">
      <div ref={ref} className={cn("overflow-x-auto overscroll-x-contain", className)} {...rest}>{children}</div>
      {edge.l && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-card to-transparent" />}
      {edge.r && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent" />}
    </div>)
}

type Part = { name: string; v: number; color: string }
/** Donut ring with a legend that carries colour, word, count and share. Pass `pct` instead of parts for a single-value ring. */
export function Ring({ parts, label, center, sub, size = 132, legend = true, money }: { parts: Part[]; label: string; center?: ReactNode; sub?: string; size?: number; legend?: boolean; money?: (n: number) => string }) {
  const total = parts.reduce((a, p) => a + p.v, 0), R = 40, C = 2 * Math.PI * R
  let off = 0
  return (
    <div className="flex flex-col gap-x-6 gap-y-4 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative mx-auto shrink-0 sm:mx-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${parts.map((p) => `${p.name} ${money ? money(p.v) : p.v}`).join(", ")}`} className="size-full -rotate-90">
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--muted)" strokeWidth="12" />
          {total > 0 && parts.filter((p) => p.v > 0).map((p) => {
            const len = (p.v / total) * C, el = <circle key={p.name} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="12" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} />
            off += len
            return el
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="num-hero text-xl leading-6">{center ?? total}</span>{sub && <span className="text-[0.6875rem] text-muted-foreground">{sub}</span>}
        </div>
      </div>
      {legend && (
        <ul className="grid w-full min-w-[9rem] flex-1 gap-2 text-sm sm:w-auto">
          {parts.map((p) => (
            <li key={p.name} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} /><span className="truncate">{p.name}</span>
              <span className="num ml-auto text-muted-foreground">{money ? money(p.v) : p.v}<span className="ml-1.5 text-xs">{total ? Math.round((p.v / total) * 100) : 0}%</span></span></li>))}
        </ul>)}
    </div>
  )
}

/** Horizontal bars: name, track, value. `mark` draws a tick (e.g. an allowance), `over` turns the bar red and adds the word. */
export function HBars({ items, label, fmt = String, max, color = "var(--chart-1)" }: {
  items: { name: string; v: number; sub?: string; color?: string; over?: boolean; mark?: number }[]; label: string; fmt?: (n: number) => string; max?: number; color?: string
}) {
  const m = max ?? Math.max(1, ...items.map((i) => i.v))
  return (
    <ul role="list" aria-label={label} className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.name} className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="min-w-0"><span className="block truncate">{i.name}</span>{i.sub && <span className="block truncate text-xs text-muted-foreground">{i.sub}</span>}</span>
          <span className="relative h-2 rounded-full bg-muted">
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (i.v / m) * 100)}%`, background: i.over ? "var(--destructive)" : i.color ?? color }} />
            {i.mark !== undefined && <span aria-hidden className="absolute -inset-y-1 w-px bg-foreground/60" style={{ left: `${(i.mark / m) * 100}%` }} />}
          </span>
          <span className={cn("num min-w-12 text-right", i.over && "text-destructive")}>{fmt(i.v)}{i.over && <span className="ml-1 text-xs font-medium">over</span>}</span>
        </li>))}
    </ul>
  )
}

/** Vertical columns with a value on top and a word underneath. */
export function Columns({ items, label, fmt = String, h = 120 }: { items: { name: string; v: number; color?: string }[]; label: string; fmt?: (n: number) => string; h?: number }) {
  const m = Math.max(1, ...items.map((i) => i.v))
  return (
    <ul role="list" aria-label={label} className="flex items-end gap-3" style={{ height: h + 40 }}>
      {items.map((i) => (
        <li key={i.name} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 text-xs">
          <span className="num text-muted-foreground">{fmt(i.v)}</span>
          <span className="w-full max-w-14 rounded-t-md" style={{ height: Math.max(3, (i.v / m) * h), background: i.color ?? "var(--chart-1)" }} />
          <span title={i.name} className="line-clamp-2 w-full text-center leading-tight text-muted-foreground">{i.name}</span>
        </li>))}
    </ul>
  )
}

/** Funnel: each step is a bar sized against the first, with its share of the top and its conversion from the step before. */
export function Funnel({ steps, label, fmt = String }: { steps: { name: string; v: number }[]; label: string; fmt?: (n: number) => string }) {
  const top = Math.max(1, steps[0]?.v ?? 1)
  return (
    <ol role="list" aria-label={label} className="flex flex-col gap-2">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].v : s.v
        return (
          <li key={s.name} className="grid grid-cols-[minmax(0,5.5rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,6.5rem)_1fr_auto]">
            <span className="truncate">{s.name}</span>
            <span className="h-7 rounded-md bg-muted"><span className="flex h-full items-center rounded-md px-2 text-xs font-medium text-white" style={{ width: `${Math.max(4, (s.v / top) * 100)}%`, background: PAL[i % PAL.length], opacity: 0.95 }} /></span>
            <span className="num text-right"><span>{fmt(s.v)}</span><span className="ml-2 text-xs text-muted-foreground">{Math.round((s.v / top) * 100)}%{i > 0 && <span className="hidden sm:inline"> · {prev ? Math.round((s.v / prev) * 100) : 0}% of prev.</span>}</span></span>
          </li>)
      })}
    </ol>
  )
}

export type HeatCell = { v: number; t?: string; c?: string; title?: string }
const step = (r: number) => (r <= 0 ? 0 : r < 0.25 ? 1 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4)
/** Heat grid: rows x columns. Every cell shows its value (or `t`), so colour is never the only signal. A cell's `c` overrides the ramp. */
export function HeatGrid({ rows, cols, cells, max, label, cell = "h-8", fmtLabel }: { rows?: string[]; cols: string[]; cells: HeatCell[][]; max?: number; label: string; cell?: string; fmtLabel?: string }) {
  const m = max ?? Math.max(1, ...cells.flat().map((c) => c.v))
  const n = cols.length
  return (
    <HScroll role="group" aria-label={label}>
      <div className="grid min-w-max items-center gap-1 text-xs" style={{ gridTemplateColumns: `${rows ? "minmax(6rem,auto) " : ""}repeat(${n}, minmax(2.25rem, 1fr))` }}>
        {rows && <span className="sticky left-0 z-10 bg-card" />}
        {cols.map((c, i) => <span key={i} className="truncate text-center text-muted-foreground">{c}</span>)}
        {cells.map((row, r) => [
          rows && <span key={`l${r}`} className="sticky left-0 z-10 max-w-32 truncate bg-card pr-2 text-sm">{rows[r]}</span>,
          ...row.map((c, i) => {
            const s = step(c.v / m)
            return (
              <span key={`${r}-${i}`} title={c.title ?? `${rows?.[r] ?? ""} ${cols[i]}: ${c.t ?? c.v}${fmtLabel ?? ""}`.trim()}
                className={cn("num flex items-center justify-center rounded-md text-[0.6875rem]", cell, (c.c ? (c.c.includes("chart-") || c.c.includes("destructive") ? "text-white" : "text-foreground") : s >= 3 ? "text-white" : "text-foreground"))}
                style={{ background: c.c ?? `var(--heat-${s})` }}>{c.t ?? (c.v ? Math.round(c.v * 10) / 10 : "")}</span>)
          }),
        ])}
      </div>
    </HScroll>
  )
}
/** Ramp legend for HeatGrid: fewer to more. */
export const HeatLegend = ({ lo = "Fewer", hi = "More" }: { lo?: string; hi?: string }) => (
  <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">{lo}{[0, 1, 2, 3, 4].map((i) => <span key={i} className="size-3 rounded-sm" style={{ background: `var(--heat-${i})` }} />)}{hi}</p>)

export type TLRow = { name: string; sub?: string; start: string; end: string; color: string; pct?: number; tag?: string }
/** Gantt-style bars on a shared date axis with a today marker; each row also prints its dates, so the bar is never the only signal. */
export function Timeline({ rows, label, today = TODAY }: { rows: TLRow[]; label: string; today?: string }) {
  const a = Math.min(...rows.map((r) => dayNo(r.start)), dayNo(today)), b = Math.max(...rows.map((r) => dayNo(r.end)), dayNo(today)), span = Math.max(1, b - a)
  const x = (d: number) => `${((d - a) / span) * 100}%`
  const t = dayNo(today)
  return (
    <HScroll role="group" aria-label={label}>
      <div className="min-w-[34rem]">
        <ul role="list" className="relative flex flex-col gap-2.5">
          {rows.map((r) => (
            <li key={r.name + r.start} className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 text-sm sm:grid-cols-[minmax(0,12rem)_1fr]">
              <span className="sticky left-0 z-10 min-w-0 bg-card pr-1"><span className="block truncate">{r.name}</span><span className="block truncate text-xs text-muted-foreground">{r.sub ?? `${short(r.start)} to ${short(r.end)}`}</span></span>
              <span className="relative h-5 rounded-full bg-muted/60">
                <span className="absolute inset-y-0 overflow-hidden rounded-full" style={{ left: x(dayNo(r.start)), width: `max(6px, calc(${x(dayNo(r.end))} - ${x(dayNo(r.start))}))`, background: `color-mix(in srgb, ${r.color} 35%, transparent)` }}>
                  <span className="block h-full rounded-full" style={{ width: `${r.pct ?? 100}%`, background: r.color }} />
                </span>
                {r.tag && <span className="absolute inset-y-0 flex items-center pl-2 text-[0.6875rem] font-medium" style={{ left: x(dayNo(r.end)) }}>{r.tag}</span>}
                <span aria-hidden className="absolute -inset-y-1 w-px bg-foreground/50" style={{ left: x(t) }} />
              </span>
            </li>))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 pl-[10.75rem] text-xs sm:pl-[12.75rem] text-muted-foreground"><span aria-hidden className="h-3 w-px bg-foreground/50" />Today, {short(today)} · {short(addDays("1970-01-01", a))} to {short(addDays("1970-01-01", b))}</p>
      </div>
    </HScroll>
  )
}

/** One number as a ring (e.g. progress, share), small enough for a card. */
export function Gauge({ pct, label, size = 64, color = "var(--chart-1)", children }: { pct: number; label: string; size?: number; color?: string; children?: ReactNode }) {
  const R = 40, C = 2 * Math.PI * R, p = Math.max(0, Math.min(100, pct))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${Math.round(pct)}%`} className="size-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--muted)" strokeWidth="12" />
        <circle cx="50" cy="50" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(p / 100) * C} ${C}`} />
      </svg>
      <span className="num absolute inset-0 flex items-center justify-center text-xs font-medium">{children ?? `${Math.round(pct)}%`}</span>
    </div>
  )
}

/** A plain list row used by the "recent" lists: avatar or icon, two lines, a value on the right. */
export const Item = ({ lead, a, b, c }: { lead: ReactNode; a: ReactNode; b?: ReactNode; c?: ReactNode }) => (
  <li className="flex items-center gap-3 py-2 text-sm"><span className="shrink-0">{lead}</span>
    <span className="min-w-0 flex-1"><span className="block truncate">{a}</span>{b && <span className="block truncate text-xs text-muted-foreground">{b}</span>}</span>
    {c && <span className="num shrink-0 text-right">{c}</span>}</li>)
