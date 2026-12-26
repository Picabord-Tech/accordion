import { z } from "zod"
import type { Row } from "@/lib/seed"

/**
 * Generative-UI spec: a small, closed vocabulary a model could emit as JSON. The app validates it
 * (zod) and renders it with its own components; the model never writes UI code. In this demo the
 * specs below are canned and matched to phrases, so "Ask" is simulated, but the renderer is real.
 */
const Where = z.object({
  k: z.string(),
  op: z.enum(["eq", "in", "nin", "gt", "lt", "gtField", "ltField"]),
  v: z.union([z.string(), z.number(), z.array(z.string())]),
})
const base = { source: z.string(), where: z.array(Where).optional() }
const Block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("kpi"), label: z.string(), agg: z.enum(["sum", "count"]), field: z.string().optional(), money: z.boolean().optional(), tone: z.enum(["danger", "success"]).optional(), ...base }),
  z.object({ type: z.literal("table"), title: z.string(), cols: z.array(z.string()).optional(), sort: z.object({ k: z.string(), dir: z.enum(["asc", "desc"]) }).optional(), limit: z.number().optional(), ...base }),
  z.object({ type: z.literal("bars"), title: z.string(), groupBy: z.string(), agg: z.enum(["sum", "count"]), field: z.string().optional(), money: z.boolean().optional(), ...base }),
  z.object({ type: z.literal("note"), text: z.string() }),
  /** Proposed actions (drafted by rules) shown in the review UI. `kinds` filters the exception kinds; empty means all. */
  z.object({ type: z.literal("proposals"), kinds: z.array(z.string()) }),
  z.object({ type: z.literal("explain"), id: z.string() }),
])
export const GenSpec = z.object({ title: z.string(), summary: z.string(), blocks: z.array(Block).min(1).max(8) })
export type Gen = z.infer<typeof GenSpec>
export type GenBlock = z.infer<typeof Block>
export type W = z.infer<typeof Where>

export function filterRows(rows: Row[], where: W[] = []) {
  return rows.filter((r) => where.every((w) => {
    const x = r[w.k], v = w.v
    switch (w.op) {
      case "eq": return x === v
      case "in": return Array.isArray(v) && v.includes(String(x))
      case "nin": return Array.isArray(v) && !v.includes(String(x))
      case "gt": return Number(x) > Number(v)
      case "lt": return Number(x) < Number(v)
      case "gtField": return Number(x) > Number(r[String(v)])
      case "ltField": return Number(x) < Number(r[String(v)])
    }
  }))
}

export interface Phrase { text: string; keywords: string[]; needs: string[]; spec: Gen }
const where = (k: string, op: W["op"], v: W["v"]): W => ({ k, op, v })

const BASE: Phrase[] = [
  { text: "Overdue invoices over $10k, by customer", keywords: ["overdue", "invoices", "late", "unpaid", "owe", "customer"], needs: ["finance"], spec: {
    title: "Overdue invoices over $10k", summary: "Two invoices are past due and above $10,000. Chasing these first recovers the most cash.",
    blocks: [
      { type: "kpi", label: "Overdue over $10k", source: "invoices", agg: "sum", field: "amount", money: true, tone: "danger", where: [where("status", "eq", "Overdue"), where("amount", "gt", 10000)] },
      { type: "kpi", label: "Invoices", source: "invoices", agg: "count", where: [where("status", "eq", "Overdue"), where("amount", "gt", 10000)] },
      { type: "bars", title: "By {customer}", source: "invoices", groupBy: "customer", agg: "sum", field: "amount", money: true, where: [where("status", "eq", "Overdue"), where("amount", "gt", 10000)] },
      { type: "table", title: "Invoices", source: "invoices", sort: { k: "amount", dir: "desc" }, where: [where("status", "eq", "Overdue"), where("amount", "gt", 10000)] },
    ] } },
  { text: "Which projects are over budget?", keywords: ["projects", "budget", "over", "overspent", "spend", "engagements", "jobs"], needs: ["projects"], spec: {
    title: "Projects over budget", summary: "Compares spend with budget. Brand refresh has already passed its budget; the data warehouse is close behind.",
    blocks: [
      { type: "kpi", label: "Over budget", source: "projects", agg: "count", tone: "danger", where: [where("spent", "gtField", "budget")] },
      { type: "table", title: "Over budget", source: "projects", where: [where("spent", "gtField", "budget")] },
      { type: "note", text: "Also worth a look: anything marked At risk, even if it is still under budget." },
      { type: "table", title: "At risk", source: "projects", where: [where("status", "eq", "At risk")] },
    ] } },
  { text: "Pipeline value by stage", keywords: ["pipeline", "deals", "stage", "opportunities", "sales", "funnel", "value"], needs: ["crm"], spec: {
    title: "Pipeline by stage", summary: "Open value sits mostly in Negotiation and Proposal.",
    blocks: [
      { type: "kpi", label: "Open pipeline", source: "deals", agg: "sum", field: "value", money: true, where: [where("stage", "nin", ["Won", "Lost"])] },
      { type: "kpi", label: "Won", source: "deals", agg: "sum", field: "value", money: true, tone: "success", where: [where("stage", "eq", "Won")] },
      { type: "bars", title: "Value by stage", source: "deals", groupBy: "stage", agg: "sum", field: "value", money: true },
      { type: "table", title: "Closing soonest", source: "deals", where: [where("stage", "nin", ["Won", "Lost"])], sort: { k: "close", dir: "asc" }, limit: 5 },
    ] } },
  { text: "Top customers by lifetime value", keywords: ["top", "best", "biggest", "customers", "clients", "accounts", "lifetime", "value", "revenue"], needs: ["crm"], spec: {
    title: "Top {customers} by lifetime value", summary: "Your five largest relationships. The top two account for over a third of the total.",
    blocks: [
      { type: "bars", title: "Lifetime value", source: "customers", groupBy: "name", agg: "sum", field: "value", money: true, where: [where("value", "gt", 60000)] },
      { type: "table", title: "Details", source: "customers", sort: { k: "value", dir: "desc" }, limit: 5 },
    ] } },
  { text: "What is running low on stock?", keywords: ["stock", "low", "reorder", "inventory", "running", "out", "items", "products"], needs: ["inventory"], spec: {
    title: "Below reorder point", summary: "Three items are under their reorder level. The sensor module is the most urgent at under a third of target.",
    blocks: [
      { type: "kpi", label: "Items below reorder", source: "products", agg: "count", tone: "danger", where: [where("stock", "ltField", "reorder")] },
      { type: "table", title: "Reorder now", source: "products", where: [where("stock", "ltField", "reorder")], sort: { k: "stock", dir: "asc" } },
    ] } },
  { text: "Expenses by category", keywords: ["expenses", "spending", "category", "costs", "spend"], needs: ["finance"], spec: {
    title: "Expenses by category", summary: "Travel is the largest category this month.",
    blocks: [
      { type: "kpi", label: "Total expenses", source: "expenses", agg: "sum", field: "amount", money: true },
      { type: "kpi", label: "Awaiting approval", source: "expenses", agg: "count", where: [where("status", "eq", "Pending")] },
      { type: "bars", title: "By category", source: "expenses", groupBy: "category", agg: "sum", field: "amount", money: true },
      { type: "table", title: "Needs approval", source: "expenses", where: [where("status", "eq", "Pending")] },
    ] } },
  { text: "Who is on leave soon?", keywords: ["leave", "holiday", "vacation", "away", "off", "absent", "who", "time"], needs: ["people"], spec: {
    title: "Upcoming and current leave", summary: "Approved and pending requests, soonest first.",
    blocks: [
      { type: "kpi", label: "Pending approval", source: "leave", agg: "count", where: [where("status", "eq", "Pending")] },
      { type: "table", title: "Leave", source: "leave", where: [where("status", "in", ["Approved", "Pending"])], sort: { k: "from", dir: "asc" } },
    ] } },
  { text: "Urgent and high priority tickets", keywords: ["tickets", "urgent", "priority", "support", "high", "escalations", "issues"], needs: ["support"], spec: {
    title: "Urgent and high priority tickets", summary: "Open tickets that need attention today.",
    blocks: [
      { type: "kpi", label: "Open and urgent or high", source: "tickets", agg: "count", tone: "danger", where: [where("priority", "in", ["Urgent", "High"]), where("status", "nin", ["Resolved"])] },
      { type: "table", title: "Tickets", source: "tickets", where: [where("priority", "in", ["Urgent", "High"]), where("status", "nin", ["Resolved"])] },
    ] } },
  { text: "Delayed work orders and failed checks", keywords: ["work", "orders", "delayed", "production", "quality", "failed", "late", "manufacturing"], needs: ["manufacturing"], spec: {
    title: "Production problems", summary: "One work order is behind schedule and one quality check failed. They are on the same product line.",
    blocks: [
      { type: "kpi", label: "Delayed orders", source: "workorders", agg: "count", tone: "danger", where: [where("status", "eq", "Delayed")] },
      { type: "kpi", label: "Failed checks", source: "quality", agg: "count", tone: "danger", where: [where("status", "eq", "Failed")] },
      { type: "table", title: "Delayed work orders", source: "workorders", where: [where("status", "eq", "Delayed")] },
      { type: "table", title: "Failed quality checks", source: "quality", where: [where("status", "eq", "Failed")] },
    ] } },
  { text: "MRR by plan, and who is past due", keywords: ["mrr", "plan", "subscriptions", "recurring", "past", "due", "saas", "churn"], needs: ["saas"], spec: {
    title: "MRR by plan", summary: "Enterprise and Scale carry most of the recurring revenue. One account is past due.",
    blocks: [
      { type: "kpi", label: "MRR (listed subscriptions)", source: "subscriptions", agg: "sum", field: "mrr", money: true, where: [where("status", "nin", ["Cancelled"])] },
      { type: "kpi", label: "Past due", source: "subscriptions", agg: "count", tone: "danger", where: [where("status", "eq", "Past due")] },
      { type: "bars", title: "MRR by plan", source: "subscriptions", groupBy: "plan", agg: "sum", field: "mrr", money: true, where: [where("status", "nin", ["Cancelled"])] },
      { type: "table", title: "Past due", source: "subscriptions", where: [where("status", "eq", "Past due")] },
    ] } },
  { text: "Bills I still need to pay", keywords: ["bills", "pay", "payable", "vendors", "due", "owe", "unpaid"], needs: ["finance"], spec: {
    title: "Bills to pay", summary: "Open and overdue bills, oldest due date first.",
    blocks: [
      { type: "kpi", label: "To pay", source: "bills", agg: "sum", field: "amount", money: true, where: [where("status", "in", ["Open", "Overdue"])] },
      { type: "kpi", label: "Overdue", source: "bills", agg: "sum", field: "amount", money: true, tone: "danger", where: [where("status", "eq", "Overdue")] },
      { type: "table", title: "Bills", source: "bills", where: [where("status", "in", ["Open", "Overdue"])], sort: { k: "due", dir: "asc" } },
    ] } },
  { text: "Retainers going over their hours", keywords: ["retainers", "hours", "over", "scope", "agency", "services", "burn"], needs: ["services"], spec: {
    title: "Retainers over hours", summary: "These clients have used more hours than their retainer covers: either rescope or bill the overage.",
    blocks: [
      { type: "kpi", label: "Over their hours", source: "retainers", agg: "count", tone: "danger", where: [where("used", "gtField", "hours")] },
      { type: "table", title: "Over", source: "retainers", where: [where("used", "gtField", "hours")] },
    ] } },
  { text: "Customers at risk", keywords: ["customers", "clients", "accounts", "risk", "churn", "churned", "losing", "health"], needs: ["crm"], spec: {
    title: "{Customers} at risk", summary: "At-risk and churned relationships with their open activities and deal value.",
    blocks: [
      { type: "kpi", label: "At risk or churned", source: "customers", agg: "count", tone: "danger", where: [where("status", "in", ["At risk", "Churned"])] },
      { type: "table", title: "{Customers}", source: "customers", where: [where("status", "in", ["At risk", "Churned"])] },
      { type: "table", title: "Overdue activities", source: "activities", where: [where("status", "eq", "Overdue")] },
    ] } },
]

const PROPOSE = (title: string, summary: string, text: string, keywords: string[], needs: string[], kinds: string[]): Phrase =>
  ({ text, keywords, needs, spec: { title, summary, blocks: [{ type: "proposals", kinds }] } })
const HONEST = "Suggested by rules, not a live model. Review each one; nothing runs until you approve it."
export const PROPOSAL_PHRASES: Phrase[] = [
  PROPOSE("Chase the overdue invoices", `Drafted reminders for every overdue invoice, using the contact on file. ${HONEST}`, "Chase the overdue invoices", ["chase", "remind", "reminders", "collect"], ["finance"], ["invoice-overdue"]),
  PROPOSE("Reorder what is low on stock", `Draft purchase orders for items under their reorder point. ${HONEST}`, "Reorder what is low on stock", ["reorder", "restock", "purchase"], ["inventory"], ["reorder"]),
  PROPOSE("Follow up on stalled deals", `Deals with no activity planned, or past their close date. ${HONEST}`, "Follow up on stalled deals", ["stalled", "follow", "chase", "stuck"], ["crm"], ["deal-stalled", "deal-late"]),
  PROPOSE("Everything that needs a decision today", `Every open exception with a ready-to-run action. ${HONEST}`, "What needs my decision today?", ["decision", "today", "exceptions", "inbox", "attention", "todo"], [], []),
]
export const PHRASES: Phrase[] = [...BASE, ...PROPOSAL_PHRASES]

// "Why is X" questions: each resolves to the same explainer the KPI tile opens.
const EXPLAIN_PHRASES: [string, string, string[], string[]][] = [
  ["cash", "Explain cash on hand", ["cash", "balance", "bank"], ["finance"]], ["revenue-month", "Explain revenue this month", ["revenue", "sales", "income"], ["finance"]],
  ["outstanding", "Explain outstanding invoices", ["outstanding", "receivables", "invoices"], ["finance"]], ["net-profit", "Explain net profit", ["profit", "margin"], ["finance"]],
  ["pipeline", "Explain open pipeline", ["pipeline", "deals"], ["crm"]], ["win-rate", "Explain win rate", ["win", "rate", "won"], ["crm"]],
  ["mrr", "Explain MRR", ["mrr", "recurring"], ["saas"]], ["churn", "Explain monthly churn", ["churn", "cancel"], ["saas"]],
  ["stock-value", "Explain stock value", ["stock", "inventory", "value"], ["inventory"]], ["open-tickets", "Explain open tickets", ["tickets", "support", "open"], ["support"]],
]
for (const [id, text, kw, needs] of EXPLAIN_PHRASES)
  PHRASES.push({ text, keywords: [...kw, "why"], needs, spec: { title: text.replace("Explain", "Why is") + "?", summary: "Where the figure comes from, step by step, with the rows behind it.", blocks: [{ type: "explain", id }] } })

const stop = new Set(["the", "a", "an", "of", "to", "is", "are", "my", "me", "show", "what", "which", "by", "and", "for", "in", "i", "still", "need"])
const toks = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !stop.has(w))

/** Stand-in for the model: pick the preset whose keywords overlap the question most. */
export function resolve(input: string, enabled: string[]): { phrase?: Phrase; blocked?: Phrase } {
  const exact = PROPOSAL_PHRASES.find((p) => p.text.toLowerCase() === input.trim().toLowerCase())
  if (exact) return exact.needs.every((m) => enabled.includes(m)) ? { phrase: exact } : { blocked: exact }
  const q = new Set(toks(input))
  const scored = PHRASES.map((p) => ({ p, s: [...p.keywords, ...toks(p.text)].filter((k, i, a) => a.indexOf(k) === i && q.has(k)).length })).filter((x) => x.s >= 1).sort((a, b) => b.s - a.s)
  const best = scored.find((x) => x.p.needs.every((m) => enabled.includes(m)))
  if (best && best.s >= (scored[0].s - 0)) return { phrase: best.p }
  return scored[0] ? { blocked: scored[0].p } : {}
}
