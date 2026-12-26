import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { ArrowCounterClockwise, CheckCircle, FileCsv, PlugsConnected, UploadSimple } from "@phosphor-icons/react"
import { Stat, Status } from "@/components/kit"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { rowsToCsv } from "@/components/list-tools"
import { CONNECTORS, toTable, type Connector } from "@/lib/connectors"
import { parseCsv } from "@/lib/csv"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { autoMap, check, commit, useImports } from "@/lib/imports"
import { visibleModules } from "@/lib/roles"
import { TABLES } from "@/lib/activity"
import { useT } from "@/lib/use-t"
import { cn } from "@/lib/utils"
import { screensOf, useModules } from "@/modules/registry"

interface SObj { table: string; label: string; alias: Record<string, string>; head: string[]; body: string[][] }
interface Src { name: string; demo: boolean; objs: SObj[] }
type Step = "pick" | "connect" | "map" | "preview" | "done"
const STEPS: [Step, string][] = [["connect", "Connect"], ["map", "Map fields"], ["preview", "Preview"], ["done", "Done"]]

/** Our list specs by table, limited to modules the current role can see. */
function useDestinations() {
  const all = useModules(), cfg = useConfig()
  const vis = visibleModules(cfg.modules, cfg.role)
  return screensOf(all).filter((s) => s.list && vis.includes(s.mod))
}

function Stepper({ step, csv }: { step: Step; csv: boolean }) {
  const list = csv ? [["pick", "Choose file"], ...STEPS.slice(1)] as [Step, string][] : STEPS
  const at = list.findIndex(([k]) => k === step)
  return (
    <ol aria-label="Import steps" className="no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {list.map(([k, l], n) => (
        <li key={k} aria-current={n === at ? "step" : undefined} className={cn("flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium", n === at ? "bg-foreground text-background" : n < at ? "bg-success/12 text-success" : "bg-muted text-muted-foreground")}>
          <span className="num">{n + 1}</span>{l}{n < at && <span className="sr-only"> (done)</span>}
        </li>))}
    </ol>
  )
}

/** Fake OAuth: a labelled demo, a progress bar through three phases, then straight on to the mapping screen. */
function Connect({ c, onDone }: { c: Connector; onDone: () => void }) {
  const [pct, setPct] = useState<number | null>(null)
  const phase = pct === null ? "" : pct < 35 ? `Opening ${c.name} sign-in` : pct < 70 ? "Authorizing read access" : pct < 100 ? "Fetching sample data" : "Connected"
  useEffect(() => {
    if (pct === null) return
    if (pct >= 100) { const t = setTimeout(onDone, 400); return () => clearTimeout(t) }
    const t = setTimeout(() => setPct(Math.min(100, pct + 9)), matchMedia("(prefers-reduced-motion: reduce)").matches ? 10 : 110)
    return () => clearTimeout(t)
  }, [pct]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Badge tone="amber">Demo connection with sample data</Badge>
      <p className="text-[0.8125rem] text-muted-foreground">No account is contacted. Accordion will load a built-in sample from {c.name}: {c.objects.map((o) => `${o.records.length} ${o.label.toLowerCase()}`).join(", ")}.</p>
      <p className="text-xs text-muted-foreground">Access it would ask for: {c.scopes.join(", ")}</p>
      {pct === null
        ? <div><Button onClick={() => setPct(0)}><PlugsConnected />Connect to {c.name}</Button></div>
        : <div role="status" className="flex flex-col gap-2"><Progress value={pct} aria-label="Connection progress" className="h-2" /><p className="text-[0.8125rem]">{phase}{pct < 100 && "…"}</p></div>}
    </div>
  )
}

function CsvPick({ onLoad }: { onLoad: (table: string, name: string, text: string) => void }) {
  const dest = useDestinations(), t = useT()
  const [table, setTable] = useState(dest.find((s) => s.list!.data === "customers")?.list!.data ?? dest[0]?.list!.data ?? "")
  const [text, setText] = useState(""), [name, setName] = useState("pasted.csv"), [over, setOver] = useState(false)
  const rows = useData((s) => s.rows[table] ?? [])
  const cols = dest.find((s) => s.list!.data === table)?.list!.cols ?? []
  const read = async (f?: File) => { if (f) { setText(await f.text()); setName(f.name) } }
  const body = parseCsv(text).length - 1
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium sm:max-w-xs">Destination table
        <Select value={table} onValueChange={setTable}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{dest.map((s) => <SelectItem key={s.list!.data} value={s.list!.data}>{t(s.label)} ({TABLES[s.list!.data]?.noun ?? s.list!.data})</SelectItem>)}</SelectContent>
        </Select>
      </label>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]) }}
        className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-[16px] border border-dashed p-8 text-center text-[0.8125rem] transition-colors focus-within:ring-2 focus-within:ring-ring", over ? "bg-accent" : "bg-muted/50 hover:bg-muted")}>
        <UploadSimple className="size-6 text-muted-foreground" />
        <span className="font-medium">Drop a CSV here or choose a file</span>
        <span className="text-xs text-muted-foreground">{body > 0 ? `${name}: ${body} rows found` : "First row must be the column names"}</span>
        <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" aria-label="CSV file" onChange={(e) => read(e.target.files?.[0])} />
      </label>
      <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Or paste CSV text
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} spellCheck={false} className="rounded-[12px] bg-muted p-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>
      <div className="flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:flex-1">
        <Button variant="outline" onClick={() => { setText(rowsToCsv(cols, rows.slice(0, 3).map((r) => ({ ...r, [cols[0].k]: `${r[cols[0].k]} (sample)` })), t)); setName("sample.csv") }}>Use sample CSV</Button>
        <Button disabled={body < 1} onClick={() => onLoad(table, name, text)}>Next: map fields</Button>
      </div>
    </div>
  )
}

function Flow({ connector, onExit }: { connector?: Connector; onExit: () => void }) {
  const t = useT(), dest = useDestinations()
  const data = useData((s) => s.rows)
  const [step, setStep] = useState<Step>(connector ? "connect" : "pick")
  const [src, setSrc] = useState<Src | null>(null)
  const [maps, setMaps] = useState<Record<string, Record<string, number>>>({})
  const [on, setOn] = useState<string[]>([])
  const [cur, setCur] = useState("")
  const [dups, setDups] = useState(false)
  const [hidden, setHidden] = useState<string[]>([])
  const [res, setRes] = useState<{ id: string; label: string; table: string; added: number; skipped: number; undo: () => void; undone?: boolean }[]>([])
  const colsOf = (table: string) => dest.find((s) => s.list!.data === table)?.list!.cols ?? []
  const start = (full: Src) => {
    const s = { ...full, objs: full.objs.filter((o) => colsOf(o.table).length) } // tables in modules that are off or hidden for this role have nowhere to go
    setHidden(full.objs.filter((o) => !s.objs.includes(o)).map((o) => o.label))
    if (!s.objs.length) return toast.error("No destination table is available for this data")
    setSrc(s); setOn(s.objs.map((o) => o.table)); setCur(s.objs[0].table)
    setMaps(Object.fromEntries(s.objs.map((o) => [o.table, autoMap(colsOf(o.table), o.head, t, o.alias)])))
    setStep("map")
  }
  const loadConnector = () => start({ name: connector!.name, demo: true, objs: connector!.objects.map((o) => ({ table: o.table, label: o.label, alias: o.alias, ...toTable(o) })) })
  const loadCsv = (table: string, name: string, text: string) => {
    const [head, ...body] = parseCsv(text)
    start({ name, demo: false, objs: [{ table, label: t(dest.find((s) => s.list!.data === table)?.label ?? table), alias: {}, head, body }] })
  }
  const objs = src?.objs.filter((o) => on.includes(o.table)) ?? []
  const checked = useMemo(() => Object.fromEntries(objs.map((o) => [o.table, check(colsOf(o.table), maps[o.table] ?? {}, o.body, data[o.table] ?? [], t)])), [objs.length, maps, on, data]) // eslint-disable-line react-hooks/exhaustive-deps
  const ready = (table: string) => (checked[table] ?? []).filter((x) => !x.errs.length && (dups || !x.dup))
  const total = objs.reduce((a, o) => a + ready(o.table).length, 0)
  const mapOk = objs.length > 0 && objs.every((o) => (maps[o.table]?.[colsOf(o.table)[0].k] ?? -1) >= 0)
  const run = () => {
    const out = objs.map((o) => {
      const rows = ready(o.table).map((x) => x.row), id = `${Date.now().toString(36)}-${o.table}`
      const undo = commit(o.table, rows)
      useImports.getState().add({ id, at: new Date().toISOString(), source: src!.name, table: o.table, added: rows.length, skipped: o.body.length - rows.length })
      return { id, label: o.label, table: o.table, added: rows.length, skipped: o.body.length - rows.length, undo }
    })
    setRes(out); setStep("done")
    toast.success(`Imported ${out.reduce((a, r) => a + r.added, 0)} row(s) from ${src!.name}`, { action: { label: "Undo", onClick: () => undoAll(out) } })
  }
  const undoAll = (list: typeof res) => { list.forEach((r) => { r.undo(); useImports.getState().markUndone(r.id) }); setRes((x) => x.map((r) => ({ ...r, undone: true }))); toast("Import undone") }
  const o = src?.objs.find((x) => x.table === cur)
  const tabs = src && src.objs.length > 1 && (
    <div role="tablist" aria-label="Objects" className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {src.objs.map((x) => (
        <span key={x.table} className={cn("inline-flex h-8 shrink-0 items-center gap-2 rounded-full pr-3 pl-1 pointer-coarse:h-10 text-[0.8125rem] font-medium", cur === x.table ? "bg-foreground text-background" : "bg-muted")}>
          {step === "map" && <Switch aria-label={`Include ${x.label}`} checked={on.includes(x.table)} onCheckedChange={(v) => setOn(v ? [...on, x.table] : on.filter((y) => y !== x.table))} className="scale-75" />}
          <button role="tab" aria-selected={cur === x.table} onClick={() => setCur(x.table)} className={cn("rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring", step !== "map" && "pl-2")}>{x.label} <span className="num opacity-70">{x.body.length}</span></button>
        </span>))}
    </div>)
  return (
    <Slab title={connector ? `Import from ${connector.name}` : "Import a CSV"} sub={src?.demo ? "Demo connection with sample data" : undefined}
      aside={step !== "done" ? <Button variant="ghost" size="sm" onClick={onExit}>Cancel</Button> : undefined}>
      <Stepper step={step} csv={!connector} />
      {step === "connect" && <Connect c={connector!} onDone={loadConnector} />}
      {step === "pick" && <CsvPick onLoad={loadCsv} />}
      {step === "map" && src && o && (
        <div className="flex flex-col gap-3">
          {tabs}
          {hidden.length > 0 && <p className="text-xs text-muted-foreground">Left out because their module is off or hidden for this role: {hidden.join(", ")}.</p>}
          <p className="text-[0.8125rem] text-muted-foreground">Fields are matched automatically. Change any match, or choose Skip. {t(colsOf(o.table)[0].h)} identifies a record, so it must be mapped.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {colsOf(o.table).map((c, n) => (
              <label key={c.k} className="flex flex-col gap-1.5 text-[0.8125rem] font-medium"><span>{t(c.h)}{n === 0 && <span className="font-normal text-muted-foreground"> (required)</span>}</span>
                <Select value={String(maps[o.table]?.[c.k] ?? -1)} onValueChange={(x) => setMaps({ ...maps, [o.table]: { ...maps[o.table], [c.k]: Number(x) } })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="-1">Skip</SelectItem>{o.head.map((h, j) => <SelectItem key={j} value={String(j)}>{h} (e.g. {o.body[0]?.[j] || "empty"})</SelectItem>)}</SelectContent>
                </Select>
              </label>))}
          </div>
          <div className="flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:flex-1"><Button disabled={!mapOk} onClick={() => { setCur(objs[0].table); setStep("preview") }}>Preview</Button></div>
        </div>)}
      {step === "preview" && src && o && (() => {
        const cols = colsOf(o.table), list = checked[o.table] ?? []
        const bad = list.filter((x) => x.errs.length).length, dup = list.filter((x) => x.dup).length
        return (
          <div className="flex flex-col gap-3">
            {tabs}
            <p aria-live="polite" className="flex flex-wrap items-center gap-2 text-[0.8125rem]"><span className="font-medium">{ready(o.table).length} ready</span>
              {dup > 0 && <Badge tone="amber">{dup} duplicate{dup > 1 && "s"}</Badge>}{bad > 0 && <Badge tone="red">{bad} with errors</Badge>}<span className="text-muted-foreground">Errors are always skipped.</span></p>
            <div className="max-h-80 overflow-auto overscroll-contain">
              <Table>
                <TableHeader><TableRow><TableHead>#</TableHead>{cols.map((c) => <TableHead key={c.k}>{t(c.h)}</TableHead>)}<TableHead>Check</TableHead></TableRow></TableHeader>
                <TableBody>{list.slice(0, 20).map((x, i) => (
                  <TableRow key={i}><TableCell className="num text-muted-foreground">{i + 1}</TableCell>
                    {cols.map((c) => <TableCell key={c.k} className="max-w-32 truncate">{String(x.row[c.k])}</TableCell>)}
                    <TableCell className={x.errs.length ? "text-destructive" : x.dup ? "text-foreground" : "text-success"}>
                      {x.errs.length ? `Error: ${x.errs.join("; ")}` : x.dup ? "Duplicate of an existing record" : "OK, new"}</TableCell></TableRow>))}</TableBody>
              </Table>
            </div>
            <label className="flex items-center gap-3 text-[0.8125rem] font-medium"><Switch checked={dups} onCheckedChange={setDups} />Import duplicates anyway</label>
            <div className="flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:flex-1"><Button variant="ghost" onClick={() => setStep("map")}>Back</Button><Button disabled={!total} onClick={run}>Import {total} {total === 1 ? "row" : "rows"}</Button></div>
          </div>)
      })()}
      {step === "done" && (
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-2 font-medium"><CheckCircle weight="fill" className="size-5 text-success" />{res.every((r) => r.undone) ? "Import undone" : `Imported ${res.reduce((a, r) => a + r.added, 0)} ${res.reduce((a, r) => a + r.added, 0) === 1 ? "row" : "rows"}`}</p>
          <ul className="flex flex-col gap-2">{res.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-[14px] bg-muted/60 px-4 py-2.5 text-[0.8125rem]">
              <span className="min-w-0 flex-1 font-medium">{r.label}</span><span className="num">{r.added} added</span><span className="num text-muted-foreground">{r.skipped} skipped</span>
              {!r.undone && TABLES[r.table] && <Link to={TABLES[r.table].to} className="text-primary underline-offset-4 hover:underline">View</Link>}</li>))}</ul>
          <div className="flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:flex-1">
            <Button variant="outline" disabled={res.every((r) => r.undone)} onClick={() => undoAll(res)}><ArrowCounterClockwise />Undo import</Button>
            <Button onClick={onExit}>Done</Button>
          </div>
        </div>)}
    </Slab>
  )
}

const Mono = ({ c }: { c: Connector }) => <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] text-base font-semibold text-background" style={{ background: c.hue }}>{c.name[0]}</span>

export function ImportHub() {
  const [flow, setFlow] = useState<string | null>(null)
  const log = useImports((s) => s.log)
  const live = log.filter((r) => !r.undone)
  const sum = (k: "added" | "skipped") => live.reduce((a, r) => a + r[k], 0)
  const c = CONNECTORS.find((x) => x.id === flow)
  return (
    <Page title="Import hub" crumbs={[{ label: "Data" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Imports run" value={String(log.length)} hint={`${log.length - live.length} undone`} />
          <Stat label="Rows added" value={String(sum("added"))} tone="success" />
          <Stat label="Rows skipped" value={String(sum("skipped"))} hint="Duplicates and errors" />
          <Stat label="Sources" value={String(CONNECTORS.length + 1)} hint="4 connectors and CSV" />
        </div>
        {flow ? <Flow key={flow} connector={c} onExit={() => setFlow(null)} /> : (
          <Slab title="Bring your data in" sub="Connectors here are demos with built-in sample data. Every import is checked, de-duplicated and can be undone.">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[...CONNECTORS.map((x) => ({ id: x.id, name: x.name, blurb: x.blurb, what: x.objects.map((o) => o.label), mono: <Mono c={x} /> })),
                { id: "csv", name: "Any CSV", blurb: "Pick a destination table and drop a file.", what: ["Any table"], mono: <span aria-hidden className="grid size-10 place-items-center rounded-[12px] bg-foreground text-background"><FileCsv className="size-5" /></span> }].map((x) => (
                <li key={x.id} className="flex flex-col gap-3 rounded-[16px] bg-muted/60 p-4">
                  <div className="flex items-center gap-3">{x.mono}<div className="min-w-0"><p className="font-medium">{x.name}</p><p className="text-xs text-muted-foreground">{x.blurb}</p></div></div>
                  <div className="flex flex-wrap gap-1.5">{x.what.map((w) => <Badge key={w} tone="grey" look="outline">{w}</Badge>)}</div>
                  <div className="mt-auto"><Button size="sm" className="max-sm:h-11 max-sm:w-full" onClick={() => setFlow(x.id)} aria-label={`${x.id === "csv" ? "Start" : "Connect"} ${x.name}`}>{x.id === "csv" ? "Choose a file" : "Connect"}</Button></div>
                </li>))}
            </ul>
          </Slab>)}
        <Slab title="Import history" sub="Newest first.">
          {log.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nothing imported yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Source</TableHead><TableHead>Table</TableHead><TableHead className="text-right">Added</TableHead><TableHead className="text-right">Skipped</TableHead><TableHead>State</TableHead></TableRow></TableHeader>
              <TableBody>{log.map((r) => (
                <TableRow key={r.id}><TableCell className="num whitespace-nowrap text-muted-foreground">{r.at.slice(0, 16).replace("T", " ")}</TableCell><TableCell className="font-medium">{r.source}</TableCell>
                  <TableCell>{TABLES[r.table]?.noun ?? r.table}</TableCell><TableCell className="num text-right">{r.added}</TableCell><TableCell className="num text-right">{r.skipped}</TableCell>
                  <TableCell><Status v={r.undone ? "Undone" : "Imported"} /></TableCell></TableRow>))}</TableBody>
            </Table>)}
        </Slab>
      </div>
    </Page>
  )
}
