import { useEffect, useState } from "react"
import { ArrowRight, CheckCircle, Info, Robot, Warning, WarningOctagon, ListChecks } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Kbd } from "@/components/ui/kbd"
import { approve, dismiss, reject, snooze, useProposals } from "@/lib/agent-log"
import type { Change, Draft, Proposal, Severity } from "@/lib/exceptions"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/use-t"

export const HONEST = "Suggested by rules, not a live model. Nothing runs until you approve it."
export const SEV: Record<Severity, { word: string; tone: "red" | "amber" | "sky"; Icon: typeof Warning }> = {
  critical: { word: "Critical", tone: "red", Icon: WarningOctagon },
  warning: { word: "Warning", tone: "amber", Icon: Warning },
  info: { word: "Heads-up", tone: "sky", Icon: Info },
}
export const SevBadge = ({ s }: { s: Severity }) => { const { word, tone, Icon } = SEV[s]; return <Badge tone={tone}><Icon weight="fill" aria-hidden />{word}</Badge> }

const show = (v: unknown) => (v === undefined || v === "" ? "empty" : String(v))

/** Before -> after for each change; `vals` + `onEdit` turn the "after" cells into inputs. */
export function DiffView({ changes, draft, vals, onEdit }: { changes: Change[]; draft?: Draft; vals?: Record<string, string>; onEdit?: (k: string, v: string) => void }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-3">
      {changes.map((c, ci) => {
        const fields = Object.entries(c.op === "update" ? c.after : c.row)
        return (
          <div key={ci} className="rounded-[12px] bg-background/60 p-3">
            <p className="label-caps mb-2">{c.op === "update" ? `Change ${t(c.label)}` : `New ${t(c.label)}`}</p>
            <dl className="grid gap-x-3 gap-y-2.5 text-[0.8125rem] sm:grid-cols-[minmax(4rem,7rem)_1fr] sm:gap-y-1.5">
              {fields.map(([k, v]) => {
                const key = `${ci}|${k}`
                return (
                  <div key={k} className="flex flex-col gap-0.5 sm:col-span-2 sm:grid sm:grid-cols-subgrid sm:items-center">
                    <dt className="text-xs text-muted-foreground sm:text-[0.8125rem]">{k}</dt>
                    <dd className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className={cn(c.op === "update" ? "text-muted-foreground line-through" : "text-muted-foreground")}>{c.op === "update" ? show(c.before[k]) : "none"}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="becomes" />
                      {onEdit && vals ? <Input aria-label={`${c.label} ${k}`} className="h-9 w-full text-[0.8125rem] sm:h-7 sm:w-44 pointer-coarse:h-11" value={vals[key] ?? String(v)} onChange={(e) => onEdit(key, e.target.value)} />
                        : <span className="font-medium">{show(v)}</span>}
                    </dd>
                  </div>)
              })}
            </dl>
          </div>)
      })}
      {draft && !onEdit && (
        <div className="rounded-[12px] bg-background/60 p-3 text-[0.8125rem]">
          <p className="label-caps mb-2">Email draft</p>
          <p><span className="text-muted-foreground">To </span>{draft.to}</p><p><span className="text-muted-foreground">Subject </span>{draft.subject}</p>
          <pre className="mt-2 font-sans whitespace-pre-wrap">{draft.body}</pre>
        </div>)}
    </div>
  )
}

const coerce = (orig: unknown, s: string) => (typeof orig === "number" && s.trim() !== "" && !Number.isNaN(Number(s)) ? Number(s) : s)

export function ProposalCard({ p, keys, onSkip, className, stickyActions }: { p: Proposal; keys?: boolean; onSkip?: () => void; className?: string; stickyActions?: boolean }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState("")
  const [vals, setVals] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState(p.draft)
  const dirty = Object.keys(vals).length > 0 || JSON.stringify(draft) !== JSON.stringify(p.draft)

  const run = () => {
    const changes = p.changes.map((c, ci) => {
      const part = c.op === "update" ? c.after : c.row, next = { ...part }
      for (const k of Object.keys(part)) if (`${ci}|${k}` in vals) next[k] = coerce(part[k], vals[`${ci}|${k}`])
      return c.op === "update" ? { ...c, after: next } : { ...c, row: next }
    })
    approve({ ...p, changes, draft }, dirty)
  }
  const stop = () => { setRejecting(false); setEditing(false) }

  useEffect(() => {
    if (!keys) return
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return
      const k = e.key.toLowerCase()
      if (k === "a") { e.preventDefault(); run() } else if (k === "e") { e.preventDefault(); setEditing((x) => !x) }
      else if (k === "r") { e.preventDefault(); setRejecting(true) } else if (k === "s") { e.preventDefault(); onSkip?.() }
    }
    window.addEventListener("keydown", h)
    return () => window.removeEventListener("keydown", h)
  })

  return (
    <article aria-label={p.title} className={cn("flex flex-col gap-3 rounded-[16px] bg-muted/60 p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-medium">{t(p.title)}</p>
          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">Why: {t(p.why)}</p>
        </div>
        <SevBadge s={p.severity} />
      </div>
      <DiffView changes={p.changes} vals={vals} onEdit={editing ? (k, v) => setVals((x) => ({ ...x, [k]: v })) : undefined} />
      {draft && (
        <div className="flex flex-col gap-2 rounded-[12px] bg-background/60 p-3 text-[0.8125rem]">
          <p className="label-caps">Email draft to {draft.to || "(no contact on file)"}</p>
          <Input aria-label="Email subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="h-9" />
          <Textarea aria-label="Email body" value={draft.body} rows={7} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
        </div>)}
      {rejecting ? (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); reject(p, reason); stop() }}>
          <Input autoFocus aria-label="Reason for rejecting (optional)" placeholder="Reason (optional)" className="h-9 min-w-48 flex-1 max-sm:basis-full" value={reason} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => e.key === "Escape" && stop()} />
          <Button size="sm" variant="destructive" type="submit">Reject</Button><Button size="sm" variant="ghost" type="button" onClick={stop}>Cancel</Button>
        </form>
      ) : (
        <div className={cn("flex flex-col gap-2", stickyActions && "max-sm:mt-auto sticky bottom-0 z-10 -mx-4 -mb-4 bg-popover/95 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:m-0 sm:bg-transparent sm:p-0")}>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center [&_[data-slot=button]]:max-sm:h-11">
            <Button size="sm" onClick={run}><CheckCircle weight="fill" />{dirty ? "Approve edited" : "Approve"}{keys && <Kbd>A</Kbd>}</Button>
            <Button size="sm" variant="outline" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}{keys && <Kbd>E</Kbd>}</Button>
            <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>Reject{keys && <Kbd>R</Kbd>}</Button>
            {keys ? <Button size="sm" variant="ghost" className="max-sm:col-span-3" onClick={onSkip}>Skip<Kbd>S</Kbd></Button> : (
              <span className="flex gap-1 max-sm:col-span-3 max-sm:grid max-sm:grid-cols-3 sm:ml-auto">
                <Button size="sm" variant="ghost" onClick={() => snooze(p.id, 1)}>Snooze 1 day</Button>
                <Button size="sm" variant="ghost" onClick={() => snooze(p.id, 7)}>1 week</Button>
                <Button size="sm" variant="ghost" onClick={() => dismiss(p.id)}>Dismiss</Button>
              </span>)}
          </div>
        </div>)}
    </article>
  )
}

/** Walks through proposals one at a time. The queue is fixed when it opens; decided ones drop out by themselves. */
export function ReviewAll({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState(false)
  const [snap, setSnap] = useState<string[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const { open: list } = useProposals()
  const queue = snap.map((id) => list.find((p) => p.id === id)).filter((p): p is Proposal => !!p)
  const cur = queue.find((p) => !skipped.includes(p.id))
  return (
    <>
      <Button variant="outline" disabled={!ids.length} onClick={() => { setSnap(ids); setSkipped([]); setOpen(true) }}><ListChecks />Review all ({ids.length})</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-y-auto sm:max-h-[90dvh] sm:max-w-2xl max-sm:top-0 max-sm:flex max-sm:h-dvh max-sm:flex-col max-sm:max-h-dvh max-sm:rounded-none max-sm:pt-12">
          <DialogHeader>
            <DialogTitle>Review proposals</DialogTitle>
            <DialogDescription>{cur ? <>{queue.length - skipped.length} left of {snap.length}.<span className="pointer-coarse:hidden"> Keys: A approve, E edit, R reject, S skip.</span></> : "Nothing left to review."} {HONEST}</DialogDescription>
          </DialogHeader>
          {cur ? <ProposalCard key={cur.id} p={cur} keys stickyActions onSkip={() => setSkipped((s) => [...s, cur.id])} className="bg-transparent p-0 max-sm:flex-1" />
            : <div className="flex flex-col items-center gap-2 py-8 text-center"><CheckCircle weight="fill" className="size-12 text-success" aria-hidden /><p>{skipped.length ? `${skipped.length} skipped, the rest decided.` : "All decided."}</p><Button onClick={() => setOpen(false)}>Close</Button></div>}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The proposals result of an Ask answer: the same review UI, filtered by kind. */
export function ProposalSet({ kinds }: { kinds?: string[] }) {
  const { open } = useProposals()
  const list = kinds ? open.filter((p) => kinds.includes(p.kind)) : open
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Robot aria-hidden className="size-4" />{HONEST}</p>
        <ReviewAll ids={list.map((p) => p.id)} />
      </div>
      {list.length ? list.map((p) => <ProposalCard key={p.id} p={p} />) : (
        <p className="rounded-[16px] bg-muted p-4 text-sm text-muted-foreground">Nothing to propose here right now. Either it is all handled or those modules are off for your role.</p>)}
    </div>
  )
}
