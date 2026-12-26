import type { Row } from "@/lib/seed"
import { Page, Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Bars } from "@/pages/charts"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BASE_CASH, useLedger } from "@/lib/ledger"
import { money } from "@/lib/format"
import { Legend } from "@/components/charts-mini"
import { Columns, HBars, TODAY, daysBetween, group, num, useRows } from "@/components/viz"
import { SERIES, trend } from "@/lib/seed"

const KEYS = [{ name: "Revenue", color: "var(--chart-1)" }, { name: "Expenses", color: "var(--chart-2)" }]
export const monthly = SERIES.months.map((x, i) => ({ x, revenue: SERIES.revenue[i], expenses: SERIES.expenses[i], profit: SERIES.revenue[i] - SERIES.expenses[i] }))

export function FinanceOverview() {
  const paidExtra = useLedger((s) => s.paidExtra)
  const inv = useRows("invoices").filter((x) => x.status === "Open" || x.status === "Overdue")
  const late = (x: Row) => daysBetween(String(x.due), TODAY)
  const ageing = [["Not yet due", -999, 0, "var(--chart-5)"], ["1-30 days late", 1, 30, "var(--chart-4)"], ["31-60 days late", 31, 60, "var(--chart-3)"], ["60+ days late", 61, 9999, "var(--destructive)"]] as const
  const rev = SERIES.revenue.reduce((a, b) => a + b, 0), exp = SERIES.expenses.reduce((a, b) => a + b, 0)
  return (
    <Page title="Overview" crumbs={[{ label: "Finance" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat explain="revenue-ytd" label="Revenue, year to date" value={money(rev, true)} trend={SERIES.revenue} hint="monthly, vs last month" />
          <Stat explain="expenses-ytd" label="Expenses, year to date" value={money(exp, true)} trend={SERIES.expenses} invert hint="monthly, vs last month" />
          <Stat explain="net-profit" label="Net profit" value={money(rev - exp, true)} tone={rev >= exp ? "success" : "danger"} trend={monthly.map((m) => m.profit)} hint={`${Math.round(((rev - exp) / rev) * 100)}% margin`} />
          <Stat explain="cash" label="Cash on hand" value={money(BASE_CASH + paidExtra, true)} trend={trend(SERIES.cash, BASE_CASH + paidExtra)} hint="month-end balance" />
        </div>
        <Slab title="Revenue vs expenses" sub="Last 12 months"><Legend items={KEYS} /><Bars data={monthly} keys={[{ k: "revenue", ...KEYS[0] }, { k: "expenses", ...KEYS[1] }]} /></Slab>
        <div className="grid gap-4 lg:grid-cols-2">
          <Slab title="Receivables ageing" sub="Open invoices by how late they are"><Columns label="Receivables by ageing bucket" fmt={(v) => money(v, true)} items={ageing.map(([name, lo, hi, color]) => ({ name, color, v: inv.filter((x) => late(x) >= lo && late(x) <= hi).reduce((a, x) => a + num(x.amount), 0) }))} /></Slab>
          <Slab title="Top debtors" sub="Outstanding balance by customer"><HBars label="Outstanding receivables by customer" fmt={(v) => money(v, true)} items={group(inv, (x) => String(x.customer), (x) => num(x.amount)).sort((a, b) => b.v - a.v).slice(0, 6)} /></Slab>
        </div>
        <Slab title="Profit and loss by month">
          <Table>
            <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Revenue</TableHead><TableHead className="text-right">Expenses</TableHead><TableHead className="text-right">Profit</TableHead></TableRow></TableHeader>
            <TableBody>{monthly.slice(-6).reverse().map((m) => (
              <TableRow key={m.x}><TableCell className="font-medium">{m.x}</TableCell><TableCell className="num text-right">{money(m.revenue)}</TableCell><TableCell className="num text-right">{money(m.expenses)}</TableCell><TableCell className="num text-right">{money(m.profit)}</TableCell></TableRow>
            ))}</TableBody>
          </Table>
        </Slab>
      </div>
    </Page>
  )
}
