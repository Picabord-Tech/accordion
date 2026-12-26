import { useConfig } from "@/lib/config"
import { fmt, money, scale, taxSplit } from "@/lib/format"
import type { Row } from "@/lib/seed"

/** A computed value on a record, with its formula in words and the inputs that went in. */
export interface Lineage { label: string; value: string; formula: string; inputs: string[] }
type D = Record<string, Row[]>
const n = (v: unknown) => Number(v) || 0
const minor = (x: number) => fmt(x / scale())

const HEALTH_STATUS: Record<string, number> = { Active: 0, Lead: 10, "At risk": 30, Churned: 60 }

/** Derived values per table. Each entry is a pure function of the row and the live data. */
export const DERIVED: Record<string, Record<string, (r: Row, D: D) => Lineage>> = {
  invoices: {
    tax: (r) => {
      const { taxName = "Tax", taxRate = 0, taxInclusive = false } = useConfig.getState(), x = taxSplit(n(r.amount))
      return { label: `${taxName} ${taxRate}%`, value: minor(x.tax),
        formula: taxInclusive ? "Tax = total - total / (1 + rate). The amount already includes tax." : "Tax = subtotal x rate. It is added on top of the amount.",
        inputs: [`Invoice amount: ${money(n(r.amount))}`, `Rate: ${taxRate}%${taxInclusive ? " (inclusive)" : " (exclusive)"}`] }
    },
    total: (r) => {
      const { taxInclusive = false } = useConfig.getState(), x = taxSplit(n(r.amount))
      return { label: "Total", value: minor(x.total), formula: taxInclusive ? "Total = the invoice amount, tax included." : "Total = subtotal + tax.", inputs: [`Subtotal: ${minor(x.sub)}`, `Tax: ${minor(x.tax)}`] }
    },
  },
  customers: {
    health: (r, D) => {
      const od = (D.invoices ?? []).filter((i) => i.customer === r.name && i.status === "Overdue").length
      const oa = (D.activities ?? []).filter((a) => a.customer === r.name && a.status === "Overdue").length
      const base = HEALTH_STATUS[String(r.status)] ?? 0, score = Math.max(0, 100 - base - od * 15 - oa * 10)
      return { label: "Health score", value: `${score} / 100`, formula: "Health = 100 - status penalty - 15 per overdue invoice - 10 per overdue activity (never below 0).",
        inputs: [`Status ${r.status}: -${base}`, `Overdue invoices: ${od} (-${od * 15})`, `Overdue activities: ${oa} (-${oa * 10})`] }
    },
  },
  products: {
    stockValue: (r) => ({ label: "Stock value", value: money(n(r.stock) * n(r.price)), formula: "Stock value = units on hand x unit price.", inputs: [`On hand: ${r.stock}`, `Unit price: ${money(n(r.price))}`] }),
  },
  projects: {
    burn: (r) => ({ label: "Budget burn", value: `${n(r.budget) ? Math.round((n(r.spent) / n(r.budget)) * 100) : 0}%`, formula: "Burn = spent / budget.", inputs: [`Spent: ${money(n(r.spent))}`, `Budget: ${money(n(r.budget))}`] }),
  },
  plans: {
    mrr: (r) => ({ label: "MRR for this plan", value: money(n(r.mrr)), formula: "Plan MRR = monthly price x subscribers.", inputs: [`Price: ${money(n(r.price))}`, `Subscribers: ${r.subscribers}`] }),
  },
  deals: {
    winRate: (r, D) => {
      const mine = (D.deals ?? []).filter((d) => d.owner === r.owner), won = mine.filter((d) => d.stage === "Won").length, lost = mine.filter((d) => d.stage === "Lost").length
      return { label: `${r.owner}'s win rate`, value: won + lost ? `${Math.round((won / (won + lost)) * 100)}%` : "No closed deals", formula: "Win rate = deals won / (deals won + deals lost), for this owner.", inputs: [`Won: ${won}`, `Lost: ${lost}`, "Open deals are not counted."] }
    },
  },
}
