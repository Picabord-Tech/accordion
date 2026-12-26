import type { Tone } from "@/components/ui/badge"
import { useConfig } from "@/lib/config"

/** Demo rates from USD, fixed and seeded: not live market rates. Seed amounts are all USD. */
export const CURRENCIES = { USD: 1, EUR: 0.92, GBP: 0.79, INR: 83.2, JPY: 151, AUD: 1.52 } as const
export type Currency = keyof typeof CURRENCIES
const cur = () => useConfig.getState().currency ?? "USD"
export const convert = (usd: number) => usd * CURRENCIES[cur()]
/** Format an amount already in the chosen currency. */
export const fmt = (n: number, compact = false) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur(), maximumFractionDigits: n % 1 && !compact && cur() !== "JPY" ? 2 : 0, notation: compact ? "compact" : "standard" }).format(n)
export const money = (n: number, compact = false) => fmt(Math.round(convert(n) * 100) / 100, compact)
/** Minor-unit scale of the chosen currency (JPY has none). */
export const scale = () => (cur() === "JPY" ? 1 : 100)
/** Split a USD document total into subtotal, tax and total in minor units of the chosen currency, per the tax settings. */
export function taxSplit(usd: number) {
  const { taxRate = 0, taxInclusive = false } = useConfig.getState()
  const total = Math.round(convert(usd) * scale())
  if (taxInclusive) { const tax = Math.round(total - total / (1 + taxRate / 100)); return { sub: total - tax, tax, total } }
  const tax = Math.round(total * taxRate / 100)
  return { sub: total, tax, total: total + tax }
}
export const date = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const rules: [RegExp, Tone][] = [
  [/^(paid|active|won|done|passed|approved|reimbursed|released|fulfilled|accepted|resolved|confirmed|received)$/i, "green"],
  [/^(overdue|failed|churned|lost|rejected|expired|cancelled|urgent|over|delayed)$/i, "red"],
  [/^(at risk|past due|pending|high|in review|in transit|on leave|paused)$/i, "amber"],
  [/^(open|sent|new|trial|draft|planned|scheduled|ordered|lead|in progress|normal)$/i, "sky"],
]
export const toneOf = (s: string): Tone => rules.find(([r]) => r.test(s))?.[1] ?? "grey"
