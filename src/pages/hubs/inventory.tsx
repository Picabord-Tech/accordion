import type { Row } from "@/lib/seed"
import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Legend } from "@/components/charts-mini"
import { money } from "@/lib/format"
import { useT } from "@/lib/use-t"
import { Grid, HBars, Hub, Ring, Timeline, addDays, group, num, short, useRows } from "@/components/viz"

const FILL = { out: "var(--destructive)", low: "var(--chart-4)", ok: "var(--chart-5)" }
/** Same thresholds as StockBar: out at 0, low under the reorder point. */
const health = (p: Row) => (num(p.stock) <= 0 ? "out" : num(p.stock) < num(p.reorder) ? "low" : "ok")

export default function InventoryHub() {
  const t = useT()
  const prod = useRows("products"), po = useRows("purchase")
  const val = (p: Row) => num(p.stock) * num(p.price)
  const cnt = (h: string) => prod.filter((p) => health(p) === h).length
  const bins = prod.map((p) => { const [a, r, l] = String(p.bin).split("-"); return { p, a, r: Number(r), l: Number(l) } })
  const aisles = [...new Set(bins.map((b) => b.a))].sort()
  const racks = Math.max(4, ...bins.map((b) => b.r)), levels = Math.max(5, ...bins.map((b) => b.l))
  const open = po.filter((x) => x.status !== "Received")
  return (
    <Hub crumb="Inventory">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`${t("{Products}")}`} value={prod.length} hint="active SKUs" />
        <Stat label="Units on hand" value={prod.reduce((a, p) => a + num(p.stock), 0).toLocaleString()} />
        <Stat explain="stock-value" label="Stock value" value={money(prod.reduce((a, p) => a + val(p), 0), true)} />
        <Stat explain="below-reorder" label="Below reorder" value={cnt("low") + cnt("out")} tone={cnt("low") + cnt("out") ? "danger" : "success"} hint={`${open.length} purchase orders open`} />
      </div>
      <Grid>
        <Slab title="Stock health" sub="Each SKU against its reorder point">
          <Ring label="Stock health" sub="SKUs" parts={[{ name: "Healthy", v: cnt("ok"), color: FILL.ok }, { name: "Low", v: cnt("low"), color: FILL.low }, { name: "Out", v: cnt("out"), color: FILL.out }]} />
        </Slab>
        <Slab title="Value by category"><HBars label="Inventory value by category" items={group(prod, (p) => String(p.category), val).sort((a, b) => b.v - a.v)} fmt={(v) => money(v, true)} /></Slab>
      </Grid>
      <Slab title="Bin map" sub="Aisle rows, racks across, five levels each; a filled level shows how full the bin is against twice its reorder point">
        <Legend items={[{ name: "Healthy", color: FILL.ok }, { name: "Low", color: FILL.low }, { name: "Out", color: FILL.out }, { name: "Empty slot", color: "var(--muted)" }]} />
        <div role="group" aria-label="Bin map by aisle, rack and level" className="flex flex-col gap-2 overflow-x-auto">
          {aisles.map((a) => (
            <div key={a} className="flex items-center gap-3"><span className="w-14 shrink-0 text-sm font-medium">Aisle {a}</span>
              {Array.from({ length: racks }, (_, r) => (
                <div key={r} className="flex min-w-24 flex-1 flex-col-reverse gap-0.5 rounded-lg bg-muted/40 p-1">
                  {Array.from({ length: levels }, (_, l) => {
                    const b = bins.find((x) => x.a === a && x.r === r + 1 && x.l === l + 1)
                    const h = b && health(b.p), pct = b ? Math.min(100, (num(b.p.stock) / Math.max(1, num(b.p.reorder) * 2)) * 100) : 0
                    return <span key={l} title={b ? `${b.p.bin} ${b.p.name}: ${b.p.stock} on hand, reorder at ${b.p.reorder} (${h})` : `${a}-0${r + 1}-${l + 1}: empty`} className="relative flex h-3.5 items-center overflow-hidden rounded-sm bg-muted">
                      {b && <><span className="absolute inset-y-0 left-0" style={{ width: h === "out" ? "4px" : `${pct}%`, background: FILL[h!] }} /><span className="relative truncate px-1 text-[0.5625rem] leading-none">{String(b.p.bin)}</span></>}</span>
                  })}
                </div>))}
            </div>))}
        </div>
      </Slab>
      <Slab title="Purchase orders arriving" sub="Order placed to expected arrival; lead time grows with the number of lines">
        <Timeline label="Purchase order timeline" rows={po.map((x) => ({ name: `${x.id} ${x.supplier}`, sub: `${x.status} · ${money(num(x.total), true)} · ETA ${short(String(x.eta))}`, start: addDays(String(x.eta), -(4 + 2 * num(x.items))), end: String(x.eta), color: x.status === "Received" ? "var(--chart-5)" : x.status === "Draft" ? "var(--chart-6)" : "var(--chart-1)", pct: x.status === "Received" ? 100 : 60 }))} />
        <Legend items={[{ name: "Received", color: "var(--chart-5)" }, { name: "Ordered or in transit", color: "var(--chart-1)" }, { name: "Draft", color: "var(--chart-6)" }]} />
      </Slab>
    </Hub>
  )
}
