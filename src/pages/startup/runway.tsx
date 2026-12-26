import { useId, useState } from "react"
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { CheckCircle, WarningCircle } from "@phosphor-icons/react"
import { Page, Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { tip } from "@/pages/charts"
import { SALARY_MONTHLY } from "@/lib/seed"
import { money } from "@/lib/format"
import { Ctl, axis, grid, m0, monthLabel, monthStart, project, runwayText, useBase } from "./shared"

const HORIZON = 36

export function Runway() {
  const { cash, rev, exp, employees } = useBase()
  const [hires, setHires] = useState(0), [growth, setGrowth] = useState(0), [cut, setCut] = useState(0)
  const gid = useId()
  const spend = exp * (1 - cut / 100) + hires * SALARY_MONTHLY
  const net = spend - rev
  // the default-alive test runs five years out so a slow slide is still caught
  const sim = project(cash, rev, spend, growth / 100, 60)
  const zero = sim.findIndex((p) => p.cash <= 0)
  const even = sim.findIndex((p) => p.rev >= spend)
  const alive = zero === -1 || (even !== -1 && even < zero)
  const data = sim.slice(0, HORIZON + 1).map((p, t) => ({ x: monthLabel(monthStart(t)), cash: Math.max(0, Math.round(p.cash)) }))
  const zeroX = zero !== -1 && zero <= HORIZON ? data[zero].x : null
  const zeroDate = zero === -1 ? null : monthLabel(monthStart(zero), true)
  const positive = net <= 0
  return (
    <Page title="Runway & burn" crumbs={[{ label: "Startup" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Cash on hand" value={m0(cash)} hint="ledger balance" />
          <Stat label="Gross burn" value={m0(spend)} hint="monthly spend" invert delta={cut || hires ? ((spend - exp) / exp) * 100 : undefined} />
          <Stat label={positive ? "Net surplus" : "Net burn"} value={m0(Math.abs(net))} tone={positive ? "success" : "danger"} hint={positive ? `per month, revenue ${m0(rev)} exceeds spend` : `per month, after ${m0(rev)} revenue`} />
          <Stat label="Runway" value={runwayText(cash, net)} tone={positive ? "success" : net > 0 && cash / net < 12 ? "danger" : undefined} hint={positive ? "no zero-cash date at this run-rate" : "cash divided by net burn"} />
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <Slab className={alive ? "" : "ring-2 ring-destructive"}>
              <div className="flex items-start gap-3" role="status">
                {alive ? <CheckCircle weight="fill" className="mt-0.5 size-6 shrink-0 text-success" /> : <WarningCircle weight="fill" className="mt-0.5 size-6 shrink-0 text-destructive" />}
                <div>
                  <p className="text-base font-medium">{alive ? "Default alive" : "Default dead"}</p>
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {alive
                      ? zero === -1 ? "At this run-rate the company never runs out of cash." : `Revenue covers spend before the money runs out (break-even in ${even} months, cash would hit zero in ${zero}).`
                      : `Spend stays above revenue, so cash reaches zero in ${monthLabel(monthStart(zero), true)} unless something changes.`}
                  </p>
                </div>
              </div>
            </Slab>
            <Slab title="Cash over the next 36 months" sub={zeroDate ? `Cash reaches zero in ${zeroDate}; the line stops at zero` : "Cash never reaches zero in this scenario"}>
              <div className="h-[220px] sm:h-[300px]" role="img" aria-label={`Projected cash from ${money(cash, true)} today to ${money(data.at(-1)!.cash, true)} in 36 months${zeroDate ? `, reaching zero in ${zeroDate}` : ""}`}>
                <ResponsiveContainer>
                  <AreaChart data={data}>
                    <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--chart-1)" stopOpacity={0.3} /><stop offset="1" stopColor="var(--chart-1)" stopOpacity={0.02} /></linearGradient></defs>
                    <CartesianGrid vertical={false} stroke={grid} />
                    <XAxis dataKey="x" {...axis} interval={5} /><YAxis {...axis} width={52} tickFormatter={(v) => money(v, true)} domain={[0, "auto"]} />
                    <Tooltip {...tip} formatter={(v) => money(Number(v))} />
                    <ReferenceLine y={0} stroke="var(--destructive)" strokeDasharray="4 4" />
                    {zeroX && <ReferenceLine x={zeroX} stroke="var(--destructive)" label={{ value: `Zero cash, ${zeroX}`, fill: "var(--destructive)", fontSize: 11, position: "insideTopLeft" }} />}
                    <Area type="monotone" dataKey="cash" name="Cash" stroke="var(--chart-1)" fill={`url(#${gid})`} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Slab>
          </div>
          <Slab title="Scenario" sub="Move a slider, everything recomputes">
            <div className="flex flex-col gap-5">
              <Ctl label="Extra hires" value={hires} text={`${hires} (${m0(hires * SALARY_MONTHLY)}/mo)`} min={0} max={20} onChange={setHires} hint={`${employees} people today; each new hire costs ${money(SALARY_MONTHLY)} a month.`} />
              <Ctl label="Monthly revenue growth" value={growth} text={`${growth}%`} min={0} max={10} step={0.5} onChange={setGrowth} hint="Compounds each month on today's revenue. Spend is held flat." />
              <Ctl label="Cost cuts" value={cut} text={`${cut}%`} min={0} max={40} onChange={setCut} hint={`Applied to today's spend of ${money(exp, true)} a month.`} />
            </div>
          </Slab>
        </div>
      </div>
    </Page>
  )
}
