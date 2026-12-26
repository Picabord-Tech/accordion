import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormError, FormFields, parseValues, toValues } from "@/components/form-fields"
import { Status, Val, type Col, type ListSpec } from "@/components/kit"
import { Pencil, Trash2 } from "@/components/icons"
import { Comments, Disclose, History, LastEdited } from "@/components/collab"
import { Calculated, FieldHistory, WhyCalc } from "@/components/lineage-ui"
import { DERIVED } from "@/lib/lineage"
import { labelOf } from "@/lib/activity"
import { useData } from "@/lib/data"
import { useT } from "@/lib/use-t"
import { fmt, money, scale, taxSplit } from "@/lib/format"
import { useConfig } from "@/lib/config"
import { usePhone } from "@/lib/use-media"
import type { Row } from "@/lib/seed"

const LINK = ["customer", "client", "account"]
const RELATED = ["deals", "quotes", "orders", "invoices", "tickets", "projects"]
const AMOUNT = ["value", "total", "amount", "budget", "mrr"]

/** Records in other tables whose customer/client/account column equals this row's customer (or, for customers, its name). */
function related(data: string, r: Row, rows: Record<string, Row[]>) {
  const name = data === "customers" ? r.name : r[LINK.find((k) => k in r) ?? ""]
  if (!name) return []
  return RELATED.filter((k) => k !== data).flatMap((k) => {
    const link = LINK.find((l) => rows[k]?.[0] && l in rows[k][0])
    const hits = link ? rows[k].filter((x) => x[link] === name) : []
    return hits.length ? [{ key: k, hits }] : []
  })
}

function InvoiceTax({ usd, row, D }: { usd: number; row: Row; D: Record<string, Row[]> }) {
  const { taxName, taxRate, taxInclusive } = useConfig()
  const x = taxSplit(usd), f = (n: number) => fmt(n / scale())
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-[12px] bg-muted p-3 text-[0.8125rem]">
      <dt className="text-muted-foreground">Subtotal</dt><dd className="num text-right">{f(x.sub)}</dd>
      <dt className="flex items-center gap-1 text-muted-foreground">{taxName ?? "Tax"} {taxRate}%{taxInclusive ? " (included)" : ""}<WhyCalc item={DERIVED.invoices.tax(row, D)} /></dt><dd className="num text-right">{f(x.tax)}</dd>
      <dt className="flex items-center gap-1 font-medium">Total<WhyCalc item={DERIVED.invoices.total(row, D)} /></dt><dd className="num text-right font-medium">{f(x.total)}</dd>
    </dl>
  )
}

/** Height and offset of what is actually visible: shrinks when the on-screen keyboard opens, so the composer is never covered. */
function useKeyboardBox(on: boolean) {
  const [box, set] = useState<{ height: number; top: number } | null>(null)
  useEffect(() => {
    const v = window.visualViewport
    if (!on || !v) return
    const f = () => set(innerHeight - v.height > 120 ? { height: v.height, top: v.offsetTop } : null)
    f(); v.addEventListener("resize", f); v.addEventListener("scroll", f)
    return () => { v.removeEventListener("resize", f); v.removeEventListener("scroll", f); set(null) }
  }, [on])
  return box
}

export function RowDetail({ spec, row, index, onClose, onDelete }: {
  spec: ListSpec; row: Row | undefined; index: number | null; onClose: () => void; onDelete: (i: number) => void
}) {
  const t = useT()
  const rows = useData((s) => s.rows)
  const update = useData((s) => s.update), add = useData((s) => s.add)
  const [edit, setEdit] = useState<Record<string, string> | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const open = index !== null && !!row
  const phone = usePhone()
  const kb = useKeyboardBox(open && phone)
  const close = () => { setEdit(null); setErr(null); onClose() }
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const p = parseValues(spec.cols, edit!, t)
    if ("err" in p) return setErr(p.err)
    update(spec.data, index!, p.row)
    toast.success("Changes saved")
    setEdit(null); setErr(null)
  }
  const rel = open ? related(spec.data, row, rows) : []
  const acts = open ? spec.actions?.(row, { index: index!, update: (patch) => update(spec.data, index!, patch), add }) ?? [] : []
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent className="max-sm:top-0! max-sm:h-dvh! max-sm:w-full! max-sm:max-w-none! max-sm:rounded-none! max-sm:gap-0 sm:max-w-md" style={kb && phone ? { top: kb.top, height: kb.height, bottom: "auto" } : undefined}>
        {open && (
          <form onSubmit={save} noValidate className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="relative z-10 border-b border-border/60 max-sm:min-h-14 max-sm:justify-center max-sm:py-2 max-sm:pr-28 max-sm:pl-4">
              {!edit && <Button type="button" variant="outline" size="sm" className="absolute top-1/2 right-14 -translate-y-1/2 pointer-coarse:h-11 sm:hidden" onClick={() => setEdit(toValues(spec.cols, row))}><Pencil />Edit</Button>}
              <SheetTitle className="truncate" title={String(row[spec.cols[0].k])}>{String(row[spec.cols[0].k])}</SheetTitle>
              <SheetDescription>{edit ? "Editing. Saved in this browser only." : "Details"}</SheetDescription>
              {!edit && <LastEdited table={spec.data} label={labelOf(row)} />}
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:gap-5 sm:pt-0">
              {edit ? (
                <>
                  <FormFields cols={spec.cols} rows={rows[spec.data]} v={edit} setV={setEdit} err={err} t={t} cls="grid gap-4" />
                  <FormError err={err} />
                </>
              ) : (
                <>
                  <Disclose title="Fields">
                  <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-[0.8125rem]">
                    {spec.cols.map((c: Col) => (
                      <div key={c.k} className="col-span-2 grid grid-cols-subgrid items-center">
                        <dt className="text-muted-foreground">{t(c.h)}</dt>
                        <dd className="flex min-w-0 items-center gap-1 justify-self-end text-right break-words"><Val c={c} v={row[c.k]} /><FieldHistory table={spec.data} label={labelOf(row)} col={c} /></dd>
                      </div>
                    ))}
                  </dl>
                  </Disclose>
                  {spec.data === "invoices" && <InvoiceTax usd={Number(row.amount)} row={row} D={rows} />}
                  <Calculated table={spec.data} row={row} D={rows} skip={["tax", "total"]} />
                  {rel.length > 0 && (
                    <Disclose title="Related" count={rel.reduce((a, x) => a + x.hits.length, 0)} open={!phone}>
                      {rel.map(({ key, hits }) => (
                        <div key={key} className="flex flex-col gap-1 rounded-[12px] bg-muted p-3">
                          <p className="text-xs font-medium capitalize">{key} <span className="text-muted-foreground">({hits.length})</span></p>
                          {hits.map((h, i) => {
                            const amt = AMOUNT.find((a) => a in h), st = h.status ?? h.stage
                            return (
                              <div key={i} className="flex items-center justify-between gap-2 text-[0.8125rem]">
                                <span className="min-w-0 flex-1 truncate">{Object.values(h)[0]}</span>
                                {st && <Status v={String(st)} />}
                                {amt && <span className="num w-20 text-right">{money(Number(h[amt]))}</span>}
                              </div>
                            )
                          })}
                        </div>
                      ))}
                    </Disclose>
                  )}
                  <History table={spec.data} label={labelOf(row)} />
                  <Comments table={spec.data} label={labelOf(row)} />
                </>
              )}
            </div>
            <SheetFooter className="flex-row flex-wrap max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:border-t max-sm:border-border/60 max-sm:bg-popover max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] [&>*]:max-sm:h-11 [&>*]:max-sm:shrink-0">
              {edit ? (
                <>
                  <Button type="submit">Save</Button>
                  <Button type="button" variant="ghost" onClick={() => { setEdit(null); setErr(null) }}>Cancel</Button>
                </>
              ) : (
                <>
                  {acts.map((a) => <Button key={a.label} type="button" variant="outline" onClick={a.run}>{a.label}</Button>)}
                  <Button type="button" variant="outline" className="max-sm:hidden" onClick={() => setEdit(toValues(spec.cols, row))}><Pencil />Edit</Button>
                  <Button type="button" variant="ghost" className="text-destructive" onClick={() => onDelete(index!)}><Trash2 />Delete</Button>
                </>
              )}
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  )
}
