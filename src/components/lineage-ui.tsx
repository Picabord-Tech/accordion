import { ClockCounterClockwise, Info } from "@phosphor-icons/react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ago, useActivity } from "@/lib/activity"
import { date, money } from "@/lib/format"
import { DERIVED, type Lineage } from "@/lib/lineage"
import type { Col } from "@/components/kit"
import type { Row } from "@/lib/seed"

const btn = "relative inline-grid size-6 shrink-0 after:absolute after:-inset-2.5 pointer-coarse:after:content-['']  place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
const show = (c: Col, v: string) => (v === "" ? "empty" : c.kind === "money" ? money(Number(v)) : c.kind === "date" ? date(v) : v)

/** Small history icon beside a field: opens who changed it, when, and from what to what. */
export function FieldHistory({ table, label, col }: { table: string; label: string; col: Col }) {
  const events = useActivity((s) => s.events)
  const hits = events.filter((e) => e.table === table && e.rowLabel === label && e.changes?.some((c) => c.k === col.k))
  return (
    <Popover>
      <PopoverTrigger asChild><button type="button" className={btn} aria-label={`History of ${col.h}${hits.length ? `, ${hits.length} ${hits.length === 1 ? "change" : "changes"}` : ", no changes recorded"}`}>
        <span className="relative"><ClockCounterClockwise className="size-3.5" />{hits.length > 0 && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-volt-ink" />}</span></button></PopoverTrigger>
      <PopoverContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] max-h-[60dvh] overflow-y-auto text-[0.8125rem]" collisionPadding={12}>
        <p className="mb-2 text-xs font-medium text-muted-foreground">{col.h} history</p>
        {hits.length ? (
          <ol className="flex flex-col gap-2">{hits.map((e) => { const c = e.changes!.find((x) => x.k === col.k)!
            return <li key={e.id} className="flex flex-col"><span><span className="font-medium">{e.actor}</span> <time dateTime={e.at} className="text-xs text-muted-foreground">{ago(e.at)}</time></span>
              <span className="num">{show(col, c.from)} <span aria-label="changed to">→</span> {show(col, c.to)}</span></li> })}</ol>
        ) : <p className="text-muted-foreground">No edits recorded for this field.</p>}
      </PopoverContent>
    </Popover>
  )
}

/** Info icon on a computed value: the formula in words, with the inputs. */
export function WhyCalc({ item }: { item: Lineage }) {
  return (
    <Popover>
      <PopoverTrigger asChild><button type="button" className={btn} aria-label={`How was ${item.label} calculated`}><Info className="size-3.5" /></button></PopoverTrigger>
      <PopoverContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] max-h-[60dvh] overflow-y-auto text-[0.8125rem]" collisionPadding={12}>
        <p className="text-xs font-medium text-muted-foreground">How was this calculated</p>
        <p className="mt-1 font-medium">{item.label}: <span className="num">{item.value}</span></p>
        <p className="mt-1">{item.formula}</p>
        <ul className="mt-2 flex flex-col gap-0.5 text-muted-foreground">{item.inputs.map((i) => <li key={i}>{i}</li>)}</ul>
      </PopoverContent>
    </Popover>
  )
}

/** Computed values for a record (everything in DERIVED for its table), each with its formula. */
export function Calculated({ table, row, D, skip = [] }: { table: string; row: Row; D: Record<string, Row[]>; skip?: string[] }) {
  const items = Object.entries(DERIVED[table] ?? {}).filter(([k]) => !skip.includes(k)).map(([, f]) => f(row, D))
  if (!items.length) return null
  return (
    <section aria-label="Calculated values" className="flex flex-col gap-1">
      <h3 className="text-xs font-medium text-muted-foreground">Calculated</h3>
      <dl className="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 text-[0.8125rem]">
        {items.map((i) => <div key={i.label} className="col-span-3 grid grid-cols-subgrid items-center"><dt className="text-muted-foreground">{i.label}</dt><dd className="num font-medium">{i.value}</dd><WhyCalc item={i} /></div>)}
      </dl>
    </section>
  )
}
