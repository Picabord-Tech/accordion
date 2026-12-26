import { Slab } from "@/components/page"
import { Stat, S } from "@/components/kit"
import { Mix } from "@/components/charts-mini"
import { Lines } from "@/pages/charts"
import { money } from "@/lib/format"
import { useT } from "@/lib/use-t"
import { Funnel, Grid, HBars, Hub, group, num, useRows } from "@/components/viz"
import { SERIES } from "@/lib/seed"

const COLOR: Record<string, string> = { Pending: "var(--chart-4)", Confirmed: "var(--chart-1)", Fulfilled: "var(--chart-5)" }

export default function SalesHub() {
  const t = useT()
  const quotes = useRows("quotes"), orders = useRows("orders")
  const accepted = quotes.filter((q) => q.status === "Accepted")
  const converted = accepted.filter((q) => orders.some((o) => o.customer === q.customer))
  const steps = [{ name: "Quotes made", v: quotes.length }, { name: "Sent", v: quotes.filter((q) => q.status !== "Draft").length }, { name: "Accepted", v: accepted.length }, { name: `Became ${t("{orders}")}`, v: converted.length }]
  const live = (i: number) => { const r = orders.filter((o) => Number(String(o.date).slice(5, 7)) === i + 1 && String(o.date).startsWith("2026")); return r.length ? S.sum(r, "total") : undefined }
  const monthly = SERIES.months.map((x, i) => ({ x, orders: live(i) ?? SERIES.orders[i] }))
  const owners = group(orders, (o) => String(o.owner), (o) => num(o.total)).sort((a, b) => b.v - a.v)
  const n = (o: string) => orders.filter((x) => x.owner === o).length
  return (
    <Hub crumb="Sales">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat explain="orders-booked" label={`${t("{Orders}")} booked`} value={money(S.sum(orders, "total"), true)} hint={`${orders.length} ${t("{orders}")}`} trend={monthly.map((m) => m.orders)} />
        <Stat explain="quote-conversion" label="Quote conversion" value={`${quotes.length ? Math.round((accepted.length / quotes.length) * 100) : 0}%`} hint="accepted of all quotes" />
        <Stat label="Awaiting reply" value={money(S.sum(quotes.filter((q) => q.status === "Sent"), "total"), true)} hint={`${S.count(quotes, "status", "Sent")} sent quotes`} />
        <Stat label="Average order" value={money(orders.length ? S.sum(orders, "total") / orders.length : 0, true)} />
      </div>
      <Grid>
        <Slab title="Quote to order" sub="How quotes become orders"><Funnel label="Quote to order conversion funnel" steps={steps} /></Slab>
        <Slab title={`${t("{Orders}")} by status`} sub="Order value, split by where it stands">
          <Mix label={`${t("{Orders}")} value by status`} money={(v) => money(v, true)} parts={group(orders, (o) => String(o.status), (o) => num(o.total)).map((p) => ({ ...p, color: COLOR[p.name] ?? "var(--chart-6)" }))} />
        </Slab>
      </Grid>
      <Grid>
        <Slab title={`${t("{Orders}")} over 12 months`} sub="Earlier months are history; recent ones come from live orders"><Lines data={monthly} k="orders" name={t("{Orders}")} /></Slab>
        <Slab title="Top owners" sub={`By ${t("{order}")} value`}>
          <HBars label="Order value by owner" items={owners.map((o) => ({ name: o.name, sub: `${n(o.name)} ${t("{orders}")}`, v: o.v }))} fmt={(v) => money(v, true)} />
        </Slab>
      </Grid>
    </Hub>
  )
}
