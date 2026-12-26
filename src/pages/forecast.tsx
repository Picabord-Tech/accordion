import { useId, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Page, Slab } from "@/components/page"
import { Stat, Status } from "@/components/kit"
import { Legend } from "@/components/charts-mini"
import { Slider } from "@/components/ui/slider"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { tip, usePhone } from "@/pages/charts"
import { Button } from "@/components/ui/button"
import { TODAY } from "@/pages/calendar"
import { BASE_CASH, useLedger } from "@/lib/ledger"
import { useData } from "@/lib/data"
import { date, money } from "@/lib/format"
import { SALARY_MONTHLY, SERIES } from "@/lib/seed"
import { STAGES } from "@/pages/deals"

const axis = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const
const grid = "color-mix(in srgb, var(--foreground) 8%, transparent)"
const DAY = 864e5, WEEKS = 13, WPM = 52 / 12
const ts = (s: string) => Date.parse(s + "T00:00:00Z")
const iso = (n: number) => new Date(n).toISOString().slice(0, 10)
const short = (s: string) => new Date(ts(s)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length

function Control({ label, value, text, min, max, step = 1, onChange, hint }: { label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (n: number) => void; hint: string }) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between text-[0.8125rem]"><label id={id} htmlFor={id} className="font-medium">{label}</label><span className="num text-muted-foreground">{text}</span></div>
      <Slider aria-label={label} className="my-1 h-11 sm:my-3 sm:h-auto pointer-coarse:h-11 pointer-coarse:[&_[data-slot=slider-thumb]]:size-6 pointer-coarse:[&_[data-slot=slider-track]]:h-1.5" min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

export function CashForecast() {
  const rows = useData((s) => s.rows)
  const paidExtra = useLedger((s) => s.paidExtra)
  const [delay, setDelay] = useState(7), [hires, setHires] = useState(0), [growth, setGrowth] = useState(0), [buffer, setBuffer] = useState(2)

  const start = BASE_CASH + paidExtra
  const recurring = avg(SERIES.expenses), payroll = rows.employees.length * SALARY_MONTHLY, hirePay = hires * SALARY_MONTHLY
  const fixedMonth = recurring + payroll + hirePay
  const threshold = fixedMonth * buffer
  const runRate = (SERIES.revenue.at(-1)! * (1 + growth / 100)) / WPM
  const wk0 = ts(TODAY)
  const idx = (d: string) => Math.floor((ts(d) - wk0) / (7 * DAY))
  const inflow = Array(WEEKS).fill(0), bills = Array(WEEKS).fill(0)
  rows.invoices.forEach((r) => {
    if (r.status !== "Open" && r.status !== "Overdue") return
    const at = r.status === "Overdue" ? Math.max(0, delay) : Math.max(0, Math.floor((ts(String(r.due)) - wk0) / DAY) + delay)
    const w = Math.floor(at / 7)
    if (w < WEEKS) inflow[w] += Number(r.amount)
  })
  rows.bills.forEach((r) => {
    if (r.status === "Paid") return
    const w = Math.max(0, idx(String(r.due)))
    if (w < WEEKS) bills[w] += Number(r.amount)
  })
  let bal = start
  const data = Array.from({ length: WEEKS }, (_, w) => {
    const run = w >= 5 ? runRate : 0
    const rec = Math.round(recurring / WPM), pay = Math.round((payroll + hirePay) / WPM)
    const net = Math.round(inflow[w] + run) - bills[w] - rec - pay
    bal += net
    return { x: short(iso(wk0 + w * 7 * DAY)), from: iso(wk0 + w * 7 * DAY), inflow: Math.round(inflow[w] + run), bills: bills[w], rec, pay, net, balance: Math.round(bal) }
  })
  const vals = data.map((d) => d.balance)
  const hi = Math.max(start, ...vals), lo = Math.min(start, ...vals, threshold)
  const split = Math.min(1, Math.max(0, (hi - threshold) / (hi - lo || 1)))
  const low = data.filter((d) => d.balance < threshold)
  const min = data.reduce((a, d) => (d.balance < a.balance ? d : a), data[0])
  const gid = useId()
  const phone = usePhone(), [showA, setShowA] = useState(false)

  return (
    <Page title="Forecast" crumbs={[{ label: "Finance" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Cash today" value={money(start, true)} hint="ledger balance" />
          <Stat label="Cash in 13 weeks" value={money(vals.at(-1)!, true)} tone={vals.at(-1)! < threshold ? "danger" : undefined} delta={((vals.at(-1)! - start) / start) * 100} hint="vs today" />
          <Stat label="Lowest point" value={money(min.balance, true)} tone={min.balance < threshold ? "danger" : "success"} hint={`week of ${short(min.from)}`} />
          <Stat label="Weeks below buffer" value={low.length} tone={low.length ? "danger" : "success"} hint={`buffer ${money(threshold, true)}`} />
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <Slab title="13-week cash balance" sub={low.length ? `Below the buffer in ${low.length} week${low.length > 1 ? "s" : ""}, shown in red` : "Stays above the buffer"}>
            <Legend items={[{ name: "Balance", color: "var(--chart-1)" }, { name: "Below buffer", color: "var(--destructive)" }]} />
            <div style={{ height: phone ? 210 : 280 }} role="img" aria-label={`Weekly cash balance from ${money(start, true)} to ${money(vals.at(-1)!, true)}, lowest ${money(min.balance, true)}`}>
              <ResponsiveContainer>
                <AreaChart data={data}>
                  <defs>
                    <linearGradient id={gid + "s"} x1="0" y1="0" x2="0" y2="1"><stop offset={split} stopColor="var(--chart-1)" /><stop offset={split} stopColor="var(--destructive)" /></linearGradient>
                    <linearGradient id={gid + "f"} x1="0" y1="0" x2="0" y2="1"><stop offset={split} stopColor="var(--chart-1)" stopOpacity={0.25} /><stop offset={split} stopColor="var(--destructive)" stopOpacity={0.35} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={grid} />
                  <XAxis dataKey="x" {...axis} interval={phone ? 2 : "preserveEnd"} /><YAxis {...axis} width={phone ? 44 : 52} tickFormatter={(v) => money(v, true)} domain={[lo, hi]} />
                  <Tooltip {...tip} formatter={(v) => money(Number(v))} />
                  <ReferenceLine y={threshold} stroke="var(--destructive)" strokeDasharray="4 4" label={{ value: "Buffer", fill: "var(--destructive)", fontSize: 11, position: "insideTopRight" }} />
                  <Area type="monotone" dataKey="balance" name="Balance" stroke={`url(#${gid}s)`} fill={`url(#${gid}f)`} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Slab>
          <Slab className="order-first xl:order-none" title="Assumptions" sub="Move a slider, the forecast recomputes" aside={<Button size="sm" variant="outline" className="sm:hidden" aria-expanded={showA} onClick={() => setShowA(!showA)}>{showA ? "Hide" : "Adjust"}</Button>}>
            <div className={`flex-col gap-5 sm:flex ${showA ? "flex" : "hidden"}`}>
              <Control label="Collection delay" value={delay} text={`${delay} days`} min={0} max={60} onChange={setDelay} hint="Open invoices arrive this long after their due date; overdue ones this long from today." />
              <Control label="Extra hires" value={hires} text={`${hires} (${money(hirePay, true)}/mo)`} min={0} max={10} onChange={setHires} hint={`${rows.employees.length} people today at ${money(SALARY_MONTHLY)} per month each.`} />
              <Control label="Revenue growth" value={growth} text={`${growth > 0 ? "+" : ""}${growth}%`} min={-20} max={30} onChange={setGrowth} hint={`Applied to run-rate receipts (${money(SERIES.revenue.at(-1)!, true)}/mo) from week 6, once invoiced work is collected.`} />
              <Control label="Cash buffer" value={buffer} text={`${buffer} months of fixed cost`} min={0} max={4} step={0.5} onChange={setBuffer} hint={`Fixed cost is ${money(fixedMonth, true)}/mo: average expenses ${money(recurring, true)} plus payroll ${money(payroll + hirePay, true)}.`} />
            </div>
          </Slab>
        </div>
        <Slab title="Weekly movements">
          <Table>
            <TableHeader><TableRow><TableHead>Week of</TableHead><TableHead className="text-right">Money in</TableHead><TableHead className="text-right">Bills</TableHead><TableHead className="text-right">Running costs</TableHead><TableHead className="text-right">Payroll</TableHead><TableHead className="text-right">Net</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
            <TableBody>{data.map((d) => (
              <TableRow key={d.from}>
                <TableCell className="font-medium">{short(d.from)}</TableCell>
                <TableCell className="num text-right">{money(d.inflow)}</TableCell><TableCell className="num text-right">{money(d.bills)}</TableCell>
                <TableCell className="num text-right">{money(d.rec)}</TableCell><TableCell className="num text-right">{money(d.pay)}</TableCell>
                <TableCell className="num text-right">{money(d.net)}</TableCell>
                <TableCell className={`num text-right font-medium ${d.balance < threshold ? "text-destructive" : ""}`}>{money(d.balance)}{d.balance < threshold && <span className="ml-1.5 text-xs">low</span>}</TableCell>
              </TableRow>))}</TableBody>
          </Table>
        </Slab>
      </div>
    </Page>
  )
}

const STAGE_COLOR: Record<string, string> = { New: "var(--chart-6)", Qualified: "var(--chart-2)", Proposal: "var(--chart-4)", Negotiation: "var(--chart-1)", Won: "var(--chart-5)" }
const DEFAULT_P: Record<string, number> = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 }

export function PipelineForecast() {
  const deals = useData((s) => s.rows.deals)
  const [p, setP] = useState(DEFAULT_P), phone = usePhone(), [showA, setShowA] = useState(false)
  const live = deals.filter((d) => d.stage !== "Lost")
  const open = live.filter((d) => d.stage !== "Won")
  const sum = (a: typeof deals, f: (d: (typeof deals)[number]) => number = (d) => Number(d.value)) => a.reduce((x, d) => x + f(d), 0)
  const w = (d: (typeof deals)[number]) => (Number(d.value) * (p[String(d.stage)] ?? 0)) / 100
  const commit = sum(live.filter((d) => d.stage === "Won" || d.stage === "Negotiation"))
  const best = commit + sum(live.filter((d) => d.stage === "Proposal" || d.stage === "Qualified"))
  const months = [...new Set(live.map((d) => String(d.close).slice(0, 7)))].sort()
  const chart = months.map((m) => ({ x: new Date(ts(m + "-01")).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }), ...Object.fromEntries(Object.keys(STAGE_COLOR).map((s) => [s, Math.round(sum(live.filter((d) => String(d.close).startsWith(m) && d.stage === s), w))])) }))
  const stages = STAGES.filter((s) => s !== "Lost")
  const sorted = [...live].sort((a, b) => String(a.close).localeCompare(String(b.close)))

  return (
    <Page title="Forecast" crumbs={[{ label: "CRM" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Weighted forecast" value={money(sum(live, w), true)} hint="value times stage probability" tone="success" />
          <Stat label="Commit" value={money(commit, true)} hint="Won plus Negotiation" />
          <Stat label="Best case" value={money(best, true)} hint="commit plus Proposal and Qualified" />
          <Stat label="Open pipeline" value={money(sum(open), true)} hint={`${open.length} open deals, unweighted`} />
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <Slab title="Weighted value by expected close month">
            <Legend items={Object.entries(STAGE_COLOR).map(([name, color]) => ({ name, color }))} />
            <div style={{ height: phone ? 210 : 260 }} role="img" aria-label="Weighted deal value by expected close month, stacked by stage">
              <ResponsiveContainer>
                <BarChart data={chart}>
                  <CartesianGrid vertical={false} stroke={grid} />
                  <XAxis dataKey="x" {...axis} interval="preserveStartEnd" /><YAxis {...axis} width={phone ? 40 : 48} tickFormatter={(v) => money(v, true)} />
                  <Tooltip {...tip} formatter={(v) => money(Number(v))} />
                  {Object.entries(STAGE_COLOR).map(([s, c]) => <Bar key={s} dataKey={s} stackId="a" fill={c} maxBarSize={44} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Slab>
          <Slab className="order-first xl:order-none" title="Stage probability" sub="Edit to re-weight the forecast" aside={<Button size="sm" variant="outline" className="sm:hidden" aria-expanded={showA} onClick={() => setShowA(!showA)}>{showA ? "Hide" : "Adjust"}</Button>}>
            <div className={`flex-col gap-4 sm:flex ${showA ? "flex" : "hidden"}`}>
              {stages.map((s) => <Control key={s} label={s} value={p[s]} text={`${p[s]}%`} min={0} max={100} step={5} onChange={(v) => setP({ ...p, [s]: v })} hint={`${live.filter((d) => d.stage === s).length} deals, ${money(sum(live.filter((d) => d.stage === s)), true)}`} />)}
            </div>
          </Slab>
        </div>
        <Slab title="Deals">
          <Table>
            <TableHeader><TableRow><TableHead>Deal</TableHead><TableHead>Stage</TableHead><TableHead>Expected close</TableHead><TableHead className="text-right">Value</TableHead><TableHead className="text-right">Probability</TableHead><TableHead className="text-right">Weighted</TableHead></TableRow></TableHeader>
            <TableBody>{sorted.map((d, i) => (
              <TableRow key={i}>
                <TableCell className="font-medium">{d.name}<span className="block text-xs font-normal text-muted-foreground">{d.customer}</span></TableCell>
                <TableCell><Status v={String(d.stage)} /></TableCell>
                <TableCell className="text-muted-foreground">{date(String(d.close))}</TableCell>
                <TableCell className="num text-right">{money(Number(d.value))}</TableCell>
                <TableCell className="num text-right">{p[String(d.stage)]}%</TableCell>
                <TableCell className="num text-right font-medium">{money(w(d))}</TableCell>
              </TableRow>))}</TableBody>
          </Table>
        </Slab>
      </div>
    </Page>
  )
}
