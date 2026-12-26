import { create } from "zustand"
import { persist } from "zustand/middleware"
import { z } from "zod"
import { toast } from "sonner"
import { useData } from "@/lib/data"
import { useConfig } from "@/lib/config"
import { useComments } from "@/lib/comments"
import { useNotices, TEAMS } from "@/lib/notices"
import { TABLES, announce, labelOf } from "@/lib/activity"
import { useActivity } from "@/lib/activity"
import { nextId } from "@/components/create-dialog"
import { SEED, type Row } from "@/lib/seed"

/** The demo's 'today': date triggers are evaluated against it so the seed data behaves the same every day. */
export const TODAY = "2026-12-26"
const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10)
const MAX_DEPTH = 3

/* ---------- model (zod). Rules are structure only; the sentence is generated from it. ---------- */
export const OPS = { eq: "is", neq: "is not", gt: "is more than", lt: "is less than", contains: "contains" } as const
const Table = z.string().refine((t) => t in TABLES, "Unknown table")
const Cond = z.object({ field: z.string().min(1), op: z.enum(["eq", "neq", "gt", "lt", "contains"]), value: z.string() })
const Trigger = z.discriminatedUnion("type", [
  z.object({ type: z.literal("created"), table: Table }),
  z.object({ type: z.literal("changed"), table: Table, field: z.string().min(1), value: z.string().min(1) }),
  z.object({ type: z.literal("date"), table: Table, field: z.string().min(1), days: z.number().int().min(0).max(365) }),
  z.object({ type: z.literal("threshold"), table: z.literal("products") }),
])
const Action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create"), table: Table, template: z.record(z.string(), z.string()) }),
  z.object({ type: z.literal("update"), field: z.string().min(1), value: z.string() }),
  z.object({ type: z.literal("notify"), team: z.enum(TEAMS), message: z.string().min(1) }),
  z.object({ type: z.literal("email"), to: z.string().min(1), subject: z.string().min(1), body: z.string() }),
  z.object({ type: z.literal("comment"), text: z.string().min(1) }),
])
export const RuleSpec = z.object({ trigger: Trigger, conditions: z.array(Cond).max(5), actions: z.array(Action).min(1).max(5) })
export const Rule = RuleSpec.extend({ id: z.string(), enabled: z.boolean() })
export type Rule = z.infer<typeof Rule>
export type RuleSpec = z.infer<typeof RuleSpec>
export type Trigger = z.infer<typeof Trigger>
export type Action = z.infer<typeof Action>
export type Cond = z.infer<typeof Cond>

export interface Step { text: string; table?: string; label?: string; email?: { to: string; subject: string; body: string } }
export interface Run { id: string; ruleId: string; at: string; table: string; label: string; steps: Step[]; status: "ok" | "error" | "blocked"; error?: string }

/* ---------- plain-language sentence ---------- */
const noun = (t: string) => TABLES[t]?.noun ?? t
const a = (w: string) => (/^[aeiou]/i.test(w) ? "an " : "a ") + w
const PHRASE: Record<string, string> = { "deals.stage.Won": "a deal is won", "deals.stage.Lost": "a deal is lost", "invoices.status.Overdue": "an invoice becomes overdue", "invoices.status.Paid": "an invoice is paid", "leave.status.Approved": "a leave request is approved", "tickets.status.Resolved": "a ticket is resolved" }
const human = (v: string, t: string) => { const m = /^\{(\w+)\}$/.exec(v); return m ? `the ${m[1]} of the ${noun(t)}` : v }
const condText = (c: Cond) => `its ${c.field} ${OPS[c.op]} ${c.value}`

export function sentence(r: RuleSpec): string {
  const t = r.trigger, n = noun(t.table)
  const when = t.type === "created" ? `a new ${n} is created`
    : t.type === "changed" ? PHRASE[`${t.table}.${t.field}.${t.value}`] ?? `${a(n)}'s ${t.field} becomes ${t.value}`
    : t.type === "date" ? `${a(n)}'s ${t.field} is within ${t.days} day${t.days === 1 ? "" : "s"}`
    : `${a(n)}'s stock falls below its reorder level`
  const conds = r.conditions.length ? ` and ${r.conditions.map(condText).join(" and ")}` : ""
  const acts = r.actions.map((x) => {
    switch (x.type) {
      case "create": {
        const ents = Object.entries(x.template).filter(([k, v]) => v && !(k === "status" && v === "Draft"))
        const same = ents.filter(([k, v]) => v === `{${k}}`).map(([k]) => k)
        const rest = ents.filter(([k, v]) => v !== `{${k}}`).map(([k, v]) => {
          const m = /^\{(\+\d+)d\}$/.exec(v), t1 = /^\{(\w+)\}$/.exec(v)
          return m ? `${k} to ${m[1].slice(1)} days from now` : t1 ? `${k} from the ${n}'s ${t1[1]}` : `${k} to ${v}`
        })
        return `create ${x.template.status === "Draft" ? "a draft " + noun(x.table) : a(noun(x.table))}` + (same.length ? ` copying ${same.join(", ")} from the ${n}` : "") + (rest.length ? `${same.length ? " and" : ","} setting ${rest.join(", ")}` : "")
      }
      case "update": return `set its ${x.field} to ${human(x.value, t.table)}`
      case "notify": return `notify ${x.team}`
      case "email": return `draft an email to ${human(x.to, t.table)}`
      case "comment": return "add a comment"
    }
  })
  return `When ${when}${conds}, ${acts.join(", then ")}.`
}

/* ---------- helpers ---------- */
export const fieldsOf = (table: string) => Object.keys(SEED[table]?.[0] ?? {})
export const modulesOf = (r: RuleSpec) => [...new Set([r.trigger.table, ...r.actions.flatMap((x) => (x.type === "create" ? [x.table] : []))].map((t) => TABLES[t]?.mod).filter(Boolean))]
export const missingModules = (r: RuleSpec) => modulesOf(r).filter((m) => !useConfig.getState().modules.includes(m))

const fill = (s: string, row: Row, t: string): string | number => {
  const m = /^\{(\w+)\}$/.exec(s)
  if (m && m[1] in row) return row[m[1]]
  return s.replace(/\{(\+?\w+)\}/g, (_, k: string) => {
    if (k === "today") return TODAY
    if (/^\+\d+d$/.test(k)) return addDays(TODAY, Number(k.slice(1, -1)))
    if (k in row) return String(row[k])
    throw new Error(`There is no field called "${k}" on a ${noun(t)}`)
  })
}
const coerce = (table: string, k: string, v: string | number) => (typeof SEED[table]?.[0]?.[k] === "number" ? Number(v) || 0 : v)

const test = (c: Cond, row: Row) => {
  const x = row[c.field]
  switch (c.op) {
    case "eq": return String(x) === c.value
    case "neq": return String(x) !== c.value
    case "gt": return Number(x) > Number(c.value)
    case "lt": return Number(x) < Number(c.value)
    case "contains": return String(x).toLowerCase().includes(c.value.toLowerCase())
  }
}
/** Conditions that fail for this row, worded for a person. */
export const failedConditions = (r: RuleSpec, row: Row) => r.conditions.filter((c) => !test(c, row)).map((c) => `${c.field} is ${row[c.field] ?? "empty"}, needs to be ${OPS[c.op] === "is" ? "" : OPS[c.op] + " "}${c.value}`)

/** Would this change fire the rule? `old` is undefined for a new row. */
const fires = (r: RuleSpec, old: Row | undefined, row: Row) => {
  const t = r.trigger
  const hit = t.type === "created" ? !old
    : t.type === "changed" ? String(row[t.field]) === t.value && (!old || String(old[t.field]) !== t.value)
    : t.type === "threshold" ? Number(row.stock) < Number(row.reorder) && !(old && Number(old.stock) < Number(old.reorder))
    : false
  return hit && !failedConditions(r, row).length
}
/** The row as it would look right after the trigger happened, for dry runs. */
export const hypothetical = (r: RuleSpec, row: Row): Row => {
  const t = r.trigger
  return t.type === "changed" ? { ...row, [t.field]: t.value } : t.type === "threshold" ? { ...row, stock: Number(row.reorder) - 1 } : row
}

/* ---------- executing actions (live or dry) ---------- */
export function execute(r: RuleSpec, trig: Row, dry: boolean): Step[] {
  const table = r.trigger.table, steps: Step[] = []
  let cur = trig
  const store = () => useData.getState()
  for (const x of r.actions) {
    switch (x.type) {
      case "create": {
        if (!(x.table in store().rows)) throw new Error(`The ${noun(x.table)} list is not available`)
        const sample = SEED[x.table]?.[0] ?? {}
        const row: Row = {}
        for (const k of Object.keys(sample)) {
          const tv = x.template[k]
          row[k] = tv ? coerce(x.table, k, fill(tv, cur, table)) : typeof sample[k] === "number" ? 0 : ""
        }
        if ("id" in sample && !x.template.id) row.id = nextId(store().rows[x.table].map((q) => String(q.id)))
        const label = labelOf(row)
        const fields = Object.entries(row).filter(([, v]) => v !== "" && v !== 0).map(([k, v]) => `${k} ${v}`).join(", ")
        if (!dry) { announce("", 1); store().add(x.table, row) }
        steps.push({ text: dry ? `Would create ${noun(x.table)} ${label}: ${fields}` : `Created ${noun(x.table)} ${label}`, table: x.table, label })
        break
      }
      case "update": {
        const i = store().rows[table].findIndex((q) => q === cur || labelOf(q) === labelOf(cur))
        if (i < 0) throw new Error("The row is no longer there")
        const v = coerce(table, x.field, fill(x.value, cur, table))
        if (!dry) { announce("", 1); store().update(table, i, { [x.field]: v }); cur = store().rows[table][i] } else cur = { ...cur, [x.field]: v }
        steps.push({ text: `${dry ? "Would set" : "Set"} ${x.field} to ${v} on ${noun(table)} ${labelOf(cur)}`, table, label: labelOf(cur) })
        break
      }
      case "notify": {
        const text = String(fill(x.message, cur, table))
        if (!dry) useNotices.getState().push({ team: x.team, text, to: TABLES[table].to })
        steps.push({ text: `${dry ? "Would notify" : "Notified"} ${x.team}: ${text}` })
        break
      }
      case "email": {
        const email = { to: String(fill(x.to, cur, table)), subject: String(fill(x.subject, cur, table)), body: String(fill(x.body, cur, table)) }
        steps.push({ text: `${dry ? "Would store" : "Stored"} a draft email to ${email.to}: ${email.subject} (not sent)`, email })
        break
      }
      case "comment": {
        const text = String(fill(x.text, cur, table))
        if (!dry) useComments.setState((s) => ({ list: [...s.list, { id: crypto.randomUUID(), table, rowLabel: labelOf(cur), author: "Automation", at: new Date().toISOString(), text }] }))
        steps.push({ text: `${dry ? "Would comment" : "Commented"} on ${noun(table)} ${labelOf(cur)}: ${text}`, table, label: labelOf(cur) })
        break
      }
    }
  }
  return steps
}

/* ---------- store ---------- */
const dealsToQuote: Action = { type: "create", table: "quotes", template: { customer: "{customer}", total: "{value}", valid: "{+30d}", status: "Draft", owner: "{owner}", ref: "{name}" } }
const seedRules = (): Rule[] => [
  { id: "r-deal-won", enabled: true, trigger: { type: "changed", table: "deals", field: "stage", value: "Won" }, conditions: [], actions: [dealsToQuote, { type: "notify", team: "Operations", message: "Deal {name} is won, draft quote ready for {customer}" }] },
  { id: "r-invoice-overdue", enabled: true, trigger: { type: "changed", table: "invoices", field: "status", value: "Overdue" }, conditions: [], actions: [{ type: "notify", team: "Finance", message: "Invoice {id} for {customer} is overdue" }, { type: "email", to: "{customer}", subject: "Payment reminder: {id}", body: "Hello, invoice {id} was due on {due}. Could you let us know when to expect payment?" }] },
  { id: "r-low-stock", enabled: true, trigger: { type: "threshold", table: "products" }, conditions: [], actions: [{ type: "create", table: "purchase", template: { supplier: "To be chosen", items: "1", total: "0", eta: "{+14d}", status: "Draft" } }] },
  { id: "r-urgent-ticket", enabled: true, trigger: { type: "created", table: "tickets" }, conditions: [{ field: "priority", op: "eq", value: "Urgent" }], actions: [{ type: "notify", team: "Support", message: "Urgent ticket {id}: {subject}" }] },
  { id: "r-leave-approved", enabled: true, trigger: { type: "changed", table: "leave", field: "status", value: "Approved" }, conditions: [], actions: [{ type: "comment", text: "Approved. Remember to update the rota for these dates." }] },
  { id: "r-new-customer", enabled: false, trigger: { type: "created", table: "customers" }, conditions: [], actions: [{ type: "create", table: "activities", template: { subject: "Onboarding call: {name}", kind: "Call", customer: "{name}", owner: "{owner}", due: "{+7d}", status: "Open" } }] },
]
const seedRuns = (): Run[] => {
  const hrs = (h: number) => new Date(Date.now() - h * 36e5).toISOString()
  const S = (t: string) => SEED[t] ?? []
  const items: Omit<Run, "id" | "at">[] = []
  const add = (ruleId: string, table: string, row: Row, steps: Step[], error?: string) =>
    items.push({ ruleId, table, label: labelOf(row), steps, status: error ? "error" : "ok", error })
  S("deals").filter((d) => d.stage === "Won").slice(0, 2).forEach((d) => add("r-deal-won", "deals", d, [{ text: `Created quote for ${d.customer}`, table: "quotes" }, { text: `Notified Operations: Deal ${d.name} is won` }]))
  S("invoices").filter((i) => i.status === "Overdue").slice(0, 3).forEach((i) => add("r-invoice-overdue", "invoices", i, [{ text: `Notified Finance: Invoice ${i.id} for ${i.customer} is overdue` }, { text: `Stored a draft email to ${i.customer}: Payment reminder: ${i.id} (not sent)`, email: { to: String(i.customer), subject: `Payment reminder: ${i.id}`, body: `Hello, invoice ${i.id} was due on ${i.due}. Could you let us know when to expect payment?` } }]))
  S("products").filter((p) => Number(p.stock) < Number(p.reorder)).slice(0, 3).forEach((p, n) => add("r-low-stock", "products", p, [{ text: `Created a draft purchase order for ${p.name}`, table: "purchase" }].slice(0, n === 1 ? 0 : 1), n === 1 ? 'Could not create the purchase order: there is no field called "supplier_email" on a product' : undefined))
  S("tickets").filter((t) => t.priority === "Urgent").slice(0, 2).forEach((t) => add("r-urgent-ticket", "tickets", t, [{ text: `Notified Support: Urgent ticket ${t.id}: ${t.subject}` }]))
  S("leave").filter((l) => l.status === "Approved").slice(0, 2).forEach((l) => add("r-leave-approved", "leave", l, [{ text: `Commented on leave request ${l.who}: Approved. Remember to update the rota for these dates.`, table: "leave", label: String(l.who) }]))
  return items.map((r, i) => ({ ...r, id: `seed-${i}`, at: hrs(5 + i * 9 + (i % 3) * 4) })).sort((x, y) => y.at.localeCompare(x.at))
}

export const useAutomations = create<{
  rules: Rule[]; runs: Run[]
  save: (r: Rule) => void; remove: (id: string) => void; toggle: (id: string) => void; addRun: (r: Run) => void
}>()(persist((set) => ({
  rules: seedRules(), runs: seedRuns(),
  save: (r) => set((s) => ({ rules: s.rules.some((x) => x.id === r.id) ? s.rules.map((x) => (x.id === r.id ? r : x)) : [...s.rules, r] })),
  remove: (id) => set((s) => ({ rules: s.rules.filter((x) => x.id !== id) })),
  toggle: (id) => set((s) => ({ rules: s.rules.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)) })),
  addRun: (r) => set((s) => ({ runs: [r, ...s.runs].slice(0, 200) })),
}), { name: "accordion-automations" }))

export const statsOf = (runs: Run[], id: string) => {
  const mine = runs.filter((r) => r.ruleId === id)
  return { n: mine.length, last: mine[0], pct: mine.length ? (mine.filter((r) => r.status === "ok").length / mine.length) * 100 : 100 }
}

/* ---------- engine ---------- */
const stack: string[] = []
const go = (to: string) => { history.pushState({}, "", to); dispatchEvent(new PopStateEvent("popstate")) }

function fire(rule: Rule, table: string, row: Row) {
  const base = { id: crypto.randomUUID(), ruleId: rule.id, at: new Date().toISOString(), table, label: labelOf(row) }
  const rec = (x: Partial<Run>) => { const run = { ...base, steps: [], status: "ok", ...x } as Run; useAutomations.getState().addRun(run); return run }
  if (stack.includes(rule.id) || stack.length >= MAX_DEPTH) {
    rec({ status: "blocked", error: stack.includes(rule.id) ? "Loop guard: this rule's own change would have triggered it again" : `Loop guard: chain of automations reached the limit of ${MAX_DEPTH}` })
    return
  }
  stack.push(rule.id)
  let steps: Step[] = [], error: string | undefined
  try { steps = execute(rule, row, false) } catch (e) { error = (e as Error).message }
  stack.pop()
  const run = rec({ steps, status: error ? "error" : "ok", error })
  useActivity.getState().push({ id: crypto.randomUUID(), at: run.at, actor: "Automation", table, rowLabel: run.label, to: TABLES[table]?.to,
    verb: error ? `could not finish a rule for ${noun(table)} ${run.label}: ${error}` : `ran a rule for ${noun(table)} ${run.label}: ${steps.map((s) => s.text.charAt(0).toLowerCase() + s.text.slice(1)).join("; ")}` })
  if (!stack.length) {
    const made = steps.find((s) => s.table && s.table !== table)
    if (error) toast.error(`Automation failed: ${error}`)
    else toast.success(`Automation ran: ${steps[0]?.text ?? "done"}`, made ? { action: { label: "View", onClick: () => go(TABLES[made.table!].to) } } : undefined)
  }
}

const live = (r: Rule) => r.enabled && !missingModules(r).length

function onChange(before: Record<string, Row[]>, after: Record<string, Row[]>) {
  for (const table of Object.keys(after)) {
    const b = before[table], n = after[table]
    if (!b || b === n || !TABLES[table]) continue
    const had = new Set(b), has = new Set(n)
    const added = n.filter((r) => !had.has(r))
    if (added.length > 5) continue // a reset or bulk import is not a business event
    const gone = b.filter((r) => !has.has(r))
    for (const row of added) {
      const same = gone.filter((g) => labelOf(g) === labelOf(row))
      const best = same.sort((p, q) => Object.keys(row).filter((k) => q[k] === row[k]).length - Object.keys(row).filter((k) => p[k] === row[k]).length)[0]
      if (best) gone.splice(gone.indexOf(best), 1)
      for (const rule of useAutomations.getState().rules) if (live(rule) && rule.trigger.table === table && fires(rule, best, row)) fire(rule, table, row)
    }
  }
}

/** Date triggers: each rule fires once per matching row, judged against the demo date. */
export function runDateChecks() {
  let count = 0
  const { rules, runs } = useAutomations.getState()
  for (const rule of rules) {
    const t = rule.trigger
    if (t.type !== "date" || !live(rule)) continue
    const end = addDays(TODAY, t.days)
    for (const row of useData.getState().rows[t.table] ?? []) {
      const d = String(row[t.field])
      if (d < TODAY || d > end || failedConditions(rule, row).length) continue
      if (runs.some((r) => r.ruleId === rule.id && r.table === t.table && r.label === labelOf(row))) continue
      fire(rule, t.table, row); count++
    }
  }
  return count
}

let started = false
export function startAutomations() {
  if (started) return
  started = true
  let prev = useData.getState().rows
  useData.subscribe((s) => { const b = prev; prev = s.rows; if (b !== s.rows) onChange(b, s.rows) })
  runDateChecks()
}

/** "Try it": performs the trigger on a sample row for real, so the engine reacts exactly as it would to a person. */
export function tryRule(rule: Rule): string {
  const t = rule.trigger, store = useData.getState(), rows = store.rows[t.table]
  if (t.type === "changed" || t.type === "threshold") {
    const i = rows.findIndex((r) => !fires(rule, undefined, r) && fires(rule, undefined, hypothetical(rule, r)) && (t.type === "threshold" ? Number(r.stock) >= Number(r.reorder) : true))
    if (i < 0) return "No sample row is available: every row already matches."
    store.update(t.table, i, t.type === "changed" ? { [t.field]: t.value } : { stock: Number(rows[i].reorder) - 1 })
    return `Changed ${noun(t.table)} ${labelOf(rows[i])}.`
  }
  if (t.type === "created") {
    const row: Row = { ...rows[0] }
    for (const c of rule.conditions) if (c.op === "eq") row[c.field] = c.value
    if ("id" in row) row.id = nextId(rows.map((r) => String(r.id)))
    else { const k = Object.keys(row)[0]; row[k] = `${row[k]} (sample)` }
    store.add(t.table, row)
    return `Added sample ${noun(t.table)} ${labelOf(row)}.`
  }
  const i = rows.findIndex((r) => String(r[t.field]) > addDays(TODAY, t.days))
  if (i < 0) return "No sample row is available."
  store.update(t.table, i, { [t.field]: addDays(TODAY, Math.min(1, t.days)) })
  runDateChecks()
  return `Moved ${noun(t.table)} ${labelOf(rows[i])} to ${t.field} ${addDays(TODAY, Math.min(1, t.days))}.`
}

/* ---------- simulated "Describe a rule" ---------- */
const nr = (rule: RuleSpec, keys: string[], text: string) => ({ text, keys, rule })
export const CANNED = [
  nr({ trigger: { type: "changed", table: "deals", field: "stage", value: "Won" }, conditions: [], actions: [dealsToQuote, { type: "notify", team: "Operations", message: "Deal {name} is won" }] }, ["deal", "won", "quote"], "When a deal is won, draft a quote and tell Operations"),
  nr({ trigger: { type: "changed", table: "deals", field: "stage", value: "Won" }, conditions: [{ field: "value", op: "gt", value: "50000" }], actions: [{ type: "notify", team: "Owner", message: "Large deal won: {name} for {value}" }] }, ["large", "big", "50000", "deal"], "Tell me when a big deal is won"),
  nr({ trigger: { type: "changed", table: "invoices", field: "status", value: "Overdue" }, conditions: [], actions: [{ type: "notify", team: "Finance", message: "Invoice {id} is overdue" }, { type: "email", to: "{customer}", subject: "Payment reminder: {id}", body: "Invoice {id} was due on {due}. Please let us know when to expect payment." }] }, ["overdue", "reminder", "chase"], "Chase customers when an invoice goes overdue"),
  nr({ trigger: { type: "date", table: "invoices", field: "due", days: 7 }, conditions: [{ field: "status", op: "eq", value: "Open" }], actions: [{ type: "notify", team: "Finance", message: "Invoice {id} is due on {due}" }] }, ["due", "soon", "week", "coming"], "Warn Finance a week before an invoice is due"),
  nr({ trigger: { type: "threshold", table: "products" }, conditions: [], actions: [{ type: "create", table: "purchase", template: { supplier: "To be chosen", items: "1", total: "0", eta: "{+14d}", status: "Draft" } }] }, ["stock", "reorder", "low", "inventory"], "Draft a purchase order when stock runs low"),
  nr({ trigger: { type: "created", table: "tickets" }, conditions: [{ field: "priority", op: "eq", value: "Urgent" }], actions: [{ type: "notify", team: "Support", message: "Urgent ticket {id}: {subject}" }] }, ["urgent", "ticket", "support"], "Alert Support about urgent tickets"),
  nr({ trigger: { type: "changed", table: "leave", field: "status", value: "Approved" }, conditions: [], actions: [{ type: "comment", text: "Approved. Remember to update the rota." }] }, ["leave", "approved", "holiday", "rota"], "Add a note when leave is approved"),
  nr({ trigger: { type: "created", table: "customers" }, conditions: [], actions: [{ type: "create", table: "activities", template: { subject: "Onboarding call: {name}", kind: "Call", customer: "{name}", owner: "{owner}", due: "{+7d}", status: "Open" } }] }, ["customer", "onboarding", "welcome", "new"], "Plan an onboarding call for each new customer"),
]
export const matchRule = (text: string): RuleSpec | null => {
  const q = text.toLowerCase()
  const best = CANNED.map((c) => ({ c, n: c.keys.filter((k) => q.includes(k)).length })).sort((x, y) => y.n - x.n)[0]
  return best && best.n > 0 ? best.c.rule : null
}
