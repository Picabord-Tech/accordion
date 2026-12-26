import { useState } from "react"
import { toast } from "sonner"
import { Copy, DownloadSimple, ArrowCounterClockwise } from "@phosphor-icons/react"
import { Page, Slab } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { num, useRows, daysBetween, TODAY } from "@/components/viz"
import { useConfig } from "@/lib/config"
import { pctChange, ROUND_TARGET, SERIES } from "@/lib/seed"
import { money } from "@/lib/format"
import { saveFile } from "@/lib/save-file"
import { useT } from "@/lib/use-t"
import { monthLabel, runwayText, useBase } from "./shared"

const sgn = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`

/** Compose each section from live rows. Edits are kept per section until "Reset" is pressed. */
function useSections() {
  const t = useT()
  const { cash, rev, exp } = useBase()
  const r = { customers: useRows("customers"), deals: useRows("deals"), invoices: useRows("invoices"), subs: useRows("subscriptions"), projects: useRows("projects"), tickets: useRows("tickets"), acts: useRows("activities"), hires: useRows("hires"), investors: useRows("investors") }
  const mrr = SERIES.mrr.at(-1)!, net = exp - rev
  const active = r.customers.filter((c) => c.status === "Active").length
  const wins = r.deals.filter((d) => d.stage === "Won")
  const late = r.invoices.filter((i) => i.status === "Overdue")
  const risks = [
    late.length && `${late.length} overdue invoice${late.length > 1 ? "s" : ""}, ${money(late.reduce((a, i) => a + num(i.amount), 0))} outstanding`,
    r.customers.filter((c) => c.status === "At risk").length && `${r.customers.filter((c) => c.status === "At risk").map((c) => c.name).join(", ")} flagged at risk`,
    r.subs.filter((s) => s.status === "Past due").length && `${r.subs.filter((s) => s.status === "Past due").length} subscription past due`,
    r.projects.filter((p) => p.status === "At risk").length && `${r.projects.filter((p) => p.status === "At risk").map((p) => p.name).join(", ")} at risk of slipping`,
    r.acts.filter((a) => a.status === "Overdue").length && `${r.acts.filter((a) => a.status === "Overdue").length} overdue ${t("{customer}")} follow-ups`,
    r.tickets.filter((x) => x.priority === "Urgent" && x.status !== "Resolved").length && `${r.tickets.filter((x) => x.priority === "Urgent" && x.status !== "Resolved").length} urgent support tickets open`,
  ].filter(Boolean) as string[]
  const closed = r.investors.filter((x) => x.stage === "Closed").reduce((a, x) => a + num(x.cheque), 0)
  const soon = r.hires.filter((h) => daysBetween(TODAY, String(h.start)) <= 90)
  const list = (a: string[]) => a.map((x) => `- ${x}`).join("\n")
  return [
    { id: "headline", title: "Headline", text: `${monthLabel(TODAY, true)} was a ${net <= 0 ? "profitable" : "cash-burning"} month: revenue ${money(rev)} against spend of ${money(exp)}, and MRR now stands at ${money(mrr)} (${sgn(pctChange(SERIES.mrr))} on last month).` },
    { id: "metrics", title: "Key numbers", text: list([
      `MRR: ${money(mrr)} (${sgn(pctChange(SERIES.mrr))} month on month), ARR ${money(mrr * 12, true)}`,
      `Cash: ${money(cash)}`,
      net <= 0 ? `Burn: none, the business generated ${money(-net)} net cash a month` : `Net burn: ${money(net)} a month (gross ${money(exp)})`,
      `Runway: ${runwayText(cash, net).toLowerCase()}`,
      `Active ${t("{customers}")}: ${active}`]) },
    { id: "wins", title: "Wins", text: wins.length ? list(wins.map((d) => `${d.name} with ${d.customer}, ${money(num(d.value))}`)) : "- No closed deals this month." },
    { id: "hiring", title: "Hiring", text: `${r.hires.length} open roles in the plan.` + (soon.length ? `\n${list(soon.map((h) => `${h.role} (${h.team}), ${h.status.toString().toLowerCase()}, starting ${h.start}`))}` : "") },
    { id: "risks", title: "Risks", text: risks.length ? list(risks) : "- Nothing flagged this month." },
    { id: "asks", title: "Asks", text: list([
      `Introductions to investors for our ${money(ROUND_TARGET)} round (${money(closed)} closed so far)`,
      ...(soon.length ? [`Referrals for ${[...new Set(soon.map((h) => String(h.role).toLowerCase()))].join(", ")}`] : []),
      `Introductions to ${t("{customers}")} similar to ${wins[0]?.customer ?? "our best accounts"}`]) },
  ]
}

const plain = (md: string) => md.replace(/^#+ /gm, "").replace(/^- /gm, "• ").replace(/\*\*/g, "")

export function InvestorUpdate() {
  const sections = useSections()
  const company = useConfig((s) => s.company)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const body = sections.map((s) => ({ ...s, text: edits[s.id] ?? s.text }))
  const subject = `${company}: ${monthLabel(TODAY, true)} investor update`
  const md = `# ${subject}\n\n` + body.map((s) => `## ${s.title}\n\n${s.text}`).join("\n\n") + "\n"
  const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast.success(`Copied as ${what}`), () => toast.error("Copy was blocked by the browser"))
  return (
    <Page title="Investor update" crumbs={[{ label: "Startup" }]} actions={<>
      <Button variant="outline" onClick={() => copy(plain(md), "text")}><Copy />Copy as text</Button>
      <Button variant="outline" onClick={() => copy(md, "Markdown")}><Copy />Copy Markdown</Button>
      <Button onClick={() => saveFile(`investor-update-${TODAY.slice(0, 7)}.md`, md, "text/markdown")}><DownloadSimple />Download .md</Button></>}>
      <div className="grid gap-4 xl:grid-cols-2">
        <Slab title="Write" sub="Drafted from live numbers. Edit any section; the preview follows."
          aside={Object.keys(edits).length > 0 && <Button size="sm" variant="ghost" onClick={() => setEdits({})}><ArrowCounterClockwise />Reset to live numbers</Button>}>
          <div className="flex flex-col gap-4">
            {body.map((s) => (
              <label key={s.id} className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">{s.title}
                <Textarea value={s.text} onChange={(e) => setEdits({ ...edits, [s.id]: e.target.value })} className="min-h-20 font-normal" /></label>))}
          </div>
        </Slab>
        <Slab title="Preview">
          <article aria-label="Email preview" className="overflow-hidden rounded-[14px] bg-background text-sm">
            <header className="grid grid-cols-[3.5rem_1fr] gap-x-3 gap-y-1 bg-muted/60 px-5 py-3 text-[0.8125rem]">
              <span className="text-muted-foreground">From</span><span>{company}</span>
              <span className="text-muted-foreground">To</span><span>Investors and advisors</span>
              <span className="text-muted-foreground">Subject</span><span className="font-medium">{subject}</span>
            </header>
            <div className="flex flex-col gap-4 px-5 py-5">
              <p>Hi all,</p>
              {body.map((s) => (
                <section key={s.id}>
                  <h3 className="mb-1 text-[0.9375rem] font-semibold">{s.title}</h3>
                  {s.text.split("\n").filter(Boolean).map((line, i) => line.startsWith("- ")
                    ? <p key={i} className="flex gap-2"><span aria-hidden>•</span><span>{line.slice(2)}</span></p>
                    : <p key={i}>{line}</p>)}
                </section>))}
              <p>Thanks for the support,<br />{company}</p>
            </div>
          </article>
        </Slab>
      </div>
    </Page>
  )
}
