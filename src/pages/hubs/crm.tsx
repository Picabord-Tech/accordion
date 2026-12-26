import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { money } from "@/lib/format"
import { useT } from "@/lib/use-t"
import { Avatar, Funnel, Grid, HBars, Hub, HeatGrid, HeatLegend, Item, Ring, TODAY, addDays, group, num, short, useRows } from "@/components/viz"
import { SERIES, trend } from "@/lib/seed"

const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won"]
const TONE: Record<string, string> = { Active: "var(--chart-5)", "At risk": "var(--chart-4)", Lead: "var(--chart-1)", Churned: "var(--chart-3)" }

export default function CrmHub() {
  const t = useT()
  const cust = useRows("customers"), deals = useRows("deals"), acts = useRows("activities")
  const reach = STAGES.map((s, i) => ({ name: s, v: deals.filter((d) => STAGES.indexOf(String(d.stage)) >= i).length }))
  const open = deals.filter((d) => !["Won", "Lost"].includes(String(d.stage)))
  const top = [...cust].sort((a, b) => num(b.value) - num(a.value)).slice(0, 6)
  const days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i))
  const due = (d: string) => acts.filter((a) => a.due === d && a.status !== "Done").length + deals.filter((x) => x.close === d && !["Won", "Lost"].includes(String(x.stage))).length
  const wins = deals.filter((d) => d.stage === "Won").sort((a, b) => String(b.close).localeCompare(String(a.close)))
  const overdue = acts.filter((a) => a.status === "Overdue").length
  return (
    <Hub crumb="CRM">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Total {customers}")} value={cust.length} trend={trend(SERIES.customers.map((v) => v * 2), cust.length)} />
        <Stat explain="pipeline" label="Open pipeline" value={money(open.reduce((a, d) => a + num(d.value), 0), true)} hint={`${open.length} open ${t("{deals}")}`} trend={SERIES.pipeline} />
        <Stat explain="lifetime-value" label="Lifetime value" value={money(cust.reduce((a, c) => a + num(c.value), 0), true)} />
        <Stat explain="overdue-activities" label="Overdue activities" value={overdue} tone={overdue ? "danger" : "success"} hint="need a follow-up" />
      </div>
      <Grid>
        <Slab title={`${t("{Deal}")} funnel`} sub="Deals that reached each stage, and the conversion between stages">
          <Funnel label="Deal funnel by stage" steps={reach} />
        </Slab>
        <Slab title={`Top ${t("{customers}")} by lifetime value`}>
          <HBars label="Lifetime value by customer" items={top.map((c) => ({ name: String(c.name), sub: String(c.owner), v: num(c.value) }))} fmt={(n) => money(n, true)} />
        </Slab>
      </Grid>
      <Grid cols={3}>
        <Slab title={`${t("{Customer}")} mix`} sub="By relationship status">
          <Ring label={`${t("{Customers}")} by status`} sub={t("{customers}")} parts={group(cust, (c) => String(c.status)).map((p) => ({ ...p, color: TONE[p.name] ?? "var(--chart-6)" }))} />
        </Slab>
        <Slab title="Next 14 days" sub="Activities and expected closes due each day" className="lg:col-span-2">
          <HeatGrid label="Activities and deal closes per day, next 14 days" cols={days.map((d) => d.slice(8))} cells={[days.map((d) => ({ v: due(d), title: `${short(d)}: ${due(d)} due` }))]} max={3} cell="h-12" />
          <HeatLegend lo="Quiet" hi="Busy" />
          <p className="mt-2 text-xs text-muted-foreground">Day of month, starting {short(TODAY)}. {overdue} more already overdue.</p>
        </Slab>
      </Grid>
      <Slab title="Recent wins">
        <ul role="list" className="grid gap-x-8 divide-y lg:grid-cols-2 lg:divide-y-0">
          {wins.map((d) => <Item key={String(d.name)} lead={<Avatar name={String(d.owner)} />} a={String(d.name)} b={`${d.customer} · closed ${short(String(d.close))}`} c={money(num(d.value))} />)}
          {!wins.length && <li className="py-2 text-sm text-muted-foreground">No won {t("{deals}")} yet.</li>}
        </ul>
      </Slab>
    </Hub>
  )
}
