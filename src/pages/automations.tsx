import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { Check, Copy, Lightning, Play, Plus, Sparkle, Trash, X } from "@phosphor-icons/react"
import { toast } from "sonner"
import { Bar, Stat } from "@/components/kit"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ago, TABLES, labelOf } from "@/lib/activity"
import { CANNED, OPS, Rule, RuleSpec, execute, failedConditions, fieldsOf, hypothetical, matchRule, missingModules, runDateChecks, sentence, statsOf, tryRule, useAutomations, type Action, type Run } from "@/lib/automations"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { TEAMS } from "@/lib/notices"
import { getModules } from "@/modules/registry"
import { cn } from "@/lib/utils"

const STEPS = ["Reading your description", "Choosing the trigger", "Drafting the steps"]
const TABLE_IDS = Object.keys(TABLES)
const OUTCOME = { ok: { tone: "green", label: "Succeeded" }, error: { tone: "red", label: "Failed" }, blocked: { tone: "amber", label: "Blocked" } } as const
const Outcome = ({ s }: { s: Run["status"] }) => <Badge tone={OUTCOME[s].tone} dot>{OUTCOME[s].label}</Badge>
const modName = (id: string) => getModules().find((m) => m.id === id)?.name ?? id

function Sel({ label, value, onChange, options, className }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("min-w-0 flex-1 max-sm:basis-full", className)}><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>{options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  )
}
const tableOpts = TABLE_IDS.map((t): [string, string] => [t, TABLES[t].noun.replace(/^./, (c) => c.toUpperCase())])
const fieldOpts = (t: string) => fieldsOf(t).map((f): [string, string] => [f, f])

function Runs({ runs, showRule }: { runs: Run[]; showRule?: boolean }) {
  const rules = useAutomations((s) => s.rules)
  if (!runs.length) return <p className="text-sm text-muted-foreground">No runs yet.</p>
  return (
    <>
    <ul className="flex flex-col gap-3 sm:hidden">{runs.map((r) => {
      const rule = rules.find((x) => x.id === r.ruleId)
      return (
        <li key={r.id} className="flex flex-col gap-2 rounded-[16px] bg-muted/60 p-3 text-sm">
          <div className="flex items-center justify-between gap-2"><Outcome s={r.status} /><time dateTime={r.at} className="text-xs text-muted-foreground">{ago(r.at)}</time></div>
          {showRule && <p className="font-medium">{rule ? sentence(rule) : "Deleted rule"}</p>}
          <p className="text-muted-foreground">{r.label}</p>
          <ul className="flex flex-col gap-1 text-[0.8125rem]">
            {r.steps.map((s, i) => (
                  <li key={i}>{s.table ? <Link className="underline-offset-2 hover:underline" to={TABLES[s.table].to}>{s.text}</Link> : s.text}
                    {s.email && <details className="text-muted-foreground"><summary className="cursor-pointer">Read the draft</summary><p className="mt-1 whitespace-pre-wrap">To: {s.email.to}{"\n"}Subject: {s.email.subject}{"\n\n"}{s.email.body}</p></details>}</li>))}
            {r.error && <li role="alert" className="text-destructive">{r.error}</li>}
          </ul>
        </li>)
    })}</ul>
    <div className="overflow-x-auto max-sm:hidden"><Table>
      <TableHeader><TableRow><TableHead>When</TableHead>{showRule && <TableHead>Rule</TableHead>}<TableHead>Row</TableHead><TableHead>Outcome</TableHead><TableHead>What happened</TableHead></TableRow></TableHeader>
      <TableBody>{runs.map((r) => {
        const rule = rules.find((x) => x.id === r.ruleId)
        return (
          <TableRow key={r.id}>
            <TableCell className="whitespace-nowrap text-muted-foreground"><time dateTime={r.at}>{ago(r.at)}</time></TableCell>
            {showRule && <TableCell className="max-w-[18rem] truncate">{rule ? sentence(rule) : "Deleted rule"}</TableCell>}
            <TableCell className="whitespace-nowrap">{r.label}</TableCell>
            <TableCell><Outcome s={r.status} /></TableCell>
            <TableCell>
              <ul className="flex flex-col gap-1 text-[0.8125rem]">
                {r.steps.map((s, i) => (
                  <li key={i}>{s.table ? <Link className="underline-offset-2 hover:underline" to={TABLES[s.table].to}>{s.text}</Link> : s.text}
                    {s.email && <details className="text-muted-foreground"><summary className="cursor-pointer">Read the draft</summary><p className="mt-1 whitespace-pre-wrap">To: {s.email.to}{"\n"}Subject: {s.email.subject}{"\n\n"}{s.email.body}</p></details>}</li>))}
                {r.error && <li role="alert" className="text-destructive">{r.error}</li>}
              </ul>
            </TableCell>
          </TableRow>)
      })}</TableBody>
    </Table></div></>
  )
}

const blankAction = (type: Action["type"], table: string): Action =>
  type === "create" ? { type, table: TABLE_IDS.find((t) => t !== table) ?? table, template: {} }
  : type === "update" ? { type, field: fieldsOf(table).find((f) => /status|stage/.test(f)) ?? fieldsOf(table)[0], value: "" }
  : type === "notify" ? { type, team: "Operations", message: "" } : type === "email" ? { type, to: "", subject: "", body: "" } : { type, text: "" }
const ACTION_TYPES: [string, string][] = [["create", "Create a record"], ["update", "Update a field"], ["notify", "Notify a team"], ["email", "Draft an email"], ["comment", "Add a comment"]]

function Editor({ draft, set }: { draft: Rule; set: (r: Rule) => void }) {
  const rows = useData((s) => s.rows)
  const t = draft.trigger
  const values = (table: string, f: string) => [...new Set((rows[table] ?? []).map((r) => String(r[f] ?? "")).filter(Boolean))]
  const setTrig = (p: Partial<Rule["trigger"]>) => set({ ...draft, trigger: { ...t, ...p } as Rule["trigger"] })
  const setAct = (i: number, a: Action) => set({ ...draft, actions: draft.actions.map((x, j) => (j === i ? a : x)) })
  const chosen = t.type === "changed" ? values(t.table, t.field) : []
  const group = "flex flex-wrap items-center gap-2"
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="When"><h3 className="label-caps mb-2">When</h3>
        <div className={group}>
          <Sel label="Trigger type" value={t.type} onChange={(v) => set({ ...draft, trigger: v === "created" ? { type: v, table: t.table } : v === "changed" ? { type: v, table: t.table, field: fieldsOf(t.table).find((f) => /status|stage/.test(f)) ?? fieldsOf(t.table)[0], value: "" } : v === "date" ? { type: v, table: t.table, field: fieldsOf(t.table).find((f) => /due|date|close|eta/.test(f)) ?? fieldsOf(t.table)[0], days: 7 } : { type: "threshold", table: "products" } })}
            options={[["created", "A record is created"], ["changed", "A field changes to a value"], ["date", "A date is coming up"], ["threshold", "Stock falls below reorder"]]} />
          {t.type !== "threshold" && <Sel label="Table" value={t.table} onChange={(v) => set({ ...draft, trigger: t.type === "created" ? { type: "created", table: v } : t.type === "changed" ? { ...t, table: v, field: fieldsOf(v)[0], value: "" } : { ...t, table: v, field: fieldsOf(v)[0] } })} options={tableOpts} />}
          {(t.type === "changed" || t.type === "date") && <Sel label="Field" value={t.field} onChange={(v) => setTrig({ field: v, ...(t.type === "changed" ? { value: "" } : {}) })} options={fieldOpts(t.table)} />}
          {t.type === "changed" && (chosen.length && chosen.length <= 12
            ? <Sel label="Becomes" value={t.value} onChange={(v) => setTrig({ value: v })} options={chosen.map((v): [string, string] => [v, v])} className="normal-case" />
            : <Input aria-label="Becomes" value={t.value} onChange={(e) => setTrig({ value: e.target.value })} placeholder="Value" className="min-w-0 flex-1" />)}
          {t.type === "date" && <label className="flex items-center gap-2 text-sm">within<Input type="number" min={0} max={365} aria-label="Days" value={t.days} onChange={(e) => setTrig({ days: Number(e.target.value) })} className="w-20" />days</label>}
        </div>
      </section>
      <section aria-label="Only if"><h3 className="label-caps mb-2">Only if <span className="font-normal normal-case">(all of these)</span></h3>
        <ul className="flex flex-col gap-2">
          {draft.conditions.map((c, i) => (
            <li key={i} className={group}>
              <Sel label="Condition field" value={c.field} onChange={(v) => set({ ...draft, conditions: draft.conditions.map((x, j) => (j === i ? { ...x, field: v } : x)) })} options={fieldOpts(t.table)} />
              <Sel label="Condition" value={c.op} onChange={(v) => set({ ...draft, conditions: draft.conditions.map((x, j) => (j === i ? { ...x, op: v as typeof c.op } : x)) })} options={Object.entries(OPS)} className="normal-case" />
              <Input aria-label="Condition value" value={c.value} onChange={(e) => set({ ...draft, conditions: draft.conditions.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} className="min-w-0 flex-1" />
              <Button variant="ghost" size="icon" aria-label="Remove condition" onClick={() => set({ ...draft, conditions: draft.conditions.filter((_, j) => j !== i) })}><X /></Button>
            </li>))}
        </ul>
        {draft.conditions.length < 5 && <Button variant="outline" className="mt-2" onClick={() => set({ ...draft, conditions: [...draft.conditions, { field: fieldsOf(t.table)[0], op: "eq", value: "" }] })}><Plus />Add condition</Button>}
      </section>
      <section aria-label="Then"><h3 className="label-caps mb-2">Then</h3>
        <ol className="flex flex-col gap-3">
          {draft.actions.map((x, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3">
              <div className={group}>
                <span className="num text-xs text-muted-foreground">{i + 1}.</span>
                <Sel label={`Action ${i + 1} type`} value={x.type} onChange={(v) => setAct(i, blankAction(v as Action["type"], t.table))} options={ACTION_TYPES} className="max-sm:basis-0" />
                <Button variant="ghost" size="icon" aria-label={`Remove action ${i + 1}`} disabled={draft.actions.length < 2} onClick={() => set({ ...draft, actions: draft.actions.filter((_, j) => j !== i) })}><X /></Button>
              </div>
              {x.type === "create" && <>
                <Sel label="Create in" value={x.table} onChange={(v) => setAct(i, { ...x, table: v, template: {} })} options={tableOpts} />
                <div className="grid gap-2 sm:grid-cols-2">{fieldsOf(x.table).map((f) => (
                  <label key={f} className="flex flex-col gap-1 text-xs font-medium">{f}
                    <Input value={x.template[f] ?? ""} placeholder={f === "id" ? "automatic" : `{${fieldsOf(t.table).includes(f) ? f : fieldsOf(t.table)[0]}}`} onChange={(e) => setAct(i, { ...x, template: { ...x.template, [f]: e.target.value } })} /></label>))}</div>
                <p className="text-xs text-muted-foreground">Type a value, or copy from the triggering row with {"{field}"}. Also {"{today}"} and {"{+30d}"}. Empty fields stay blank.</p></>}
              {x.type === "update" && <div className={group}><Sel label="Field to update" value={x.field} onChange={(v) => setAct(i, { ...x, field: v })} options={fieldOpts(t.table)} /><Input aria-label="New value" value={x.value} onChange={(e) => setAct(i, { ...x, value: e.target.value })} placeholder="New value" className="min-w-0 flex-1" /></div>}
              {x.type === "notify" && <div className={group}><Sel label="Team" value={x.team} onChange={(v) => setAct(i, { ...x, team: v as typeof x.team })} options={TEAMS.map((m): [string, string] => [m, m])} className="normal-case" /><Input aria-label="Message" value={x.message} onChange={(e) => setAct(i, { ...x, message: e.target.value })} placeholder="Message, e.g. Invoice {id} is overdue" className="min-w-0 flex-[2]" /></div>}
              {x.type === "email" && <div className="flex flex-col gap-2">
                <Input aria-label="Email to" value={x.to} onChange={(e) => setAct(i, { ...x, to: e.target.value })} placeholder="To, e.g. {customer}" />
                <Input aria-label="Email subject" value={x.subject} onChange={(e) => setAct(i, { ...x, subject: e.target.value })} placeholder="Subject" />
                <Textarea aria-label="Email body" value={x.body} onChange={(e) => setAct(i, { ...x, body: e.target.value })} placeholder="Body" rows={3} />
                <p className="text-xs text-muted-foreground">Saved as a draft in the run record. Nothing is ever sent.</p></div>}
              {x.type === "comment" && <Input aria-label="Comment" value={x.text} onChange={(e) => setAct(i, { ...x, text: e.target.value })} placeholder="Comment text" />}
            </li>))}
        </ol>
        {draft.actions.length < 5 && <Button variant="outline" className="mt-2" onClick={() => set({ ...draft, actions: [...draft.actions, blankAction("notify", t.table)] })}><Plus />Add action</Button>}
      </section>
    </div>
  )
}

function RuleSheet({ init, isNew, onClose }: { init: Rule; isNew: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState(init)
  const [json, setJson] = useState(false)
  const [sample, setSample] = useState(0)
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const rows = useData((s) => s.rows[draft.trigger.table]) ?? []
  const runs = useAutomations((s) => s.runs).filter((r) => r.ruleId === init.id)
  const parsed = useMemo(() => Rule.safeParse(draft), [draft])
  const { save, remove } = useAutomations.getState()
  const preview = parsed.success ? sentence(parsed.data) : "Finish the highlighted steps to see the sentence."
  const dry = () => {
    if (!parsed.success) return
    const row = rows[Math.min(sample, rows.length - 1)]
    if (!row) return setResult({ ok: false, lines: ["That list has no rows to test with."] })
    const h = hypothetical(parsed.data, row), bad = failedConditions(parsed.data, h)
    if (bad.length) return setResult({ ok: false, lines: ["The rule would not run for this row.", ...bad] })
    try { setResult({ ok: true, lines: execute(parsed.data, h, true).map((s) => s.text) }) } catch (e) { setResult({ ok: false, lines: ["It would fail: " + (e as Error).message] }) }
  }
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="h-dvh w-full gap-0 overflow-y-auto overscroll-contain sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{isNew ? "New rule" : "Rule"}</SheetTitle>
          <SheetDescription className="sr-only">Edit the trigger, conditions and actions of this automation.</SheetDescription>
          <p aria-live="polite" className="font-(family-name:--font-display) text-xl leading-snug tracking-[-0.02em] text-foreground">{preview}</p>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-8">
          <Editor draft={draft} set={setDraft} />
          {!parsed.success && <p role="alert" className="text-[0.8125rem] text-destructive">Every step needs its value: {[...new Set(parsed.error.issues.map((i) => i.path.join(" ")))].slice(0, 4).join("; ")}.</p>}
          <div className="flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:flex-1">
            <Button disabled={!parsed.success} onClick={() => { save(draft); toast.success(isNew ? "Rule saved" : "Rule updated"); onClose() }}><Check />{isNew ? "Save rule" : "Save changes"}</Button>
            <Button variant="ghost" aria-expanded={json} onClick={() => setJson(!json)}>{json ? "Hide spec" : "View spec JSON"}</Button>
            {!isNew && <Button variant="outline" onClick={() => { save({ ...draft, id: crypto.randomUUID(), enabled: false }); toast.success("Duplicated, switched off until you turn it on"); onClose() }}><Copy />Duplicate</Button>}
            {!isNew && <Button variant={confirm ? "destructive" : "ghost"} onBlur={() => setConfirm(false)} onClick={() => { if (!confirm) return setConfirm(true); remove(init.id); toast.success("Rule deleted"); onClose() }}><Trash />{confirm ? "Confirm delete" : "Delete"}</Button>}
          </div>
          {json && <pre tabIndex={0} className="max-h-64 overflow-auto overscroll-contain rounded-[16px] bg-muted p-4 text-xs"><code>{JSON.stringify(RuleSpec.parse({ trigger: draft.trigger, conditions: draft.conditions, actions: draft.actions }), null, 2)}</code></pre>}
          <Slab title="Test with a sample row" sub="A dry run. It shows exactly what would happen and writes nothing." className="bg-muted/50">
            <div className="flex flex-wrap items-center gap-2">
              <Sel label="Sample row" value={String(sample)} onChange={(v) => { setSample(Number(v)); setResult(null) }} options={rows.slice(0, 30).map((r, i): [string, string] => [String(i), labelOf(r)])} className="normal-case" />
              <Button variant="outline" disabled={!parsed.success} onClick={dry}><Play />Run test</Button>
            </div>
            <div aria-live="polite" className="mt-3">
              {result && <ul className="flex flex-col gap-1 text-sm">{result.lines.map((l, i) => <li key={i} className={!result.ok && i === 0 ? "font-medium text-destructive" : ""}>{result.ok ? <Check className="mr-1.5 inline size-4 text-success" /> : null}{l}</li>)}</ul>}
            </div>
          </Slab>
          {!isNew && <Slab title="Run history" className="bg-muted/50"><Runs runs={runs} /></Slab>}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function Automations() {
  const nav = useNavigate()
  const { rules, runs, toggle } = useAutomations()
  useConfig((s) => s.modules) // re-render when a module is switched on or off
  const [open, setOpen] = useState<{ rule: Rule; isNew: boolean } | null>(null)
  const [q, setQ] = useState("")
  const [step, setStep] = useState(-1)
  const [miss, setMiss] = useState(false)
  const timer = useRef<number[]>([])
  useEffect(() => () => timer.current.forEach(clearTimeout), [])
  const blank = (spec: RuleSpec): Rule => ({ ...spec, id: crypto.randomUUID(), enabled: true })

  const describe = (text: string) => {
    if (!text.trim() || step >= 0) return
    setQ(text); setMiss(false); setStep(0)
    timer.current = [1, 2, 3].map((n) => window.setTimeout(() => {
      if (n < 3) return setStep(n)
      const spec = matchRule(text)
      if (spec) setOpen({ rule: blank(structuredClone(spec)), isNew: true }); else setMiss(true)
      setStep(-1)
    }, n * 450))
  }
  const week = runs.filter((r) => Date.now() - new Date(r.at).getTime() < 7 * 864e5)
  const okPct = runs.length ? (runs.filter((r) => r.status === "ok").length / runs.length) * 100 : 100
  const tryIt = (rule: Rule) => {
    const before = useAutomations.getState().runs.length
    const msg = tryRule(rule)
    const made = useAutomations.getState().runs.length > before
    if (made) toast.success(msg + " The rule ran, see the history below.")
    else toast.message(msg)
  }

  return (
    <Page title="Automations" crumbs={[{ label: "Accordion" }]} actions={<>
      <Button variant="outline" onClick={() => toast.success(`Date checks run for ${"2026-12-26"}: ${runDateChecks()} new match(es)`)}>Run date checks</Button>
      <Button onClick={() => setOpen({ rule: blank({ trigger: { type: "created", table: "tickets" }, conditions: [], actions: [{ type: "notify", team: "Support", message: "New ticket {id}" }] }), isNew: true })}><Plus />New rule</Button></>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="Rules switched on" value={`${rules.filter((r) => r.enabled).length} of ${rules.length}`} />
          <Stat label="Runs this week" value={week.length} hint="every one is logged below" />
          <Stat label="Success rate" value={`${Math.round(okPct)}%`} tone={okPct < 80 ? "danger" : "success"} hint={`${runs.filter((r) => r.status !== "ok").length} need a look`} />
          <Stat label="Draft emails stored" value={runs.reduce((n, r) => n + r.steps.filter((s) => s.email).length, 0)} hint="never sent automatically" />
        </div>

        <Slab title="Describe a rule" sub="Say what should happen in a sentence. You review the rule before it is saved.">
          <form onSubmit={(e) => { e.preventDefault(); describe(q) }} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="aut-q">Describe the rule you want</label>
            <Input id="aut-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try: chase customers when an invoice goes overdue" className="h-11 flex-1" />
            <Button type="submit" size="lg" className="max-sm:w-full" disabled={!q.trim() || step >= 0}><Sparkle weight="fill" />Design</Button>
          </form>
          <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">{CANNED.map((c) => <button key={c.text} onClick={() => describe(c.text)} className="h-8 shrink-0 rounded-full bg-muted px-3 text-[0.8125rem] font-medium hover:bg-accent pointer-coarse:h-10 sm:shrink">{c.text}</button>)}</div>
          <p className="mt-3 text-xs text-muted-foreground">Simulated: your words are matched to eight prepared rules, not sent to a model. The result opens in the editor, with its spec JSON one click away.</p>
          <div aria-live="polite" className="mt-3">
            {step >= 0 && <ol className="flex flex-col gap-1.5 text-sm">{STEPS.map((s, i) => (
              <li key={s} className={i > step ? "text-muted-foreground/50" : i < step ? "text-muted-foreground" : "font-medium"}>
                {i < step ? <Check className="mr-2 inline size-4 text-success" /> : <span className="mr-2 inline-block size-4 align-middle" />}{i === step ? "Designing: " : ""}{s}{i === step && "…"}</li>))}</ol>}
            {miss && <p className="text-sm text-muted-foreground">No prepared rule matches that. Pick an example, or use New rule.</p>}
          </div>
        </Slab>

        <Slab title="Rules" sub="Each sentence is generated from the rule's structure, so what you read is what runs.">
          <ul className="flex flex-col gap-3 sm:gap-0 sm:divide-y sm:divide-foreground/6">
            {rules.map((r) => {
              const st = statsOf(runs, r.id), miss = missingModules(r)
              return (
                <li key={r.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 py-3 max-sm:rounded-[16px] max-sm:bg-muted/60 max-sm:p-3", miss.length > 0 && "opacity-60")}>
                  <Switch checked={r.enabled && !miss.length} disabled={miss.length > 0} onCheckedChange={() => toggle(r.id)} aria-label={`${r.enabled ? "Switch off" : "Switch on"}: ${sentence(r)}`} />
                  <button onClick={() => setOpen({ rule: r, isNew: false })} className="min-w-0 flex-1 basis-72 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="block text-sm font-medium">{sentence(r)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {miss.length > 0 ? `Needs the ${miss.map(modName).join(" and ")} module, which is switched off.` : !r.enabled ? "Switched off" : st.last ? `Last ran ${ago(st.last.at)}` : "Has not run yet"}
                    </span>
                  </button>
                  {st.last && <Outcome s={st.last.status} />}
                  <span className="num w-16 text-right max-sm:ml-auto text-xs text-muted-foreground">{st.n} run{st.n === 1 ? "" : "s"}</span>
                  <div title="Success rate"><Bar pct={st.pct} over={st.pct < 80} /></div>
                  <Button variant="outline" size="sm" className="max-sm:h-10" disabled={!r.enabled || miss.length > 0} title="Performs the trigger on a sample row, for real" onClick={() => tryIt(r)}><Lightning />Try it</Button>
                </li>)
            })}
          </ul>
        </Slab>

        <Slab title="Recent runs" sub="Newest first. Runs from rules you deleted are kept for the audit trail."
          aside={<Button variant="ghost" size="sm" onClick={() => nav("/activity")}>Activity feed</Button>}>
          <Runs runs={runs.slice(0, 12)} showRule />
        </Slab>
      </div>
      {open && <RuleSheet key={open.rule.id} init={open.rule} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </Page>
  )
}
