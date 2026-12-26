import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ArrowLeft, Copy, EnvelopeSimple, Trash } from "@phosphor-icons/react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { Stat, Status } from "@/components/kit"
import { nextId } from "@/components/create-dialog"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { persona } from "@/lib/activity"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { CURRENCIES } from "@/lib/format"
import { DEMO_TODAY, SAMPLE_MAILS, mailText, parseMail, type Field, type Kind, type Mail, type Parsed } from "@/lib/mailparse"
import type { Row } from "@/lib/seed"
import { cn } from "@/lib/utils"

const useBox = create<{ extra: Mail[]; done: Record<string, "created" | "discarded">; paste: (m: Mail) => void; mark: (id: string, s: "created" | "discarded") => void }>()(
  persist((set) => ({ extra: [], done: {}, paste: (m) => set((s) => ({ extra: [m, ...s.extra] })), mark: (id, v) => set((s) => ({ done: { ...s.done, [id]: v } })) }), { name: "accordion-mailbox" }),
)

const HUE: Record<Field, string> = { vendor: "bg-chart-1/25", amount: "bg-chart-3/30", due: "bg-chart-4/30", number: "bg-chart-2/30", category: "bg-chart-5/30", date: "bg-chart-6/30" }
const LABEL: Record<Field, string> = { vendor: "Vendor", amount: "Amount", due: "Due date", number: "Number", category: "Category", date: "Date" }
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workspace"
const band = (c: number) => (c >= 75 ? "High" : c >= 45 ? "Medium" : "Low")

function Highlighted({ mail, spans }: { mail: Mail; spans: Parsed["spans"] }) {
  const text = mailText(mail), parts: React.ReactNode[] = []
  let at = 0
  for (const s of spans) {
    if (s.start < at) continue
    parts.push(text.slice(at, s.start), <mark key={s.start} title={LABEL[s.field]} className={cn("rounded-sm px-0.5 text-foreground underline decoration-dotted underline-offset-2", HUE[s.field])}>{text.slice(s.start, s.end)}<sup className="ml-0.5 text-[0.625rem] font-medium">{LABEL[s.field]}</sup></mark>)
    at = s.end
  }
  parts.push(text.slice(at))
  return <pre className="max-h-72 overflow-auto rounded-[12px] bg-muted p-4 font-sans text-[0.8125rem] leading-6 whitespace-pre-wrap">{parts}</pre>
}

interface Draft { kind: Kind; vendor: string; amount: string; due: string; category: string }

function Review({ mail, p, locked }: { mail: Mail; p: Parsed; locked?: "created" | "discarded" }) {
  const [d, setD] = useState<Draft>({ kind: p.kind, vendor: p.vendor, amount: String(p.currency in CURRENCIES ? +(p.amount / CURRENCIES[p.currency as keyof typeof CURRENCIES]).toFixed(2) : p.amount), due: p.due, category: p.category })
  const mark = useBox((s) => s.mark)
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value })
  const live = d.kind === "Bill" || d.kind === "Expense" || d.kind === "Order"
  const create = () => {
    const st = useData.getState(), amount = Number(d.amount)
    if (!d.vendor.trim() || !(amount >= 0) || d.amount === "") return toast.error("Vendor and a valid amount are needed")
    const table = d.kind === "Bill" ? "bills" : d.kind === "Expense" ? "expenses" : "orders"
    const row: Row = d.kind === "Bill" ? { id: nextId(st.rows.bills.map((r) => String(r.id))), vendor: d.vendor.trim(), amount, due: d.due || p.date, category: d.category, status: "Draft" }
      : d.kind === "Expense" ? { date: p.date, who: persona(), category: d.category, note: mail.subject.slice(0, 60), amount, status: "Pending" }
      : { id: nextId(st.rows.orders.map((r) => String(r.id))), customer: d.vendor.trim(), total: amount, date: p.date, status: "Draft", owner: persona() }
    st.add(table, row); mark(mail.id, "created")
    toast.success(`${d.kind} draft created`, { action: { label: "Undo", onClick: () => { const i = useData.getState().rows[table].indexOf(row); if (i >= 0) useData.getState().remove(table, i); mark(mail.id, "discarded") } } })
  }
  const found = (Object.keys(LABEL) as Field[]).filter((f) => p.spans.some((s) => s.field === f))
  return (
    <div className="flex flex-col gap-4">
      <Highlighted mail={mail} spans={p.spans} />
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Found:{found.map((f) => <span key={f} className={cn("rounded-full px-2 py-0.5 text-foreground", HUE[f])}>{LABEL[f]}</span>)}{!found.length && " nothing recognisable"}</p>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[0.8125rem]"><span className="font-medium">Proposed: {p.kind === "Unclear" ? "not sure" : p.kind === "Ignore" ? "ignore" : p.kind}</span><span className="num text-muted-foreground">Confidence {p.confidence}% ({band(p.confidence)})</span></div>
        <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.confidence} aria-label="Parser confidence" className="h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full", p.confidence >= 75 ? "bg-success" : p.confidence >= 45 ? "bg-chart-3" : "bg-destructive")} style={{ width: `${p.confidence}%` }} /></div>
      </div>
      {locked ? <p role="status" className="text-[0.8125rem] font-medium">{locked === "created" ? "Draft created from this email." : "Discarded."}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); create() }} className="grid gap-3 sm:grid-cols-2" noValidate>
          <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Create as
            <Select value={d.kind} onValueChange={(k) => setD({ ...d, kind: k as Kind })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(["Bill", "Expense", "Order", "Ignore"] as Kind[]).map((k) => <SelectItem key={k} value={k}>{k === "Ignore" ? "Nothing (ignore)" : `${k} (draft)`}</SelectItem>)}{d.kind === "Unclear" && <SelectItem value="Unclear">Choose a type</SelectItem>}</SelectContent>
            </Select></label>
          {live && <>
            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">{d.kind === "Order" ? "Customer" : "Vendor"}<Input value={d.vendor} onChange={set("vendor")} /></label>
            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Amount (USD){p.currency !== "USD" && <span className="font-normal text-muted-foreground">from {p.amount} {p.currency} at the demo rate</span>}<Input type="number" min={0} step="0.01" value={d.amount} onChange={set("amount")} /></label>
            {d.kind === "Bill" && <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Due date<Input type="date" value={d.due} onChange={set("due")} /></label>}
            {d.kind !== "Order" && <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Category<Input value={d.category} onChange={set("category")} /></label>}
          </>}
          <div className="flex flex-wrap gap-2 sm:col-span-2 max-sm:[&>[data-slot=button]]:flex-1">
            <Button type="submit" disabled={!live}>Confirm and create draft</Button>
            <Button type="button" variant="ghost" onClick={() => { mark(mail.id, "discarded"); toast("Email discarded") }}><Trash />Discard</Button>
          </div>
        </form>)}
    </div>
  )
}

export function MailIn() {
  const company = useConfig((s) => s.company)
  const { extra, done, paste } = useBox()
  const mails = useMemo(() => [...extra, ...SAMPLE_MAILS], [extra])
  const parsed = useMemo(() => Object.fromEntries(mails.map((m) => [m.id, parseMail(m)])), [mails])
  const [sel, setSel] = useState(SAMPLE_MAILS[0].id)
  const [raw, setRaw] = useState("")
  const [detail, setDetail] = useState(false) // phones show the list or one email, not both
  const addr = `bills@${slug(company)}.in.accordion.app`
  const cur = mails.find((m) => m.id === sel) ?? mails[0]
  const open = mails.filter((m) => !done[m.id])
  const addPaste = () => {
    const from = /^from:\s*(.+)$/im.exec(raw)?.[1] ?? "Unknown sender <unknown@example.com>", subject = /^subject:\s*(.+)$/im.exec(raw)?.[1] ?? raw.trim().split("\n")[0].slice(0, 70)
    const body = raw.replace(/^(from|subject|to|date):.*$/gim, "").trim()
    const m: Mail = { id: `p${Date.now().toString(36)}`, from, subject, body, received: new Date().toISOString() }
    paste(m); setSel(m.id); setDetail(true); setRaw("")
  }
  return (
    <Page title="Forward bills" crumbs={[{ label: "Finance" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="In the mailbox" value={String(mails.length)} hint={`${open.length} waiting`} />
          <Stat label="Drafts created" value={String(Object.values(done).filter((v) => v === "created").length)} tone="success" />
          <Stat label="Discarded" value={String(Object.values(done).filter((v) => v === "discarded").length)} />
          <Stat label="Avg confidence" value={`${Math.round(mails.reduce((a, m) => a + parsed[m.id].confidence, 0) / mails.length)}%`} hint="Of the parser's guesses" />
        </div>
        <Slab title="Your forwarding address" sub="Forward supplier invoices, receipts and purchase orders here and Accordion drafts the record. Demo only: nothing is received, the mailbox below is simulated.">
          <div className="flex flex-wrap items-center gap-2">
            <EnvelopeSimple className="size-5 text-muted-foreground" aria-hidden />
            <code className="num min-w-0 max-w-full rounded-full bg-muted px-4 py-1.5 text-[0.8125rem] font-medium break-all">{addr}</code>
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(addr).then(() => toast.success("Address copied"), () => toast.error("Copy was blocked by the browser"))}><Copy />Copy</Button>
          </div>
        </Slab>
        <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr] lg:grid-cols-[22rem_1fr]">
          <Slab title="Mailbox" className={cn(detail && "max-md:hidden")}>
            <ul className="flex flex-col gap-1.5">
              {mails.map((m) => { const p = parsed[m.id]; return (
                <li key={m.id}><button type="button" aria-current={m.id === cur.id ? "true" : undefined} onClick={() => { setSel(m.id); setDetail(true) }}
                  className={cn("flex w-full flex-col gap-1 rounded-[14px] px-3 py-2.5 pointer-coarse:py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", m.id === cur.id ? "bg-muted" : "hover:bg-muted/60", done[m.id] && "opacity-60")}>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="min-w-0 flex-1 truncate">{m.from.replace(/<.*>/, "").trim()}</span><span className="num">{(m.received || DEMO_TODAY).slice(5, 10)}</span></span>
                  <span className="truncate text-[0.8125rem] font-medium">{m.subject}</span>
                  <span className="flex items-center gap-2"><Badge tone={p.kind === "Ignore" ? "grey" : p.kind === "Unclear" ? "amber" : "blue"}>{p.kind === "Unclear" ? "Not sure" : p.kind}</Badge><span className="num text-xs text-muted-foreground">{p.confidence}%</span>{done[m.id] && <Status v={done[m.id] === "created" ? "Created" : "Discarded"} />}</span>
                </button></li>) })}
            </ul>
          </Slab>
          <div className={cn("flex min-w-0 flex-col gap-4", !detail && "max-md:hidden")}>
            <Button variant="outline" className="self-start md:hidden" onClick={() => setDetail(false)}><ArrowLeft />Mailbox</Button>
            <Slab title={cur.subject} sub={`From ${cur.from}`}><Review key={cur.id} mail={cur} p={parsed[cur.id]} locked={done[cur.id]} /></Slab>
          </div>
        </div>
        <div className={cn(detail && "max-md:hidden")}>
            <Slab title="Paste an email" sub="Paste any email text, with optional From: and Subject: lines, and see what the parser makes of it.">
              <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">Email text
                <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={5} spellCheck={false} placeholder={"From: Acme Supplies <billing@acme.example>\nSubject: Invoice 5521\nAmount due: $320.00. Due date: 2027-01-15"} className="rounded-[12px] bg-muted p-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
              <div className="mt-3"><Button className="max-sm:w-full" disabled={!raw.trim()} onClick={addPaste}>Parse email</Button></div>
            </Slab>
        </div>
      </div>
    </Page>
  )
}
