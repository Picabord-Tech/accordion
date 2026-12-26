import type { Row } from "@/lib/seed"
import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Lines } from "@/pages/charts"
import { useT } from "@/lib/use-t"
import { Columns, Gauge, Grid, HBars, Hub, HeatGrid, HeatLegend, PAL, TODAY, daysBetween, group, useRows } from "@/components/viz"
import { SERIES, trend } from "@/lib/seed"
import { Sparkline } from "@/components/charts-mini"

const PRI = ["Urgent", "High", "Normal", "Low"], ST = ["Open", "In progress", "Resolved"]

export default function SupportHub() {
  const t = useT()
  const tk = useRows("tickets")
  const open = tk.filter((x) => x.status !== "Resolved")
  const age = (x: Row) => daysBetween(String(x.opened), TODAY)
  const B = [["0-1 days", 0, 1], ["2-3 days", 2, 3], ["4-7 days", 4, 7], ["8+ days", 8, 999]] as const
  const csat = SERIES.csat.at(-1)!
  return (
    <Hub crumb="Support">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat explain="open-tickets" label="Open tickets" value={open.length} trend={trend(SERIES.tickets, open.length)} invert />
        <Stat explain="urgent-tickets" label="Urgent / high" value={open.filter((x) => x.priority === "Urgent" || x.priority === "High").length} tone="danger" hint="still open" />
        <Stat label="Median resolution" value={`${SERIES.resolveHrs.at(-1)} h`} trend={SERIES.resolveHrs} invert />
        <Stat label="Resolved" value={tk.filter((x) => x.status === "Resolved").length} tone="success" hint={`of ${tk.length} tickets`} />
      </div>
      <Grid>
        <Slab title="Priority by status" sub="Ticket counts"><HeatGrid label="Tickets by priority and status" rows={PRI} cols={ST} max={3} cell="h-10"
          cells={PRI.map((p) => ST.map((s) => ({ v: tk.filter((x) => x.priority === p && x.status === s).length })))} /><HeatLegend /></Slab>
        <Slab title="Ageing of open tickets"><Columns label="Open tickets by age" items={B.map(([name, lo, hi], i) => ({ name, v: open.filter((x) => age(x) >= lo && age(x) <= hi).length, color: i > 2 ? "var(--destructive)" : i > 1 ? "var(--chart-4)" : "var(--chart-1)" }))} /></Slab>
      </Grid>
      <Grid cols={3}>
        <Slab title="Assignee load" sub="Open tickets each"><HBars label="Open tickets by assignee" items={group(open, (x) => String(x.assignee)).sort((a, b) => b.v - a.v).map((a, i) => ({ ...a, color: PAL[i % 6] }))} /></Slab>
        <Slab title="Resolution time, 12 months" className="lg:col-span-1"><Lines data={SERIES.months.map((x, i) => ({ x, h: SERIES.resolveHrs[i] }))} k="h" name="Hours to resolve" fmt={(v) => `${v}h`} h={170} color="var(--chart-5)" /></Slab>
        <Slab title={`${t("{Customer}")} satisfaction`} sub="CSAT, last 12 months">
          <div className="flex items-center gap-4"><Gauge pct={csat} size={96} color="var(--chart-5)" label="CSAT" /><div className="min-w-0 flex-1"><p className="num-hero text-2xl">{csat}%</p><p className="text-xs text-muted-foreground">satisfied, up from {SERIES.csat[0]}% in Jan</p></div></div>
          <div className="mt-4"><Sparkline data={SERIES.csat} label="CSAT, last 12 months" className="text-success" /></div>
        </Slab>
      </Grid>
    </Hub>
  )
}
