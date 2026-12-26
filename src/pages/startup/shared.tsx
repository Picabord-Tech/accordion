import { useData } from "@/lib/data"
import { BASE_CASH, useLedger } from "@/lib/ledger"
import { SERIES } from "@/lib/seed"
import { TODAY } from "@/components/viz"
import { Slider } from "@/components/ui/slider"
import { money } from "@/lib/format"

export const axis = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const
export const grid = "color-mix(in srgb, var(--foreground) 8%, transparent)"

/** First day of the month, n months after today's month. */
export const monthStart = (n: number) => { const d = new Date(TODAY + "T00:00:00Z"); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)).toISOString().slice(0, 10) }
export const monthLabel = (iso: string, long = false) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit", timeZone: "UTC" })

/** Today's cash and monthly run-rate: cash from the ledger, revenue and spend from the latest month of the books. */
export function useBase() {
  const paidExtra = useLedger((s) => s.paidExtra)
  const employees = useData((s) => s.rows.employees).length
  return { cash: BASE_CASH + paidExtra, rev: SERIES.revenue.at(-1)!, exp: SERIES.expenses.at(-1)!, employees }
}

/** Months of cash left at a given monthly net burn; null when the business is not burning cash. */
export const runwayOf = (cash: number, net: number) => (net > 0 ? cash / net : null)
export const runwayText = (cash: number, net: number) => { const r = runwayOf(cash, net); return r === null ? "Cash-flow positive" : `${r.toFixed(1)} months` }

/** Cash balance month by month: revenue grows `g` per month, spend stays flat. */
export function project(cash: number, rev: number, exp: number, g: number, months: number) {
  const out: { cash: number; rev: number }[] = []
  let c = cash
  for (let t = 0; t <= months; t++) { const r = rev * (1 + g) ** t; out.push({ cash: c, rev: r }); c -= exp - r }
  return out
}

export function Ctl({ label, text, value, min, max, step = 1, onChange, hint }: { label: string; text: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; hint: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[0.8125rem]"><span className="font-medium">{label}</span><span className="num text-muted-foreground">{text}</span></div>
      <Slider aria-label={label} className="my-1 h-11 sm:my-3 sm:h-auto pointer-coarse:h-11 pointer-coarse:[&_[data-slot=slider-thumb]]:size-6 pointer-coarse:[&_[data-slot=slider-track]]:h-1.5" min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

/** Whole dollars up to ten million, compact beyond. */
export const m0 = (n: number) => (Math.abs(n) < 1e7 ? money(Math.round(n)) : money(n, true))
