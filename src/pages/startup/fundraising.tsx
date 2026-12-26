import { useEffect } from "react"
import { Link } from "react-router"
import { Page, Slab } from "@/components/page"
import { ListScreen, Stat, S, type ListSpec } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Funnel, num, useRows } from "@/components/viz"
import { useViews } from "@/lib/views"
import { ROUND_TARGET } from "@/lib/seed"
import { money } from "@/lib/format"
import { m0 } from "./shared"

export const STAGES = ["Researching", "Intro", "Meeting", "Diligence", "Term sheet", "Closed"]
/** Modelling assumption, not data: how likely a cheque at each stage is to land. */
const ODDS: Record<string, number> = { Researching: 0.05, Intro: 0.1, Meeting: 0.25, Diligence: 0.5, "Term sheet": 0.8, Closed: 1 }

export const PIPELINE: ListSpec = {
  data: "investors", filter: "stage", cta: "New investor",
  cols: [{ k: "firm", h: "Firm", kind: "strong" }, { k: "partner", h: "Partner" }, { k: "cheque", h: "Cheque size", kind: "money" }, { k: "stage", h: "Stage", kind: "status" }, { k: "notes", h: "Notes" }],
  kpis: (r) => [{ label: "Investors", value: String(r.length) }, { label: "Pipeline value", value: S.money(S.sum(r, "cheque")) }, { label: "In diligence or later", value: String(r.filter((x) => ["Diligence", "Term sheet", "Closed"].includes(String(x.stage))).length) }, { label: "Closed", value: S.money(S.sum(r.filter((x) => x.stage === "Closed"), "cheque")), tone: "success" }],
}

/** The investor list opens as a kanban board the first time. */
export function Pipeline() {
  const { modes, setMode } = useViews()
  useEffect(() => { if (!modes.investors) setMode("investors", "board") }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <ListScreen title="Investor pipeline" crumb="Startup" spec={PIPELINE} />
}

export function Fundraising() {
  const inv = useRows("investors")
  const sum = (stage: string) => inv.filter((x) => x.stage === stage).reduce((a, x) => a + num(x.cheque), 0)
  const closed = sum("Closed"), term = sum("Term sheet")
  const weighted = inv.reduce((a, x) => a + num(x.cheque) * (ODDS[String(x.stage)] ?? 0), 0)
  const w = (v: number) => `${Math.min(100, (v / ROUND_TARGET) * 100)}%`
  return (
    <Page title="Fundraising" crumbs={[{ label: "Startup" }]} actions={<Button asChild><Link to="/startup/pipeline">Open pipeline board</Link></Button>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Target" value={m0(ROUND_TARGET)} hint="this round" />
          <Stat label="Committed" value={m0(closed)} tone="success" hint={`${Math.round((closed / ROUND_TARGET) * 100)}% of target, closed`} />
          <Stat label="At term sheet" value={m0(term)} hint="not yet signed" />
          <Stat label="Expected" value={m0(weighted)} hint="cheques weighted by stage odds" />
        </div>
        <Slab title="Round progress" sub={`${money(closed + term)} committed or at term sheet of ${money(ROUND_TARGET)}; ${money(Math.max(0, ROUND_TARGET - closed - term))} still open`}>
          <div role="img" aria-label={`Closed ${money(closed)}, term sheet ${money(term)}, target ${money(ROUND_TARGET)}`} className="flex h-4 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-chart-5" style={{ width: w(closed) }} /><div className="h-full bg-chart-4" style={{ width: w(term) }} />
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem] text-muted-foreground">
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-chart-5" />Closed {money(closed)}</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-chart-4" />Term sheet {money(term)}</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-muted" />Open {money(Math.max(0, ROUND_TARGET - closed - term))}</li>
          </ul>
        </Slab>
        <Slab title="Pipeline by stage" sub="Investors that reached each stage or went further"><Funnel label="Investors that reached each stage" steps={STAGES.map((s, i) => ({ name: s, v: inv.filter((x) => STAGES.indexOf(String(x.stage)) >= i).length }))} /></Slab>
      </div>
    </Page>
  )
}
