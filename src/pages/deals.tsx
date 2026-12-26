import { useState } from "react"
import { toast } from "sonner"
import { Page } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Plus } from "@/components/icons"
import { money } from "@/lib/format"
import { CreateDialog } from "@/components/create-dialog"
import { useCreateRequest } from "@/lib/ui-bus"
import type { Col } from "@/components/kit"
import type { Row } from "@/lib/seed"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { createQuote, offerQuote } from "@/lib/workflows"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { useT } from "@/lib/use-t"
import { cn } from "@/lib/utils"
import { useFade } from "@/components/ui/table"

const COLS: Col[] = [{ k: "name", h: "{Deal}", kind: "strong" }, { k: "customer", h: "{Customer}" }, { k: "stage", h: "Stage", kind: "status" }, { k: "value", h: "Value", kind: "money" }, { k: "owner", h: "Owner" }, { k: "close", h: "Expected close", kind: "date" }]
export const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
const DOT: Record<string, string> = { New: "bg-chart-6", Qualified: "bg-chart-2", Proposal: "bg-chart-4", Negotiation: "bg-chart-3", Won: "bg-chart-5", Lost: "bg-destructive" }

export function Deals() {
  const t = useT()
  const rows = useData((u) => u.rows.deals), update = useData((u) => u.update)
  const deals: Row[] = rows.map((d, i) => ({ ...d, i }))
  const [creating, setCreating] = useState(false)
  useCreateRequest("deals", () => setCreating(true))
  const fade = useFade()
  const [over, setOver] = useState<string | null>(null)
  const moveTo = (stage: string, i: number) => {
    update("deals", i, { stage }); setOver(null)
    if (stage === "Won" && rows[i].stage !== "Won") offerQuote(rows[i]); else toast(`Moved to ${stage}`)
  }
  const drop = moveTo
  return (
    <Page title={t("{Deals}")} crumbs={[{ label: "CRM" }]} actions={<Button onClick={() => setCreating(true)}><Plus />{t("New {deal}")}</Button>}>
      <div {...fade} className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-1 pb-2 sm:snap-none">
        {STAGES.map((s) => {
          const col = deals.filter((d) => d.stage === s)
          return (
            <section key={s} aria-label={s} onDragOver={(e) => { e.preventDefault(); setOver(s) }} onDragLeave={() => setOver(null)}
              onDrop={(e) => drop(s, Number(e.dataTransfer.getData("text")))}
              className={cn("flex w-[85%] shrink-0 snap-start flex-col sm:w-72 gap-2 rounded-[20px] bg-muted/60 p-3 transition-colors", over === s && "bg-muted")}>
              <header className="flex items-center gap-2 px-1 text-[0.8125rem] font-medium">
                <span className={cn("size-2 rounded-full", DOT[s])} />{s}
                <span className="num text-muted-foreground">{col.length}</span>
                <span className="num ml-auto text-muted-foreground">{money(col.reduce((a, d) => a + Number(d.value), 0), true)}</span>
              </header>
              {col.map((d) => (
                <article key={d.i} draggable onDragStart={(e) => e.dataTransfer.setData("text", String(d.i))}
                  className="cursor-grab rounded-[14px] bg-card p-3 active:cursor-grabbing active:bg-accent/60">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-[0.8125rem] text-muted-foreground">{d.customer}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="num text-sm font-medium text-foreground">{money(Number(d.value))}</span>
                    <span>{String(d.owner).split(" ")[0]}</span>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="mt-2 -mb-1 -ml-2 h-7 px-2 text-xs text-muted-foreground max-sm:h-11 max-sm:w-[calc(100%+0.5rem)] max-sm:justify-start max-sm:bg-accent max-sm:px-4 max-sm:text-sm max-sm:text-foreground pointer-coarse:h-11 pointer-coarse:text-sm">Move to…</Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {STAGES.filter((x) => x !== s).map((x) => <DropdownMenuItem key={x} onSelect={() => moveTo(x, d.i as number)}>{x}</DropdownMenuItem>)}
                      {s === "Won" && useConfig.getState().modules.includes("sales") && <DropdownMenuItem onSelect={() => createQuote(d)}>Create quote</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </article>
              ))}
            </section>
          )
        })}
      </div>
      <CreateDialog open={creating} onOpenChange={setCreating} title="New {deal}" dataKey="deals" cols={COLS} />
    </Page>
  )
}
