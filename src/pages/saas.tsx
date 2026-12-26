import { Page, Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Lines } from "@/pages/charts"
import { COHORTS, SERIES } from "@/lib/seed"
import { HeatGrid, HeatLegend, Ring, PAL } from "@/components/viz"
import { money } from "@/lib/format"
import { useData } from "@/lib/data"
import { useT } from "@/lib/use-t"

export const mrrData = SERIES.months.map((x, i) => ({ x, mrr: SERIES.mrr[i], churn: SERIES.churn[i] }))

export function SaasMetrics() {
  const t = useT()
  const mrr = SERIES.mrr.at(-1)!
  const plans = useData((u) => u.rows.plans), subs = useData((u) => u.rows.subscriptions)
  const paying = plans.reduce((a, p) => a + Number(p.subscribers), 0), trials = subs.filter((x) => x.status === "Trial").length
  return (
    <Page title="MRR & churn" crumbs={[{ label: "SaaS" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat explain="mrr" label="MRR" value={money(mrr)} trend={SERIES.mrr} hint="vs last month" />
          <Stat explain="arr" label="ARR" value={money(mrr * 12, true)} trend={SERIES.mrr.map((v) => v * 12)} />
          <Stat explain="churn" label="Monthly churn" value={`${SERIES.churn.at(-1)}%`} trend={SERIES.churn} invert hint={`was ${SERIES.churn[0]}% in Jan`} />
          <Stat explain="paying" label={t("Paying {customers}")} value={String(paying)} hint={`${trials} on trial`} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Slab title="Monthly recurring revenue"><Lines data={mrrData} k="mrr" name="MRR" /></Slab>
          <Slab title="Churn rate"><Lines data={mrrData} k="churn" name="Churn" color="var(--chart-3)" fmt={(v) => `${v}%`} /></Slab>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Slab title="Cohort retention" sub="Share of each signup month still subscribed, by months since signup">
            <HeatGrid label="Cohort retention by signup month" rows={COHORTS.labels.map((l) => `${l} signups`)} cols={COHORTS.labels.map((_, i) => `M${i}`)} max={100} fmtLabel="%"
              cells={COHORTS.rows.map((r) => COHORTS.labels.map((_, m) => (m < r.length ? { v: r[m], t: `${r[m]}%` } : { v: 0, t: "", c: "transparent", title: "Not reached yet" })))} />
            <HeatLegend lo="Lower retention" hi="Higher" />
          </Slab>
          <Slab title="Revenue by plan" sub="Monthly recurring revenue, share per plan">
            <Ring label="MRR by plan" sub="MRR" center={money(plans.reduce((a, p) => a + Number(p.mrr), 0), true)} money={(v) => money(v, true)} parts={plans.filter((p) => Number(p.mrr) > 0).map((p, i) => ({ name: String(p.plan), v: Number(p.mrr), color: PAL[i % 6] }))} />
          </Slab>
        </div>
      </div>
    </Page>
  )
}
