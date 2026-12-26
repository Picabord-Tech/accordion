import { Bar, CartesianGrid, ComposedChart, Legend as RLegend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Page, Slab } from "@/components/page"
import { Stat, Status } from "@/components/kit"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { num, useRows } from "@/components/viz"
import { tip } from "@/pages/charts"
import { SALARY_MONTHLY } from "@/lib/seed"
import { date, money } from "@/lib/format"
import { axis, grid, m0, monthLabel, monthStart, runwayOf, runwayText, useBase } from "./shared"

const cost = (mult: unknown) => num(mult) * SALARY_MONTHLY

export function Hiring() {
  const { cash, rev, exp, employees } = useBase()
  const hires = [...useRows("hires")].sort((a, b) => String(a.start).localeCompare(String(b.start)))
  const data = Array.from({ length: 12 }, (_, i) => {
    const m = monthStart(i).slice(0, 7), on = hires.filter((h) => String(h.start).slice(0, 7) <= m)
    return { x: monthLabel(monthStart(i)), headcount: employees + on.length, payroll: Math.round(employees * SALARY_MONTHLY + on.reduce((a, h) => a + cost(h.multiplier), 0)) }
  })
  const total = hires.reduce((a, h) => a + cost(h.multiplier), 0)
  let run = 0
  const net0 = exp - rev
  const rows = hires.map((h) => {
    run += cost(h.multiplier)
    const before = runwayOf(cash, net0 + run - cost(h.multiplier)), after = runwayOf(cash, net0 + run)
    const delta = after === null ? "no change, still cash-flow positive" : before === null ? `starts burning: ${after.toFixed(1)} months` : `${(after - before).toFixed(1)} months`
    return { h, cum: run, after: runwayText(cash, net0 + run), delta }
  })
  return (
    <Page title="Hiring plan" crumbs={[{ label: "Startup" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Open roles" value={String(hires.length)} hint={`${employees} people today`} />
          <Stat label="Headcount in 12 months" value={String(data.at(-1)!.headcount)} />
          <Stat label="Added payroll" value={`${m0(total)}/mo`} invert delta={(total / (employees * SALARY_MONTHLY)) * 100} hint="once everyone has started" />
          <Stat label="Runway after all hires" value={runwayText(cash, net0 + total)} tone={net0 + total > 0 ? "danger" : "success"} hint={`today: ${runwayText(cash, net0)}`} />
        </div>
        <Slab title="Headcount and payroll" sub="Next 12 months, from the start dates below">
          <div className="h-[220px] sm:h-[280px]" role="img" aria-label={`Headcount grows from ${data[0].headcount} to ${data.at(-1)!.headcount}; monthly payroll from ${money(data[0].payroll, true)} to ${money(data.at(-1)!.payroll, true)}`}>
            <ResponsiveContainer>
              <ComposedChart data={data}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="x" {...axis} interval="preserveStartEnd" minTickGap={16} />
                <YAxis yAxisId="p" {...axis} width={52} tickFormatter={m0} />
                <YAxis yAxisId="h" orientation="right" {...axis} width={32} allowDecimals={false} domain={[0, "dataMax + 8"]} />
                <Tooltip {...tip} formatter={(v, n) => (n === "Payroll" ? money(Number(v)) : v)} />
                <RLegend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="p" dataKey="payroll" name="Payroll" fill="var(--chart-1)" fillOpacity={0.7} radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Line yAxisId="h" type="stepAfter" dataKey="headcount" name="Headcount" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Slab>
        <Slab title="Open roles" sub={`Salary is ${money(SALARY_MONTHLY)} a month times the role's level. Runway counts every earlier hire.`}>
          <Table>
            <TableHeader><TableRow><TableHead>Role</TableHead><TableHead>Team</TableHead><TableHead>Starts</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Salary / mo</TableHead><TableHead className="text-right">Payroll added</TableHead><TableHead className="text-right">Runway after</TableHead><TableHead>Runway change</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map(({ h, cum, after, delta }, i) => (
              <TableRow key={i}><TableCell className="font-medium">{h.role}</TableCell><TableCell className="text-muted-foreground">{h.team}</TableCell><TableCell className="whitespace-nowrap text-muted-foreground">{date(String(h.start))}</TableCell>
                <TableCell><Status v={String(h.status)} /></TableCell><TableCell className="num text-right">{money(cost(h.multiplier))}</TableCell><TableCell className="num text-right">{money(cum)}</TableCell>
                <TableCell className="num text-right">{after}</TableCell><TableCell className="text-[0.8125rem] text-muted-foreground">{delta}</TableCell></TableRow>))}</TableBody>
          </Table>
        </Slab>
      </div>
    </Page>
  )
}
