import { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router"
import { Button } from "@/components/ui/button"
import { useData } from "@/lib/data"
import { useConfig } from "@/lib/config"
import { date, fmt, scale, taxSplit } from "@/lib/format"
import type { Row } from "@/lib/seed"

const KINDS = {
  invoice: { table: "invoices", title: "Invoice", total: "amount", issued: (r: Row) => String(r.issued), due: (r: Row) => String(r.due), dueLabel: "Due date" },
  quote: { table: "quotes", title: "Quote", total: "total", issued: (r: Row) => shift(String(r.valid), -30), due: (r: Row) => String(r.valid), dueLabel: "Valid until" },
  order: { table: "orders", title: "Order", total: "total", issued: (r: Row) => String(r.date), due: (r: Row) => shift(String(r.date), 30), dueLabel: "Payment due" },
} as const
const shift = (d: string, n: number) => new Date(new Date(d + "T00:00:00").getTime() + n * 864e5).toISOString().slice(0, 10)
const LINES = ["Platform licence", "Implementation & onboarding", "Priority support plan", "Training workshop", "Data migration", "Custom integration"]

/** Deterministic PRNG seeded by the document number. */
function rng(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296 }
}

/** 3-4 lines that sum exactly to `sub` (minor units): random weights, the last line takes the remainder. */
export function splitLines(id: string, sub: number) {
  const r = rng(id), n = 3 + Math.floor(r() * 2)
  const w = Array.from({ length: n }, () => 0.5 + r()), tw = w.reduce((a, b) => a + b, 0)
  const names = [...LINES].sort(() => r() - 0.5).slice(0, n)
  let left = sub
  return names.map((name, i) => { const amt = i === n - 1 ? left : Math.round((sub * w[i]) / tw); left -= amt; return { name, amt } })
}

/** Screen-only: shrink the A4 sheet to the viewport width on phones (print output is untouched). */
function useFit() {
  const [s, set] = useState(1)
  useEffect(() => { const f = () => set(Math.min(1, (innerWidth - 16) / 794)); f(); addEventListener("resize", f); return () => removeEventListener("resize", f) }, [])
  return s
}

export function PrintDoc() {
  const fit = useFit()
  const { kind = "", id = "" } = useParams()
  const nav = useNavigate()
  const k = KINDS[kind as keyof typeof KINDS]
  const rows = useData((s) => s.rows)
  const { company, taxName, taxRate, taxInclusive } = useConfig()
  const row = k && rows[k.table].find((r) => r.id === id)
  const back = () => (window.history.length > 1 ? nav(-1) : window.close())
  if (!k || !row) return <div className="p-10 text-center">Document not found. <button className="underline" onClick={() => nav("/")}>Home</button></div>
  const cust = rows.customers.find((c) => c.name === row.customer)
  const x = taxSplit(Number(row[k.total])), f = (n: number) => fmt(n / scale())
  const lines = splitLines(String(row.id), x.sub)
  const initials = company.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
  const hue = [...company].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  return (
    <div className="min-h-dvh bg-neutral-200 pb-6 text-neutral-900 print:bg-white print:py-0" style={{ "--ps": fit } as React.CSSProperties}>
      <style>{"@media screen{.print-sheet{zoom:var(--ps)}}"}</style>
      <div className="no-print sticky top-0 z-10 mx-auto mb-4 flex max-w-[210mm] items-center gap-2 bg-neutral-200/90 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md">
        <Button variant="ghost" onClick={back} className="bg-white text-neutral-900 hover:bg-neutral-100 max-sm:h-11">Back</Button>
        <span className="flex-1" />
        <Button variant="outline" onClick={() => window.print()} className="bg-white text-neutral-900 max-sm:h-11">Download as PDF</Button>
        <Button className="max-sm:h-11" onClick={() => window.print()}>Print</Button>
      </div>
      <article aria-label={`${k.title} ${row.id}`} className="print-sheet mx-auto flex min-h-[297mm] max-w-[210mm] flex-col bg-white p-[16mm] shadow-lg">
        <header className="flex items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 40 40" className="size-11" role="img" aria-label={`${company} logo`}>
              <rect width="40" height="40" rx="11" fill={`hsl(${hue} 55% 32%)`} />
              <path d="M0 28 Q20 14 40 30 V40 H0Z" fill={`hsl(${hue} 70% 55%)`} opacity=".55" />
              <text x="20" y="25" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" fontFamily="sans-serif">{initials}</text>
            </svg>
            <div><p className="text-lg font-semibold leading-tight">{company}</p><p className="text-xs text-neutral-500">hello@{company.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example</p></div>
          </div>
          <div className="text-right"><h1 className="text-3xl font-semibold tracking-tight uppercase">{k.title}</h1><p className="num mt-1 text-sm text-neutral-500">{String(row.id)}</p></div>
        </header>
        <section className="mt-10 grid grid-cols-2 gap-6 text-sm">
          <div><p className="mb-1 text-xs tracking-wide text-neutral-500 uppercase">Bill to</p><p className="font-medium">{String(row.customer)}</p>
            {cust && <><p>{String(cust.contact)}</p><p className="text-neutral-500">{String(cust.email)}</p></>}</div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 justify-self-end text-right">
            <dt className="text-neutral-500">Issued</dt><dd>{date(k.issued(row))}</dd>
            <dt className="text-neutral-500">{k.dueLabel}</dt><dd>{date(k.due(row))}</dd>
            {row.owner && <><dt className="text-neutral-500">Contact</dt><dd>{String(row.owner)}</dd></>}
          </dl>
        </section>
        <table className="mt-10 w-full text-sm">
          <thead><tr className="border-b-2 border-neutral-900 text-left text-xs tracking-wide uppercase"><th className="py-2 font-medium">Description</th><th className="py-2 text-right font-medium">Amount</th></tr></thead>
          <tbody>{lines.map((l) => <tr key={l.name} className="border-b border-neutral-200"><td className="py-2.5">{l.name}</td><td className="num py-2.5 text-right">{f(l.amt)}</td></tr>)}</tbody>
        </table>
        <dl className="mt-4 ml-auto grid w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-neutral-500">Subtotal</dt><dd className="num text-right">{f(x.sub)}</dd>
          <dt className="text-neutral-500">{taxName ?? "Tax"} ({taxRate}%{taxInclusive ? ", included" : ""})</dt><dd className="num text-right">{f(x.tax)}</dd>
          <dt className="border-t-2 border-neutral-900 pt-2 font-semibold">Total</dt><dd className="num border-t-2 border-neutral-900 pt-2 text-right text-lg font-semibold">{f(x.total)}</dd>
        </dl>
        <section className="mt-10 grid grid-cols-2 gap-6 text-xs text-neutral-600">
          <div><p className="mb-1 font-medium text-neutral-900">Terms</p><p>{kind === "quote" ? "This quote is valid until the date above. Acceptance confirms the scope and pricing." : "Payment due by the date above, net 30. Late balances may incur interest."}</p></div>
          <div><p className="mb-1 font-medium text-neutral-900">Bank details</p><p>Bank: [bank name]</p><p>Account: [account number]</p><p>Reference: {String(row.id)}</p></div>
        </section>
        <footer className="mt-auto border-t border-neutral-200 pt-4 text-center text-xs text-neutral-500">Thank you for your business. {company}</footer>
      </article>
    </div>
  )
}
