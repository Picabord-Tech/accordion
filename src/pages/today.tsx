import { Link } from "react-router"
import { CheckCircle, Robot } from "@phosphor-icons/react"
import { Page, Slab, washPill } from "@/components/page"
import { Stat } from "@/components/kit"
import { HONEST, ProposalCard, ReviewAll, SEV } from "@/components/proposal-card"
import { useAgentLog, useHidden, useProposals } from "@/lib/agent-log"
import { KINDS, type Severity } from "@/lib/exceptions"
import { cn } from "@/lib/utils"

const BAR: Record<Severity, string> = { critical: "bg-destructive", warning: "bg-chart-3", info: "bg-chart-1" }

export function TodayPage() {
  const { open, deferred } = useProposals()
  const handled = useAgentLog((s) => s.entries.filter((e) => !e.reverted).length)
  const clear = useHidden((s) => s.clear)
  const by = (s: Severity) => open.filter((p) => p.severity === s)
  const kinds = [...new Set(open.map((p) => p.kind))]
  return (
    <Page title="Today" crumbs={[{ label: "Workspace" }]} actions={<ReviewAll ids={open.map((p) => p.id)} />}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Need a decision" value={open.length} hint={open.length ? `${kinds.length} kinds of exception` : "nothing needs you"} tone={open.length ? undefined : "success"} />
          <Stat label="Critical" value={by("critical").length} hint="act first" tone={by("critical").length ? "danger" : "success"} />
          <Stat label="Handled so far" value={handled} hint={<Link to="/agent-log" className="underline">Open the agent log</Link>} />
          <Stat label="Snoozed or dismissed" value={deferred} hint={deferred ? <button className="underline" onClick={clear}>Bring them back</button> : "none"} />
        </div>
        {open.length > 0 && (
          <Slab title="Where it comes from" sub={HONEST}>
            <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={(["critical", "warning", "info"] as Severity[]).map((s) => `${by(s).length} ${SEV[s].word}`).join(", ")}>
              {(["critical", "warning", "info"] as Severity[]).map((s) => <div key={s} className={cn(BAR[s], "h-full")} style={{ width: `${(by(s).length / open.length) * 100}%` }} />)}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted-foreground">
              {kinds.map((k) => <li key={k}>{KINDS[k]} <span className="num font-medium text-foreground">{open.filter((p) => p.kind === k).length}</span></li>)}
            </ul>
          </Slab>)}
        {open.length === 0 && (
          <Slab className="items-center gap-2 py-16 text-center">
            <CheckCircle weight="fill" className="size-14 text-success" aria-hidden />
            <h2 className="text-xl font-medium">Nothing needs you today</h2>
            <p className="text-sm text-muted-foreground">Every exception is handled or snoozed.</p>
            <Link to="/agent-log" className={washPill}><Robot />See what was done</Link>
          </Slab>)}
        {(["critical", "warning", "info"] as Severity[]).filter((s) => by(s).length).map((s) => {
          const { Icon, word } = SEV[s]
          return (
            <Slab key={s} title={<span className="flex items-center gap-2"><Icon weight="fill" className={s === "critical" ? "text-destructive" : s === "warning" ? "text-chart-3" : "text-chart-1"} aria-hidden />{word} ({by(s).length})</span>}>
              <ul className="grid gap-3 xl:grid-cols-2">{by(s).map((p) => <li key={p.id}><ProposalCard p={p} className="h-full" /></li>)}</ul>
            </Slab>)
        })}
      </div>
    </Page>
  )
}
