import { useState } from "react"
import { usePhone } from "@/lib/use-media"
import { Link } from "react-router"
import { Sparkline } from "@/components/charts-mini"
import { RowDetail } from "@/components/row-detail"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Val } from "@/components/kit"
import { useT } from "@/lib/use-t"
import { useData } from "@/lib/data"
import { EXPLAINERS } from "@/lib/explain"
import { money } from "@/lib/format"
import { useLedger } from "@/lib/ledger"
import { getAllScreens } from "@/modules/registry"

const ROWS = 8

/** The explanation for one tile id: narrative, steps, contributors, source rows, trend. Also rendered inline by Ask. */
export function ExplainBody({ id }: { id: string }) {
  const D = useData((s) => s.rows), remove = useData((s) => s.remove), paidExtra = useLedger((s) => s.paidExtra)
  const t = useT()
  const [open, setOpen] = useState<number | null>(null)
  const fn = EXPLAINERS[id]
  if (!fn) return <p className="text-sm text-muted-foreground">There is no explanation for this figure yet.</p>
  const x = fn(D, { paidExtra })
  const list = getAllScreens().find((s) => s.list?.data === x.source.table)?.list
  const cols = list?.cols.slice(0, 3) ?? [], max = Math.max(1, ...x.breakdown.map((b) => Math.abs(b.v))), f = (n: number) => (x.isMoney ? money(n, true) : String(n))
  const all = D[x.source.table] ?? [], idx = open === null ? undefined : all[open]
  const h = "text-xs font-medium text-muted-foreground"
  return (
    <div className="flex flex-col gap-5 text-[0.8125rem]">
      <p className="text-sm leading-relaxed">{x.narrative}</p>
      <section aria-label="How it's calculated" className="flex flex-col gap-2">
        <h3 className={h}>How it's calculated</h3>
        <ol className="flex flex-col gap-1.5 rounded-[12px] bg-muted p-3">{x.steps.map((s, i) => <li key={i} className="flex gap-2"><span className="num text-muted-foreground">{i + 1}.</span><span>{s}</span></li>)}</ol>
      </section>
      {x.breakdown.length > 0 && (
        <section aria-label={x.breakdownTitle} className="flex flex-col gap-2">
          <h3 className={h}>{x.breakdownTitle}</h3>
          <ul className="flex flex-col gap-2">{x.breakdown.map((b) => (
            <li key={b.name} className="grid grid-cols-[minmax(0,8rem)_1fr_3.5rem] items-center gap-2">
              <span className="truncate" title={b.name}>{b.name}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${(Math.abs(b.v) / max) * 100}%`, background: b.color }} /></span>
              <span className="num text-right">{f(b.v)}</span>
            </li>))}</ul>
        </section>)}
      {x.trend && (
        <section aria-label="Trend" className="flex flex-col gap-2">
          <h3 className={h}>Trend, last 12 months</h3>
          <Sparkline data={x.trend} label={`${x.name}, last 12 months`} />
          {x.deltaText && <p className="text-muted-foreground">{x.deltaText}</p>}
        </section>)}
      <section aria-label="Contributing rows" className="flex flex-col gap-2">
        <h3 className={h}>Contributing rows <span className="font-normal">({x.source.rows.length} from {list ? list.data : x.source.table})</span></h3>
        {list && x.source.rows.length > 0 && (
          <Table>
            <TableHeader><TableRow>{cols.map((c) => <TableHead key={c.k}>{t(c.h)}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{x.source.rows.slice(0, ROWS).map((r, i) => (
              <TableRow key={i} className="cursor-pointer" onClick={() => setOpen(all.indexOf(r))}>
                {cols.map((c, j) => <TableCell key={c.k} className={c.kind === "money" ? "text-right" : undefined}>
                  {j === 0 ? <button type="button" className="rounded text-left font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`Open ${r[c.k]}`}
                    onClick={(e) => { e.stopPropagation(); setOpen(all.indexOf(r)) }}>{r[c.k]}</button> : <Val c={c} v={r[c.k]} />}</TableCell>)}
              </TableRow>))}</TableBody>
          </Table>)}
        {x.source.rows.length > ROWS && <p className="text-muted-foreground">and {x.source.rows.length - ROWS} more on the full screen.</p>}
      </section>
      <Link to={x.to} className="self-start text-[0.8125rem] font-medium text-volt-ink hover:underline">Open in {x.toLabel}</Link>
      {list && <RowDetail spec={list} row={idx} index={open !== null && idx ? open : null} onClose={() => setOpen(null)} onDelete={(i) => { remove(x.source.table, i); setOpen(null) }} />}
    </div>
  )
}

export default function ExplainSheet({ id, open, onOpenChange }: { id: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const D = useData((s) => s.rows), paidExtra = useLedger((s) => s.paidExtra)
  const x = EXPLAINERS[id]?.(D, { paidExtra })
  const phone = usePhone()
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={phone ? "bottom" : "right"} className="max-sm:max-h-[90dvh] max-sm:rounded-t-3xl max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-md">
        <SheetHeader className="max-sm:pr-14">
          <SheetTitle>{x?.title ?? "Explain"}</SheetTitle>
          <SheetDescription>Worked out from the rows in this workspace, not typed in.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6"><ExplainBody id={id} /></div>
      </SheetContent>
    </Sheet>
  )
}
