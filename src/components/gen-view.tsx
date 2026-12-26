import type { ReactNode } from "react"
import { StockBar } from "@/components/charts-mini"
import { ExplainBody } from "@/components/explain"
import { Bar, Stat, Status } from "@/components/kit"
import { Slab } from "@/components/page"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EXPLAINERS } from "@/lib/explain"
import { useLedger } from "@/lib/ledger"
import { useData } from "@/lib/data"
import { date, money } from "@/lib/format"
import { filterRows, type Gen, type GenBlock } from "@/lib/genui"
import type { Row } from "@/lib/seed"
import { useT } from "@/lib/use-t"
import { getAllScreens } from "@/modules/registry"
import { cn } from "@/lib/utils"
import { ProposalSet } from "@/components/proposal-card"

type Kpi = Extract<GenBlock, { type: "kpi" }>
const total = (rows: Row[], agg: "sum" | "count", field?: string) => (agg === "count" ? rows.length : rows.reduce((a, r) => a + Number(r[field ?? ""] ?? 0), 0))

function Block({ b, D }: { b: GenBlock; D: Record<string, Row[]> }) {
  const t = useT()
  if (b.type === "note") return <p className="rounded-[16px] bg-muted p-4 text-sm text-muted-foreground">{t(b.text)}</p>
  if (b.type === "kpi" || b.type === "proposals") return null
  if (b.type === "explain") return <Slab title={EXPLAINERS[b.id]?.(D, { paidExtra: useLedger.getState().paidExtra }).title ?? "Explain"}><ExplainBody id={b.id} /></Slab>
  const src = D[b.source]
  const list = getAllScreens().find((s) => s.list?.data === b.source)?.list
  if (!src || !list) return <p className="rounded-[16px] bg-muted p-4 text-sm text-destructive">This answer refers to data ({b.source}) that doesn't exist here.</p>
  const rows = filterRows(src, b.where)

  if (b.type === "bars") {
    const g = new Map<string, number>()
    for (const r of rows) g.set(String(r[b.groupBy]), (g.get(String(r[b.groupBy])) ?? 0) + (b.agg === "count" ? 1 : Number(r[b.field ?? ""] ?? 0)))
    const data = [...g].sort((a, c) => c[1] - a[1]).slice(0, 8), max = Math.max(1, ...data.map((d) => d[1]))
    return (
      <Slab title={t(b.title)}>
        {!data.length && <p className="text-sm text-muted-foreground">Nothing to show.</p>}
        <div className="flex flex-col gap-3">{data.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8rem_1fr_4.5rem] items-center gap-3 text-sm">
            <span className="truncate">{k}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-chart-1" style={{ width: `${(v / max) * 100}%` }} /></div>
            <span className="num text-right">{b.money ? money(v, true) : v}</span>
          </div>))}</div>
      </Slab>
    )
  }

  // table
  let cols = list.cols
  if (b.cols) cols = b.cols.map((k) => list.cols.find((c) => c.k === k)).filter((c): c is NonNullable<typeof c> => !!c)
  let out = rows
  if (b.sort) { const { k, dir } = b.sort; out = [...rows].sort((x, y) => (typeof x[k] === "number" ? Number(x[k]) - Number(y[k]) : String(x[k]).localeCompare(String(y[k]))) * (dir === "asc" ? 1 : -1)) }
  if (b.limit) out = out.slice(0, b.limit)
  const cell = (c: (typeof cols)[number], r: Row): ReactNode => {
    const v = r[c.k]
    return c.kind === "money" ? money(Number(v)) : c.kind === "date" ? date(String(v)) : c.kind === "status" ? <Status v={String(v)} /> : c.kind === "bar" ? <Bar pct={Number(v)} /> : c.kind === "level" ? <span className="flex items-center justify-end gap-2">{v}<StockBar onHand={Number(v)} reorder={Number(r.reorder)} /></span> : v
  }
  return (
    <Slab title={t(b.title)} sub={`${out.length} ${out.length === 1 ? "row" : "rows"}`}>
      <Table>
        <TableHeader><TableRow>{cols.map((c) => <TableHead key={c.k} className={cn((c.kind === "money" || c.kind === "num" || c.kind === "level") && "text-right")}>{t(c.h)}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {out.map((r, i) => <TableRow key={i}>{cols.map((c) => <TableCell key={c.k} className={cn((c.kind === "money" || c.kind === "num" || c.kind === "level") && "num text-right", c.kind === "strong" && "font-medium", c.kind === "mono" && "num text-muted-foreground")}>{cell(c, r)}</TableCell>)}</TableRow>)}
          {!out.length && <TableRow><TableCell colSpan={cols.length} className="py-8 text-center text-muted-foreground">Nothing matches right now.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </Slab>
  )
}

/** Renders a validated spec. Data is read live, so a pinned answer stays current. */
export function GenView({ spec }: { spec: Gen }) {
  const t = useT()
  const D = useData((s) => s.rows)
  const out: ReactNode[] = []
  for (let i = 0; i < spec.blocks.length; i++) {
    const b = spec.blocks[i]
    if (b.type === "kpi") {
      const run: Kpi[] = []
      while (i < spec.blocks.length && spec.blocks[i].type === "kpi") run.push(spec.blocks[i++] as Kpi)
      i--
      out.push(
        <div key={i} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {run.map((k) => { const rows = filterRows(D[k.source] ?? [], k.where); const v = total(rows, k.agg, k.field)
            return <Stat key={k.label} label={t(k.label)} value={k.money ? money(v, true) : v} tone={k.tone} /> })}
        </div>)
    } else if (b.type === "proposals") out.push(<ProposalSet key={i} kinds={b.kinds.length ? b.kinds : undefined} />)
    else out.push(<Block key={i} b={b} D={D} />)
  }
  return <div className="flex flex-col gap-4">{out}</div>
}
