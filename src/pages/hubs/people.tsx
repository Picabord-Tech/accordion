import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Badge } from "@/components/ui/badge"
import { Legend } from "@/components/charts-mini"
import { Avatar, Columns, Grid, HBars, Hub, HeatGrid, PAL, TODAY, addDays, daysBetween, dow, group, short, useRows } from "@/components/viz"

const KIND: Record<string, string> = { Annual: "var(--chart-1)", Sick: "var(--chart-4)", Parental: "var(--chart-2)" }

export default function PeopleHub() {
  const emp = useRows("employees"), leave = useRows("leave")
  const teams = group(emp, (e) => String(e.team)).sort((a, b) => b.v - a.v)
  const yrs = emp.map((e) => daysBetween(String(e.started), TODAY) / 365)
  const buckets = [["< 6 months", 0, 0.5], ["6-12 months", 0.5, 1], ["1-2 years", 1, 2], ["2+ years", 2, 99]] as const
  const days = Array.from({ length: 42 }, (_, i) => addDays(TODAY, i))
  const out = (who: string, d: string) => leave.find((l) => l.who === who && l.status !== "Rejected" && String(l.from) <= d && d <= String(l.to))
  const away = emp.filter((e) => e.status === "On leave").length
  return (
    <Hub crumb="People">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat explain="headcount" label="Headcount" value={emp.length} hint={`${teams.length} teams`} />
        <Stat label="Out today" value={emp.filter((e) => out(String(e.name), TODAY)).length} hint={`${away} on long leave`} />
        <Stat label="Average tenure" value={`${(yrs.reduce((a, b) => a + b, 0) / Math.max(1, yrs.length)).toFixed(1)} yrs`} />
        <Stat explain="pending-leave" label="Pending leave" value={leave.filter((l) => l.status === "Pending").length} hint="awaiting approval" />
      </div>
      <Grid>
        <Slab title="Headcount by team"><HBars label="Headcount by team" items={teams.map((t, i) => ({ name: t.name, v: t.v, color: PAL[i % PAL.length] }))} /></Slab>
        <Slab title="Tenure" sub="How long people have been here"><Columns label="People by tenure" items={buckets.map(([name, lo, hi]) => ({ name, v: yrs.filter((y) => y >= lo && y < hi).length }))} /></Slab>
      </Grid>
      <Slab title="Who is out, next 6 weeks" sub="Approved and pending leave by day; letters mark the kind (A annual, S sick, P parental)">
        <Legend items={Object.entries(KIND).map(([name, color]) => ({ name, color }))} />
        <HeatGrid label="Leave calendar for the next six weeks" rows={emp.map((e) => String(e.name))} cols={days.map((d) => (dow(d) === 1 || d === TODAY ? short(d).replace(" ", " ") : ""))} cell="h-6"
          cells={emp.map((e) => days.map((d) => { const l = out(String(e.name), d); return { v: l ? 1 : 0, c: l ? KIND[String(l.kind)] : "var(--heat-0)", t: l ? String(l.kind)[0] : "", title: `${e.name}, ${short(d)}: ${l ? `${l.kind} leave (${l.status})` : "in"}` } }))} />
      </Slab>
      <Slab title="Teams">
        <ul role="list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {teams.map((tm) => (
            <li key={tm.name} className="rounded-[16px] bg-muted/50 p-4">
              <p className="flex items-center justify-between text-sm font-medium">{tm.name}<span className="num text-muted-foreground">{tm.v}</span></p>
              <div className="mt-3 flex -space-x-2">{emp.filter((e) => e.team === tm.name).map((e) => <Avatar key={String(e.name)} name={String(e.name)} className="ring-2 ring-card" />)}</div>
              <p className="mt-3 truncate text-xs text-muted-foreground">{emp.filter((e) => e.team === tm.name).map((e) => String(e.name).split(" ")[0]).join(", ")}</p>
              {emp.some((e) => e.team === tm.name && e.status === "On leave") && <Badge tone="amber" dot className="mt-2">Someone on leave</Badge>}
            </li>))}
        </ul>
      </Slab>
    </Hub>
  )
}
