import { uid } from "@/lib/utils"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useMemo } from "react"
import { toast } from "sonner"
import { useData } from "@/lib/data"
import { useConfig } from "@/lib/config"
import { announce, persona } from "@/lib/activity"
import { visibleModules } from "@/lib/roles"
import { detect, TODAY, type Change, type Draft, type Proposal } from "@/lib/exceptions"
import { nextId } from "@/components/create-dialog"
import type { Row } from "@/lib/seed"

export interface LogEntry {
  id: string; at: string; actor: string; decision: "approved" | "rejected"; proposalId: string; kind: string; title: string; why: string
  edited: boolean; reason?: string; applied: Change[]; draft?: Draft; reverted?: boolean
}
export const useAgentLog = create<{ entries: LogEntry[]; push: (e: LogEntry) => void; patch: (id: string, p: Partial<LogEntry>) => void }>()(
  persist((set) => ({
    entries: [], push: (e) => set((s) => ({ entries: [e, ...s.entries].slice(0, 300) })),
    patch: (id, p) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...p } : e)) })),
  }), { name: "accordion-agent-log" }),
)

/** Proposals the user has dealt with or deferred. "forever" until restored; otherwise hidden until that demo date. */
export const useHidden = create<{ hidden: Record<string, string>; hide: (id: string, until?: string) => void; show: (id: string) => void; clear: () => void }>()(
  persist((set) => ({
    hidden: {},
    hide: (id, until = "forever") => set((s) => ({ hidden: { ...s.hidden, [id]: until } })),
    show: (id) => set((s) => { const { [id]: _, ...rest } = s.hidden; return { hidden: rest } }),
    clear: () => set({ hidden: {} }),
  }), { name: "accordion-exceptions" }),
)
const isHidden = (h: Record<string, string>, id: string) => !!h[id] && (h[id] === "forever" || h[id] > TODAY)
export const snooze = (id: string, days: number) => { useHidden.getState().hide(id, new Date(Date.parse(TODAY) + days * 864e5).toISOString().slice(0, 10)); toast(`Snoozed for ${days === 1 ? "1 day" : "1 week"}`, { action: { label: "Undo", onClick: () => useHidden.getState().show(id) } }) }
export const dismiss = (id: string) => { useHidden.getState().hide(id); toast("Dismissed", { action: { label: "Undo", onClick: () => useHidden.getState().show(id) } }) }

/** Open proposals for the current role and enabled modules, plus how many are snoozed or dismissed. */
export function useProposals() {
  const rows = useData((s) => s.rows), hidden = useHidden((s) => s.hidden)
  const modules = useConfig((s) => s.modules), role = useConfig((s) => s.role)
  return useMemo(() => {
    const all = detect(rows, visibleModules(modules, role))
    return { open: all.filter((p) => !isHidden(hidden, p.id)), deferred: all.filter((p) => isHidden(hidden, p.id)).length }
  }, [rows, hidden, modules, role])
}
export const useExceptionCount = () => useProposals().open.length

const rowsOf = (t: string) => useData.getState().rows[t] ?? []
const find = (t: string, [f, v]: [string, string]) => rowsOf(t).findIndex((r) => String(r[f]) === v)
const same = (a: Row, b: Row) => JSON.stringify(a) === JSON.stringify(b)

/** Run a human-approved proposal through the data store. Nothing else calls this. */
export function approve(p: Proposal, edited: boolean) {
  const applied: Change[] = []
  const ops: (() => void)[] = []
  for (const c of p.changes) {
    if (c.op === "update") {
      const i = find(c.table, c.match)
      if (i < 0) continue
      const cur = rowsOf(c.table)[i]
      applied.push({ ...c, before: Object.fromEntries(Object.keys(c.after).map((k) => [k, cur[k]])) })
      ops.push(() => useData.getState().update(c.table, i, c.after))
    } else {
      const row = { ...c.row }
      if (typeof row.id === "string" && rowsOf(c.table).some((r) => r.id === row.id)) row.id = nextId(rowsOf(c.table).map((r) => String(r.id)))
      applied.push({ ...c, row })
      ops.push(() => useData.getState().add(c.table, row))
    }
  }
  if (!ops.length) { toast.error("Nothing to apply: the record changed or was removed since this was suggested."); return null }
  announce(`${p.verb}, assisted by Accordion`, ops.length)
  ops.forEach((f) => f())
  const entry: LogEntry = { id: uid(), at: new Date().toISOString(), actor: persona(), decision: "approved", proposalId: p.id, kind: p.kind, title: p.title, why: p.why, edited, applied, draft: p.draft }
  useAgentLog.getState().push(entry)
  useHidden.getState().hide(p.id)
  toast.success(`Done: ${p.title}`, { action: { label: "Undo", onClick: () => revert(entry.id) } })
  return entry.id
}

export function reject(p: Proposal, reason: string) {
  useAgentLog.getState().push({ id: uid(), at: new Date().toISOString(), actor: persona(), decision: "rejected", proposalId: p.id, kind: p.kind, title: p.title, why: p.why, edited: false, reason: reason.trim() || undefined, applied: [], draft: p.draft })
  useHidden.getState().hide(p.id)
  toast("Rejected. It will not be suggested again.")
}

/** Undo an approved entry if every touched row is still as the agent left it. */
export function revert(id: string) {
  const e = useAgentLog.getState().entries.find((x) => x.id === id)
  if (!e || e.reverted) return
  const plan: (() => void)[] = []
  for (const c of [...e.applied].reverse()) {
    if (c.op === "update") {
      const i = find(c.table, c.match), cur = i < 0 ? undefined : rowsOf(c.table)[i]
      if (!cur || Object.entries(c.after).some(([k, v]) => cur[k] !== v)) return void toast.error("Cannot revert: that record has been changed since.")
      plan.push(() => useData.getState().update(c.table, i, c.before))
    } else {
      const i = rowsOf(c.table).findIndex((r) => same(r, c.row))
      if (i < 0) return void toast.error("Cannot revert: the row it created has been changed or removed.")
      plan.push(() => useData.getState().remove(c.table, rowsOf(c.table).findIndex((r) => same(r, c.row))))
    }
  }
  announce(`reverted "${e.title}", assisted by Accordion`, plan.length)
  plan.forEach((f) => f())
  useAgentLog.getState().patch(id, { reverted: true })
  useHidden.getState().show(e.proposalId)
  toast.success("Reverted")
}
