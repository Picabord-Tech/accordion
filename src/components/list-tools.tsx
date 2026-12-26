import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { usePhone } from "@/lib/use-media"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, useFade, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { NUM, optionsFor } from "@/components/form-fields"
import { nextId } from "@/components/create-dialog"
import { Status, type Col } from "@/components/kit"
import { Plus } from "@/components/icons"
import { opLabel, opsFor, type Cond } from "@/lib/views"
import { parseCsv, toCsv } from "@/lib/csv"
import { autoMap, convert } from "@/lib/imports"
import { useData } from "@/lib/data"
import { useT } from "@/lib/use-t"
import { date, money } from "@/lib/format"
import type { Row } from "@/lib/seed"
import { cn } from "@/lib/utils"


/** Condition shown as a chip label. */
export function condText(c: Cond, cols: Col[], t: (s: string) => string) {
  const col = cols.find((x) => x.k === c.k)
  if (!col) return c.k
  const show = (x: string) => (x.startsWith("@") ? t(cols.find((y) => y.k === x.slice(1))?.h ?? x) : col.kind === "date" && x ? date(x) : col.kind === "money" && x ? money(Number(x)) : x)
  return `${t(col.h)} ${opLabel(col, c.op)} ${show(c.v)}${c.op === "btw" ? ` and ${show(c.v2 ?? "")}` : ""}`
}

export function FilterBuilder({ cols, rows, onAdd }: { cols: Col[]; rows: Row[]; onAdd: (c: Cond) => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [k, setK] = useState(cols[0].k)
  const [op, setOp] = useState<Cond["op"]>("is")
  const [v, setV] = useState(""), [v2, setV2] = useState("")
  const col = cols.find((c) => c.k === k)!
  const ops = opsFor(col), opts = optionsFor(col, cols, rows)
  const type = col.kind === "date" ? "date" : NUM.includes(col.kind ?? "") ? "number" : "text"
  const ok = v !== "" && (op !== "btw" || v2 !== "")
  const field = (val: string, set: (x: string) => void, label: string) => opts && op !== "has"
    ? <Select value={val} onValueChange={set}><SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{opts.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
    : <Input aria-label={label} type={type} inputMode={type === "number" ? "decimal" : undefined} autoComplete="off" value={val} onChange={(e) => set(e.target.value)} />
  const phone = usePhone()
  const body = (
      <>
        <Select value={k} onValueChange={(x) => { setK(x); setOp("is"); setV(""); setV2("") }}>
          <SelectTrigger aria-label="Column" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{cols.map((c) => <SelectItem key={c.k} value={c.k}>{t(c.h)}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={op} onValueChange={(x) => setOp(x as Cond["op"])}>
          <SelectTrigger aria-label="Operator" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{ops.map((o) => <SelectItem key={o.op} value={o.op}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        {field(v, setV, "Value")}
        {op === "btw" && field(v2, setV2, "Upper value")}
        <Button disabled={!ok} className="max-sm:h-12" onClick={() => { onAdd({ k, op, v, ...(op === "btw" ? { v2 } : {}) }); setV(""); setV2(""); setOpen(false) }}>Add filter</Button>
      </>)
  if (phone) return (
    <>
      <Button variant="outline" size="sm" className="h-10 pointer-coarse:h-11" onClick={() => setOpen(true)}><Plus />Filter</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="pr-14"><SheetTitle>Add filter</SheetTitle><SheetDescription>Pick a column, how to compare, and a value.</SheetDescription></SheetHeader>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-4">{body}</div>
        </SheetContent>
      </Sheet>
    </>
  )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button variant="outline" size="sm" className="max-lg:h-10"><Plus />Filter</Button></PopoverTrigger>
      <PopoverContent align="start" className="flex w-72 flex-col gap-3">{body}</PopoverContent>
    </Popover>
  )
}

/** Rows as CSV: column labels as headers; numbers plain and dates ISO so an export re-imports cleanly. */
export const rowsToCsv = (cols: Col[], rows: Row[], t: (s: string) => string) =>
  toCsv([cols.map((c) => t(c.h)), ...rows.map((r) => cols.map((c) => r[c.k] ?? ""))])

export function Board({ cols, rows, all, by, onMove, onOpen }: { cols: Col[]; rows: { r: Row; i: number }[]; all: Row[]; by: string; onMove: (i: number, v: string) => void; onOpen: (i: number) => void }) {
  const [over, setOver] = useState<string | null>(null)
  const groups = useMemo(() => [...new Set([...all.map((r) => String(r[by])), ...rows.map(({ r }) => String(r[by]))])], [all, rows, by])
  const title = cols.find((c) => c.kind === "strong") ?? cols[0]
  const val = cols.find((c) => c.kind === "money") ?? cols.find((c) => c.kind === "num")
  const fade = useFade()
  const who = cols.find((c) => c.k !== by && c !== title && !c.kind && /owner|assignee|who|lead|inspector/.test(c.k)) ?? cols.find((c) => c.k !== by && c !== title && !c.kind)
  return (
    <div {...fade} className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-1 pb-2 sm:snap-none">
      {groups.map((g) => {
        const col = rows.filter(({ r }) => String(r[by]) === g)
        return (
          <section key={g} aria-label={g || "None"} onDragOver={(e) => { e.preventDefault(); setOver(g) }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { setOver(null); const i = Number(e.dataTransfer.getData("text")); if (Number.isInteger(i) && String(all[i]?.[by]) !== g) onMove(i, g) }}
            className={cn("flex w-[85%] shrink-0 snap-start flex-col gap-2 rounded-[20px] sm:w-64 bg-muted/60 p-3 transition-colors", over === g && "bg-muted")}>
            <header className="flex items-center gap-2 px-1 text-[0.8125rem] font-medium">
              {cols.find((c) => c.k === by)?.kind === "status" ? <Status v={g} /> : g || "None"}
              <span className="num text-muted-foreground">{col.length}</span>
              {val && <span className="num ml-auto text-muted-foreground">{val.kind === "money" ? money(col.reduce((a, { r }) => a + Number(r[val.k]), 0), true) : col.reduce((a, { r }) => a + Number(r[val.k]), 0)}</span>}
            </header>
            {col.map(({ r, i }) => (
              <article key={i} draggable onDragStart={(e) => e.dataTransfer.setData("text", String(i))} tabIndex={0} aria-label={String(r[title.k])}
                onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen(i) }}
                onClick={() => onOpen(i)} className="cursor-grab rounded-[14px] bg-card p-3 outline-none active:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing">
                <p className="text-sm font-medium">{String(r[title.k])}</p>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  {val ? <span className="num text-sm font-medium text-foreground">{val.kind === "money" ? money(Number(r[val.k])) : `${r[val.k]} ${val.h.toLowerCase()}`}</span> : <span />}
                  {who && <span className="truncate">{String(r[who.k]).split(" ")[0]}</span>}
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground" onClick={(e) => e.stopPropagation()}>
                  <span className="shrink-0 pointer-fine:sr-only">Move to</span>
                  <select aria-label={`Move ${r[title.k]} to`} value={g} onChange={(e) => onMove(i, e.target.value)}
                    className="h-8 min-w-0 flex-1 rounded-full bg-muted px-2 text-xs text-muted-foreground pointer-coarse:h-11 pointer-coarse:bg-accent pointer-coarse:px-3 pointer-coarse:text-base pointer-coarse:text-foreground">
                    {groups.map((x) => <option key={x} value={x}>{x || "None"}</option>)}
                  </select>
                </label>
              </article>
            ))}
          </section>)
      })}
    </div>
  )
}

export function ImportWizard({ open, onOpenChange, data, cols, title }: { open: boolean; onOpenChange: (o: boolean) => void; data: string; cols: Col[]; title: string }) {
  const t = useT()
  const phone = usePhone()
  const existing = useData((s) => s.rows[data])
  const [step, setStep] = useState(1)
  const [text, setText] = useState("")
  const [map, setMap] = useState<Record<string, number>>({})
  const table = useMemo(() => parseCsv(text), [text])
  const head = table[0] ?? []
  const body = table.slice(1)
  const checked = useMemo(() => body.map((rec) => convert(cols, map, rec, t)), [body, cols, map, t])
  const good = checked.filter((x) => !x.errs.length)
  const reset = () => { setStep(1); setText(""); setMap({}) }
  const close = (o: boolean) => { onOpenChange(o); if (!o) reset() }
  const toMap = () => {
    setMap(autoMap(cols, head, t))
    setStep(2)
  }
  const sample = () => {
    const k = cols[0].k, ids = existing.map((r) => String(r[k]))
    setText(rowsToCsv(cols, existing.slice(0, 3).map((r) => {
      if (cols[0].kind !== "mono") return { ...r, [k]: `${r[k]} (sample)` }
      const id = nextId(ids); ids.push(id); return { ...r, [k]: id }
    }), t))
  }
  const run = () => {
    const rows = good.map((x) => x.row)
    ;[...rows].reverse().forEach((r) => useData.getState().add(data, r)) // add() prepends, so reversed keeps CSV order
    toast.success(`Imported ${rows.length} ${rows.length === 1 ? "row" : "rows"}`, {
      action: { label: "Undo", onClick: () => rows.forEach((r) => { const i = useData.getState().rows[data].indexOf(r); if (i >= 0) useData.getState().remove(data, i) }) },
    })
    close(false)
  }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-4xl max-sm:gap-3">
        <DialogHeader><DialogTitle>Import {t(title).toLowerCase()}</DialogTitle><DialogDescription>Step {step} of 4: {["Choose a CSV", "Map columns", "Preview", "Confirm"][step - 1]}</DialogDescription></DialogHeader>
        {step === 1 && (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">CSV file
              <Input type="file" accept=".csv,text/csv,text/plain" autoComplete="off" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()) }} />
            </label>
            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Or paste CSV text
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" className="rounded-[12px] bg-muted p-3 font-mono text-xs pointer-coarse:text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
            <div><Button type="button" variant="outline" size="sm" onClick={sample}>Use sample CSV</Button></div>
          </div>)}
        {step === 2 && (
          <div className="grid gap-3 sm:max-h-80 sm:grid-cols-2 sm:overflow-y-auto">
            {cols.map((c, n) => (
              <label key={c.k} className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">{t(c.h)}{n === 0 && <span className="sr-only"> (required)</span>}
                <Select value={String(map[c.k] ?? -1)} onValueChange={(x) => setMap({ ...map, [c.k]: Number(x) })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="-1">Skip</SelectItem>{head.map((h, j) => <SelectItem key={j} value={String(j)}>{h || `Column ${j + 1}`}</SelectItem>)}</SelectContent>
                </Select>
              </label>))}
          </div>)}
        {step >= 3 && (
          <div className="flex flex-col gap-3">
            <p aria-live="polite" className="text-[0.8125rem]"><span className="font-medium">{good.length} ready</span>{checked.length - good.length > 0 && <span className="text-destructive">, {checked.length - good.length} with errors (skipped)</span>}</p>
            {phone ? (
              <ol className="flex flex-col gap-2">
                {checked.slice(0, step === 3 ? 8 : 5).map((x, i) => (
                  <li key={i} className="rounded-[12px] bg-muted p-3 text-[0.8125rem]">
                    <p className={cn("mb-2 font-medium", x.errs.length ? "text-destructive" : "text-success")}>Row {i + 1}: {x.errs.length ? x.errs.join("; ") : "OK"}</p>
                    <dl className="grid grid-cols-[minmax(0,40%)_1fr] gap-x-3 gap-y-1">
                      {cols.map((c) => <div key={c.k} className="col-span-2 grid grid-cols-subgrid"><dt className="truncate text-muted-foreground">{t(c.h)}</dt><dd className="min-w-0 break-words">{String(x.row[c.k])}</dd></div>)}
                    </dl>
                  </li>))}
              </ol>
            ) : (
            <div className="max-h-72 min-w-0 overflow-auto">
              <Table>
                <TableHeader><TableRow><TableHead>#</TableHead>{cols.map((c) => <TableHead key={c.k}>{t(c.h)}</TableHead>)}<TableHead>Problems</TableHead></TableRow></TableHeader>
                <TableBody>
                  {checked.slice(0, step === 3 ? 8 : 5).map((x, i) => (
                    <TableRow key={i}>
                      <TableCell className="num text-muted-foreground">{i + 1}</TableCell>
                      {cols.map((c) => <TableCell key={c.k} className="max-w-32 truncate">{String(x.row[c.k])}</TableCell>)}
                      <TableCell className={x.errs.length ? "text-destructive" : "text-success"}>{x.errs.length ? x.errs.join("; ") : "OK"}</TableCell>
                    </TableRow>))}
                </TableBody>
              </Table>
            </div>)}
            {step === 4 && <p className="text-[0.8125rem] text-muted-foreground">Import {good.length} valid {good.length === 1 ? "row" : "rows"}? You can undo right after.</p>}
          </div>)}
        <DialogFooter className="max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-popover [&>button]:max-sm:h-11">
          <Button type="button" variant="ghost" onClick={() => (step === 1 ? close(false) : setStep(step - 1))}>{step === 1 ? "Cancel" : "Back"}</Button>
          {step === 1 && <Button disabled={body.length < 1} onClick={toMap}>Next</Button>}
          {step === 2 && <Button disabled={(map[cols[0].k] ?? -1) < 0} onClick={() => setStep(3)}>Preview</Button>}
          {step === 3 && <Button onClick={() => setStep(4)}>Next</Button>}
          {step === 4 && <Button disabled={!good.length} onClick={run}>Import {good.length}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

