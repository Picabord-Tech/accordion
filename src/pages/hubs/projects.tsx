import type { Row } from "@/lib/seed"
import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Legend } from "@/components/charts-mini"
import { money } from "@/lib/format"
import { useT } from "@/lib/use-t"
import { Grid, Hub, Ring, Timeline, addDays, group, num, useRows } from "@/components/viz"
import { SERIES } from "@/lib/seed"

const TONE: Record<string, string> = { "In progress": "var(--chart-1)", "At risk": "var(--chart-3)", Done: "var(--chart-5)", Planned: "var(--chart-6)" }
const HEALTH: Record<string, string> = { "In progress": "On track", "At risk": "At risk", Done: "Done", Planned: "Planned" }

export default function ProjectsHub() {
  const t = useT()
  const pr = useRows("projects")
  const budget = pr.reduce((a, p) => a + num(p.budget), 0), spent = pr.reduce((a, p) => a + num(p.spent), 0)
  const start = (p: Row) => addDays(String(p.due), -Math.round(num(p.budget) / SERIES.projectRate))
  return (
    <Hub crumb={t("{Projects}")}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`Active ${t("{projects}")}`} value={pr.filter((p) => p.status !== "Done").length} hint={`${pr.length} in portfolio`} />
        <Stat label="Budget" value={money(budget, true)} />
        <Stat explain="project-spend" label="Spent" value={money(spent, true)} hint={`${budget ? Math.round((spent / budget) * 100) : 0}% of budget`} />
        <Stat explain="at-risk-projects" label="At risk" value={pr.filter((p) => p.status === "At risk").length} tone="danger" />
      </div>
      <Slab title="Portfolio timeline" sub="Start is the due date minus the budgeted effort; the solid part is progress">
        <Timeline label={`${t("{Projects}")} timeline`} rows={pr.map((p) => ({ name: String(p.name), sub: `${p.client} · ${p.progress}% done`, start: start(p), end: String(p.due), pct: num(p.progress), color: TONE[String(p.status)] ?? "var(--chart-6)", tag: String(p.status) }))} />
        <div className="mt-3"><Legend items={Object.entries(HEALTH).map(([k, name]) => ({ name, color: TONE[k] }))} /></div>
      </Slab>
      <Grid>
        <Slab title="Budget burn against progress" sub="Where money is spent faster than work is done, the burn bar turns red">
          <ul role="list" aria-label="Budget burn and progress by project" className="flex flex-col gap-4">
            {pr.map((p) => { const burn = num(p.budget) ? (num(p.spent) / num(p.budget)) * 100 : 0, prog = num(p.progress), hot = burn > prog + 5
              return (
                <li key={String(p.name)} className="text-sm">
                  <p className="flex justify-between"><span className="truncate">{String(p.name)}</span><span className="num text-xs text-muted-foreground">{money(num(p.spent), true)} of {money(num(p.budget), true)}</span></p>
                  {[["Burn", burn, hot ? "var(--destructive)" : "var(--chart-4)"], ["Progress", prog, "var(--chart-1)"]].map(([n, v, c]) => (
                    <p key={String(n)} className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><span className="w-14">{n}</span>
                      <span className="h-1.5 flex-1 rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, Number(v))}%`, background: String(c) }} /></span>
                      <span className={`num w-12 text-right ${n === "Burn" && hot ? "text-destructive" : ""}`}>{Math.round(Number(v))}%{n === "Burn" && burn > 100 ? " over" : ""}</span></p>))}
                </li>)
            })}
          </ul>
        </Slab>
        <Slab title="Health" sub="Portfolio by status">
          <Ring label={`${t("{Projects}")} by health`} sub={t("{projects}")} parts={group(pr, (p) => HEALTH[String(p.status)] ?? String(p.status)).map((p) => ({ ...p, color: TONE[Object.keys(HEALTH).find((k) => HEALTH[k] === p.name) ?? ""] ?? "var(--chart-6)" }))} />
        </Slab>
      </Grid>
    </Hub>
  )
}
