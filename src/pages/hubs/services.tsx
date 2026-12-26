import type { Row } from "@/lib/seed"
import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { money } from "@/lib/format"
import { useT } from "@/lib/use-t"
import { Grid, HBars, Hub, HeatGrid, HeatLegend, num, useRows } from "@/components/viz"
import { wave } from "@/lib/seed"

const WEEKS = ["W-5", "W-4", "W-3", "W-2", "W-1", "Now"]

export default function ServicesHub() {
  const t = useT()
  const ut = useRows("utilisation"), rt = useRows("retainers")
  // Earlier weeks are seeded around the person's current booking; the latest week is live (booked / capacity).
  const pct = (p: Row, i: number, w: number) => { const now = (num(p.booked) / Math.max(1, num(p.capacity))) * 100; return w === 5 ? now : Math.max(10, Math.min(120, now + (wave(i, w) - 0.5) * 30)) }
  const cap = ut.reduce((a, p) => a + num(p.capacity), 0), bill = ut.reduce((a, p) => a + num(p.billable), 0)
  const live = rt.filter((r) => r.status !== "Paused")
  return (
    <Hub crumb="Services">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Billable utilisation" value={`${cap ? Math.round((bill / cap) * 100) : 0}%`} hint={`${bill} of ${cap} h`} />
        <Stat explain="retainer-revenue" label="Retainer revenue" value={money(rt.reduce((a, r) => a + num(r.monthly), 0), true)} hint="per month" />
        <Stat label="Hours used" value={rt.reduce((a, r) => a + num(r.used), 0)} hint={`of ${rt.reduce((a, r) => a + num(r.hours), 0)} committed`} />
        <Stat explain="retainers-over" label="Over budget" value={rt.filter((r) => num(r.used) > num(r.hours)).length} tone="danger" hint="retainers" />
      </div>
      <Slab title="Utilisation by person" sub="Booked hours as a share of capacity, last six weeks; over 100% is overbooked">
        <HeatGrid label="Utilisation by person and week" rows={ut.map((p) => String(p.name))} cols={WEEKS} max={110} fmtLabel="%"
          cells={ut.map((p, i) => WEEKS.map((_, w) => { const v = Math.round(pct(p, i, w)); return { v, t: `${v}`, c: v > 100 ? "var(--destructive)" : undefined } }))} />
        <HeatLegend lo="Light" hi="Full (red is over 100%)" />
      </Slab>
      <Grid>
        <Slab title="Retainer burn" sub="Hours used against the monthly allowance; the tick is 100%">
          <HBars label="Retainer hours used as a share of allowance" max={140} fmt={(n) => `${Math.round(n)}%`}
            items={live.map((r) => { const p = (num(r.used) / Math.max(1, num(r.hours))) * 100; return { name: String(r.client), sub: `${r.used} of ${r.hours} h`, v: p, over: p > 100, mark: 100 } })} />
        </Slab>
        <Slab title={`Revenue by ${t("{customer}")}`} sub="Monthly retainer fee"><HBars label="Retainer revenue by client" fmt={(n) => money(n, true)} items={[...rt].sort((a, b) => num(b.monthly) - num(a.monthly)).map((r) => ({ name: String(r.client), sub: String(r.status), v: num(r.monthly) }))} /></Slab>
      </Grid>
    </Hub>
  )
}
