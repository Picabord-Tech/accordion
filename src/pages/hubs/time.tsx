import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { useT } from "@/lib/use-t"
import { Grid, Hub, HBars, HeatGrid, HeatLegend, Ring, TODAY, addDays, dow, group, num, short, useRows } from "@/components/viz"
import { wave } from "@/lib/seed"

export default function TimeHub() {
  const t = useT()
  const ts = useRows("timesheets"), emp = useRows("employees")
  const days = Array.from({ length: 7 }, (_, i) => addDays(TODAY, i - 6))
  // Logged entries are live; the seeded baseline fills the other working days so the week reads like a real one.
  const hrs = (who: string, i: number, d: string) => (dow(d) % 6 === 0 ? 0 : Math.round(4 + wave(emp.findIndex((e) => e.name === who), i) * 4)) + ts.filter((x) => x.who === who && x.date === d).reduce((a, x) => a + num(x.hours), 0)
  const bill = ts.filter((x) => x.billable === "Yes").reduce((a, x) => a + num(x.hours), 0), all = ts.reduce((a, x) => a + num(x.hours), 0)
  const pct = all ? Math.round((bill / all) * 100) : 0
  const total = emp.reduce((a, e) => a + days.reduce((b, d, i) => b + hrs(String(e.name), i, d), 0), 0)
  return (
    <Hub crumb="Time tracking">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Hours this week" value={Math.round(total)} hint={`${emp.length} people`} />
        <Stat label="Logged entries" value={ts.length} hint={`${all} h in the log`} />
        <Stat label="Billable ratio" value={`${pct}%`} tone={pct >= 70 ? "success" : undefined} hint="of logged hours" />
        <Stat label="Non-billable" value={`${all - bill} h`} />
      </div>
      <Slab title="Week at a glance" sub="Hours per person per day, last 7 days">
        <HeatGrid label="Hours by person and day" rows={emp.map((e) => String(e.name))} cols={days.map((d) => short(d).replace(" ", " "))} max={10} fmtLabel=" h"
          cells={emp.map((e) => days.map((d, i) => ({ v: hrs(String(e.name), i, d), t: hrs(String(e.name), i, d) ? String(Math.round(hrs(String(e.name), i, d) * 10) / 10) : "" })))} />
        <HeatLegend lo="Fewer hours" hi="More hours" />
      </Slab>
      <Grid>
        <Slab title="Billable ratio"><Ring label="Billable and non-billable hours" center={`${pct}%`} sub="billable" parts={[{ name: "Billable", v: bill, color: "var(--chart-5)" }, { name: "Non-billable", v: all - bill, color: "var(--chart-4)" }]} /></Slab>
        <Slab title={`Hours by ${t("{project}")}`}><HBars label="Hours by project" fmt={(n) => `${n} h`} items={group(ts, (x) => String(x.project), (x) => num(x.hours)).sort((a, b) => b.v - a.v)} /></Slab>
      </Grid>
    </Hub>
  )
}
