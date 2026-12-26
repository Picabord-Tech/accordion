import { ArrowCounterClockwise, Robot } from "@phosphor-icons/react"
import { Page, Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DiffView, HONEST } from "@/components/proposal-card"
import { ago } from "@/lib/activity"
import { revert, useAgentLog } from "@/lib/agent-log"

export function AgentLogPage() {
  const entries = useAgentLog((s) => s.entries)
  const ok = entries.filter((e) => e.decision === "approved")
  return (
    <Page title="Agent log" crumbs={[{ label: "Workspace" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Approved" value={ok.length} tone="success" />
          <Stat label="Rejected" value={entries.length - ok.length} />
          <Stat label="Edited before approval" value={ok.filter((e) => e.edited).length} />
          <Stat label="Reverted" value={ok.filter((e) => e.reverted).length} />
        </div>
        <p className="flex items-start gap-2 text-sm text-muted-foreground"><Robot aria-hidden className="mt-0.5 size-4 shrink-0" />{HONEST} Every decision below was made by a person.</p>
        {!entries.length && <Slab className="py-12 text-center text-sm text-muted-foreground">No decisions yet. Review proposals on the Today screen and they will be recorded here.</Slab>}
        {entries.map((e) => (
          <Slab key={e.id} title={e.title} sub={`Why: ${e.why}`} aside={
            <>
              <Badge tone={e.decision === "approved" ? "green" : "grey"}>{e.decision === "approved" ? "Approved" : "Rejected"}</Badge>
              {e.edited && <Badge tone="violet">Edited</Badge>}
              {e.reverted && <Badge tone="amber">Reverted</Badge>}
              {e.decision === "approved" && !e.reverted && <Button size="sm" variant="outline" onClick={() => revert(e.id)}><ArrowCounterClockwise />Revert</Button>}
            </>}>
            <p className="mb-3 text-[0.8125rem] text-muted-foreground">{e.decision === "approved" ? "Approved" : "Rejected"} by {e.actor}, {ago(e.at)} ({new Date(e.at).toLocaleString()}). Assisted by Accordion.{e.reason && ` Reason: ${e.reason}`}</p>
            {e.decision === "approved" ? <DiffView changes={e.applied} draft={e.draft} /> : e.draft && <DiffView changes={[]} draft={e.draft} />}
          </Slab>))}
      </div>
    </Page>
  )
}
