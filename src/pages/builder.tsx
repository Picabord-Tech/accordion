import { useEffect, useMemo, useRef, useState } from "react"
import { Navigate, useNavigate } from "react-router"
import { Check, Plus, Sparkle, Trash, X } from "@phosphor-icons/react"
import { toast } from "sonner"
import { FormFields } from "@/components/form-fields"
import { Stat, Val, type Col } from "@/components/kit"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useConfig } from "@/lib/config"
import { COL_TYPES, CANNED, CustomDef, ICONS, dataKey, matchDescription, seedRows, slug, useCustom, type ColDef } from "@/lib/custom"
import { specOf } from "@/lib/custom-mod"
import { useData } from "@/lib/data"
import { cn } from "@/lib/utils"
import { MODULES } from "@/modules/registry"

const STEPS = ["Reading your description", "Choosing columns", "Drafting the screen"]
const BLANK = { name: "My tracker", icon: "ClipboardText", blurb: "A custom tracker", cols: [{ label: "Name", type: "text" }, { label: "Owner", type: "person" }, { label: "Due", type: "date" }, { label: "Status", type: "status", options: ["Open", "In progress", "Done"] }] as ColDef[] }

export function Builder() {
  const role = useConfig((s) => s.role)
  const nav = useNavigate()
  const defs = useCustom((s) => s.defs)
  const [mode, setMode] = useState<"describe" | "manual">("describe")
  const [q, setQ] = useState("")
  const [step, setStep] = useState(-1)
  const [miss, setMiss] = useState(false)
  const [json, setJson] = useState(false)
  const [draft, setDraft] = useState<Omit<CustomDef, "id">>(BLANK)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [view, setView] = useState<"edit" | "preview">("edit") // phones show one pane at a time
  const timer = useRef<number[]>([])
  useEffect(() => () => timer.current.forEach(clearTimeout), [])

  const used = [...MODULES.map((m) => m.id), ...defs.map((d) => d.id)]
  const base = slug(draft.name)
  const id = used.includes(base) ? [2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${base}-${n}`).find((x) => !used.includes(x))! : base
  const parsed = useMemo(() => CustomDef.safeParse({ ...draft, id }), [draft, id])
  const spec = useMemo(() => (parsed.success ? specOf(parsed.data) : null), [parsed])
  const rows = useMemo(() => (parsed.success ? seedRows(parsed.data) : []), [parsed])
  const [form, setForm] = useState<Record<string, string>>({})

  if (role !== "owner") return <Navigate to="/" replace />

  const run = (text: string) => {
    if (!text.trim() || step >= 0) return
    setQ(text); setMiss(false); setStep(0)
    timer.current = [1, 2, 3].map((n) => window.setTimeout(() => {
      if (n < 3) return setStep(n)
      const d = matchDescription(text)
      if (d) { const { id: _, ...rest } = d; setDraft(rest); setForm({}) } else setMiss(true)
      setStep(-1)
    }, n * 400))
  }
  const setCol = (i: number, p: Partial<ColDef>) => setDraft({ ...draft, cols: draft.cols.map((c, j) => (j === i ? { ...c, ...p } : c)) })
  const add = () => {
    if (!parsed.success) return
    const d = parsed.data
    useCustom.getState().add(d)
    useData.setState((s) => ({ rows: { ...s.rows, [dataKey(d.id)]: seedRows(d) } }))
    if (!useConfig.getState().modules.includes(d.id)) useConfig.getState().toggleModule(d.id)
    toast.success(`${d.name} added to your workspace`)
    nav(`/custom/${d.id}`)
  }
  const del = (m: CustomDef) => {
    if (confirm !== m.id) return setConfirm(m.id)
    if (useConfig.getState().modules.includes(m.id)) useConfig.getState().toggleModule(m.id)
    useCustom.getState().remove(m.id)
    useData.setState((s) => { const { [dataKey(m.id)]: _, ...rest } = s.rows; return { rows: rest } })
    setConfirm(null); toast.success(`${m.name} deleted`)
  }
  const cols: Col[] = spec?.cols ?? []

  return (
    <Page title="Builder" crumbs={[{ label: "Accordion" }]}>
      <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div role="tablist" aria-label="Builder view" className="sticky top-(--sticky-top,3.5rem) z-10 grid grid-cols-2 gap-1 rounded-full bg-muted p-1 md:hidden">
          {(["edit", "preview"] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("h-10 rounded-full text-sm font-medium capitalize", view === v ? "bg-foreground text-background" : "text-muted-foreground")}>{v}</button>)}
        </div>
        <div className={cn("flex flex-col gap-4", view !== "edit" && "max-md:hidden")}>
          <Slab title="Design a tracker" sub="Describe it in words or build it by hand. Both end up in the same editor.">
            <div role="tablist" aria-label="How to design" className="mb-4 flex gap-2">
              {(["describe", "manual"] as const).map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("h-9 rounded-full px-4 text-[0.8125rem] font-medium pointer-coarse:h-11", mode === m ? "bg-foreground text-background" : "bg-muted hover:bg-accent")}>{m === "describe" ? "Describe it" : "Build by hand"}</button>))}
            </div>
            {mode === "describe" && (
              <div>
                <form onSubmit={(e) => { e.preventDefault(); run(q) }} className="flex flex-col gap-2 sm:flex-row">
                  <label className="sr-only" htmlFor="bld-q">Describe the tracker you need</label>
                  <Input id="bld-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try: track fleet maintenance" className="h-11 flex-1" />
                  <Button type="submit" size="lg" className="max-sm:w-full" disabled={!q.trim() || step >= 0}><Sparkle weight="fill" />Design</Button>
                </form>
                <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  {CANNED.map((p) => <button key={p.text} onClick={() => run(p.text)} className="h-8 shrink-0 rounded-full bg-muted px-3 text-[0.8125rem] font-medium hover:bg-accent pointer-coarse:h-10 sm:shrink">{p.text}</button>)}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Demo: descriptions are matched to six prepared designs, not sent to a model.</p>
                <div aria-live="polite" className="mt-3">
                  {step >= 0 && <ol className="flex flex-col gap-1.5 text-sm">{STEPS.map((s, i) => (
                    <li key={s} className={i > step ? "text-muted-foreground/50" : i < step ? "text-muted-foreground" : "font-medium"}>
                      {i < step ? <Check className="mr-2 inline size-4 text-success" /> : <span className="mr-2 inline-block size-4 align-middle" />}{i === step ? "Designing: " : ""}{s}{i === step && "…"}</li>))}</ol>}
                  {miss && <p className="text-sm text-muted-foreground">No prepared design matches that. Pick an example, or switch to “Build by hand”.</p>}
                </div>
              </div>)}
          </Slab>

          <Slab title="Editor" aside={<Button variant="ghost" aria-expanded={json} onClick={() => setJson(!json)}>{json ? "Hide spec" : "View spec"}</Button>}>
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Name<Input value={draft.name} maxLength={40} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
              <div><p className="mb-1.5 text-[0.8125rem] font-medium" id="bld-icons">Icon</p>
                <div role="radiogroup" aria-labelledby="bld-icons" className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
                  {Object.entries(ICONS).map(([k, I]) => (
                    <button key={k} role="radio" aria-checked={draft.icon === k} aria-label={k} onClick={() => setDraft({ ...draft, icon: k })}
                      className={cn("grid size-10 place-items-center justify-self-center rounded-xl pointer-coarse:size-11", draft.icon === k ? "bg-volt text-volt-foreground" : "bg-muted hover:bg-accent")}><I className="size-5" weight={draft.icon === k ? "fill" : "regular"} /></button>))}
                </div></div>
              <div><p className="mb-1.5 text-[0.8125rem] font-medium">Columns <span className="font-normal text-muted-foreground">(the first is the title)</span></p>
                <ul className="flex flex-col gap-2">
                  {draft.cols.map((c, i) => (
                    <li key={i} className="flex flex-col gap-1.5 rounded-xl bg-muted/60 p-2">
                      <div className="flex gap-2">
                        <Input aria-label={`Column ${i + 1} label`} value={c.label} maxLength={40} onChange={(e) => setCol(i, { label: e.target.value })} className="min-w-0 flex-1" />
                        <Select value={c.type} onValueChange={(v) => setCol(i, { type: v as ColDef["type"], options: v === "status" ? c.options ?? ["Open", "In progress", "Done"] : undefined })}>
                          <SelectTrigger aria-label={`Column ${i + 1} type`} className="w-28 capitalize"><SelectValue /></SelectTrigger>
                          <SelectContent>{COL_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button variant="ghost" size="icon" aria-label={`Remove column ${i + 1}`} disabled={draft.cols.length < 2} onClick={() => setDraft({ ...draft, cols: draft.cols.filter((_, j) => j !== i) })}><X /></Button>
                      </div>
                      {c.type === "status" && <Input aria-label={`Column ${i + 1} options, comma separated`} defaultValue={(c.options ?? []).join(", ")} placeholder="Options, comma separated"
                        onBlur={(e) => setCol(i, { options: e.target.value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8) })} />}
                    </li>))}
                </ul>
                <Button variant="outline" className="mt-2" disabled={draft.cols.length >= 8} onClick={() => setDraft({ ...draft, cols: [...draft.cols, { label: `Column ${draft.cols.length + 1}`, type: "text" }] })}><Plus />Add column</Button>
              </div>
              {!parsed.success && <p role="alert" className="text-[0.8125rem] text-destructive">Every column needs a label, status columns need at least one option, and the name cannot be empty.</p>}
              {json && <pre tabIndex={0} className="max-h-72 overflow-auto overscroll-contain rounded-[16px] bg-muted p-4 text-xs"><code>{JSON.stringify(parsed.success ? parsed.data : draft, null, 2)}</code></pre>}
              {json && <p className="text-xs text-muted-foreground">Validated with zod: {parsed.success ? "valid" : "invalid"}.</p>}
            </div>
          </Slab>
        </div>

        <div className={cn("flex min-w-0 flex-col gap-4", view !== "preview" && "max-md:hidden")} aria-label="Preview">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-(family-name:--font-display) text-2xl font-semibold tracking-[-0.03em]">{draft.name || "Untitled"}</h2>
            <Badge tone="violet">Preview</Badge>
            <Button className="ml-auto max-sm:w-full" disabled={!parsed.success} onClick={add}><Plus />Add to workspace</Button>
          </div>
          {spec && parsed.success && (
            <>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{spec.kpis!(rows).map((k) => <Stat key={k.label} {...k} />)}</div>
              <Slab title="List" sub="Five sample rows. Sorting, search, bulk actions and the detail panel come with every module.">
                <div className="overflow-x-auto"><Table>
                  <TableHeader><TableRow>{cols.map((c) => <TableHead key={c.k} className={["money", "num"].includes(c.kind ?? "") ? "text-right" : ""}>{c.h}</TableHead>)}</TableRow></TableHeader>
                  <TableBody>{rows.map((r, i) => <TableRow key={i}>{cols.map((c) => <TableCell key={c.k} className={["money", "num"].includes(c.kind ?? "") ? "num text-right" : ""}><Val c={c} v={r[c.k]} /></TableCell>)}</TableRow>)}</TableBody>
                </Table></div>
              </Slab>
              <Slab title={spec.cta}><FormFields cols={cols} rows={rows} v={{ ...Object.fromEntries(cols.map((c) => [c.k, ""])), ...form }} setV={setForm} err={null} t={(s) => s} /></Slab>
            </>)}
        </div>

        <div className="lg:col-span-2">
          <Slab title="Your custom modules" sub="Saved in this browser. Turn them on or off in Settings, Modules.">
            {defs.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet. Design one above and add it to your workspace.</p> : (
              <ul className="flex flex-col gap-2">
                {defs.map((m) => { const I = ICONS[m.icon]; return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/60 p-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-muted"><I className="size-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{m.name}</span><span className="block truncate text-xs text-muted-foreground">{m.cols.map((c) => c.label).join(", ")}</span></span>
                    <Button variant="outline" onClick={() => nav(`/custom/${m.id}`)}>Open</Button>
                    <Button variant={confirm === m.id ? "destructive" : "ghost"} onClick={() => del(m)} onBlur={() => setConfirm(null)}><Trash />{confirm === m.id ? "Confirm delete" : "Delete"}</Button>
                  </li>) })}
              </ul>)}
          </Slab>
        </div>
      </div>
    </Page>
  )
}
