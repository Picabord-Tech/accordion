import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Status } from "@/components/kit"
import { Legend } from "@/components/charts-mini"
import { Lines } from "@/pages/charts"
import { money } from "@/lib/format"
import { Gauge, Grid, HBars, Hub, Timeline, num, short, useRows } from "@/components/viz"
import { SERIES, trend } from "@/lib/seed"

const TONE: Record<string, string> = { "In progress": "var(--chart-1)", Scheduled: "var(--chart-6)", Delayed: "var(--destructive)", Done: "var(--chart-5)" }
const RANK = ["Delayed", "In progress", "Scheduled", "Done"]

export default function MfgHub() {
  const wo = useRows("workorders"), qc = useRows("quality"), bom = useRows("boms")
  const lines = [...new Set(["Line 1", "Line 2", "Line 3", ...wo.map((w) => String(w.line))])].sort()
  const cur = (l: string) => wo.filter((w) => w.line === l).sort((a, b) => RANK.indexOf(String(a.status)) - RANK.indexOf(String(b.status)))[0]
  const sample = qc.reduce((a, q) => a + num(q.sample), 0), bad = qc.reduce((a, q) => a + num(q.defects), 0)
  const rate = sample ? Math.round((bad / sample) * 1000) / 10 : 0
  const defects = trend(SERIES.defects, rate)
  return (
    <Hub crumb="Manufacturing">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="In progress" value={wo.filter((w) => w.status === "In progress").length} hint={`${wo.filter((w) => w.status === "Scheduled").length} scheduled`} />
        <Stat explain="delayed-orders" label="Delayed" value={wo.filter((w) => w.status === "Delayed").length} tone="danger" />
        <Stat label="Defect rate" value={`${rate}%`} trend={defects} invert hint={`${bad} in ${sample} sampled`} />
        <Stat label="Units planned" value={wo.reduce((a, w) => a + num(w.qty), 0).toLocaleString()} />
      </div>
      <Slab title="Line board" sub="What each line is making right now">
        <ul role="list" className="grid gap-3 md:grid-cols-3">
          {lines.map((l) => { const w = cur(l); return (
            <li key={l} className="flex items-center gap-4 rounded-[16px] bg-muted/50 p-4">
              <Gauge pct={w ? num(w.progress) : 0} size={64} color={w ? TONE[String(w.status)] : undefined} label={`${l} progress`} />
              <div className="min-w-0 flex-1"><p className="text-sm font-medium">{l}</p>
                {w ? <><p className="truncate text-sm">{String(w.id)} · {String(w.product)}</p><p className="mb-1.5 text-xs text-muted-foreground">{String(w.qty)} units, due {short(String(w.due))}</p><Status v={String(w.status)} /></> : <p className="text-sm text-muted-foreground">Idle, nothing scheduled</p>}</div>
            </li>) })}
        </ul>
      </Slab>
      <Slab title="Work order schedule" sub="Start to due date, solid part is progress">
        <Timeline label="Work order schedule" rows={[...wo].sort((a, b) => String(a.start).localeCompare(String(b.start))).map((w) => ({ name: `${w.id} ${w.product}`, sub: `${w.line} · ${w.status} · ${short(String(w.start))} to ${short(String(w.due))}`, start: String(w.start), end: String(w.due), pct: num(w.progress), color: TONE[String(w.status)] ?? "var(--chart-6)" }))} />
        <div className="mt-3"><Legend items={Object.entries(TONE).map(([name, color]) => ({ name, color }))} /></div>
      </Slab>
      <Grid>
        <Slab title="Defect rate" sub="Defects per sampled unit, last 12 months; the latest month is live from quality checks"><Lines data={SERIES.months.map((x, i) => ({ x, d: defects[i] }))} k="d" name="Defect rate" fmt={(v) => `${v}%`} color="var(--chart-3)" /></Slab>
        <Slab title="Unit cost by BOM" sub="Rolled-up cost per unit, with the average cost per component">
          <HBars label="Unit cost by bill of materials" fmt={(n) => money(n)} items={[...bom].sort((a, b) => num(b.cost) - num(a.cost)).map((b) => ({ name: String(b.product), sub: `${b.components} components · ${money(num(b.cost) / Math.max(1, num(b.components)))} each`, v: num(b.cost) }))} />
        </Slab>
      </Grid>
    </Hub>
  )
}
