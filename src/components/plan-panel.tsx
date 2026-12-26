import { Slab } from "@/components/page"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { money } from "@/lib/format"
import { priceOf, totalOf } from "@/lib/pricing"
import { useModules } from "@/modules/registry"

/** Seats are the people in the directory. */
export const useSeats = () => useData((s) => s.rows.employees?.length ?? 0)

export function PlanPanel() {
  const ids = useConfig((s) => s.modules)
  const seats = useSeats()
  const on = useModules().filter((m) => ids.includes(m.id))
  const total = totalOf(on, seats)
  return (
    <Slab title="Plan & cost" sub="Demo prices, invented for this prototype. Nothing is billed. Core and optional blocks cost per seat, industry packs a flat monthly fee.">
      <ul className="flex flex-col divide-y divide-foreground/6 sm:hidden">
        {on.map((m) => { const p = priceOf(m, seats); return (
          <li key={m.id} className="flex items-start justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="block font-medium">{m.name}</span><span className="block text-xs text-muted-foreground">{money(p.amount)} per {p.per === "seat" ? `seat, ${seats} seats` : "month, flat"}</span></span><span className="num shrink-0 font-medium">{money(p.monthly)}</span></li>) })}
        <li className="flex items-start justify-between gap-3 py-3 text-sm font-medium"><span>Total, {on.length} modules and {seats} seats</span><span className="num shrink-0">{money(total)} / month</span></li>
        <li className="flex justify-between gap-3 py-3 text-sm text-muted-foreground"><span>Per year</span><span className="num">{money(total * 12)}</span></li>
      </ul>
      <Table className="max-sm:hidden">
        <TableHeader><TableRow><TableHead>Module</TableHead><TableHead>Price</TableHead><TableHead className="text-right">Quantity</TableHead><TableHead className="text-right">Per month</TableHead></TableRow></TableHeader>
        <TableBody>{on.map((m) => {
          const p = priceOf(m, seats)
          return <TableRow key={m.id}><TableCell className="font-medium">{m.name}</TableCell><TableCell className="text-muted-foreground">{money(p.amount)} per {p.per === "seat" ? "seat" : "month"}</TableCell><TableCell className="num text-right">{p.per === "seat" ? `${seats} seats` : "flat"}</TableCell><TableCell className="num text-right">{money(p.monthly)}</TableCell></TableRow>
        })}</TableBody>
        <TableFooter><TableRow><TableCell colSpan={3} className="font-medium">Total, {on.length} modules and {seats} seats</TableCell><TableCell className="num text-right font-medium">{money(total)} / month</TableCell></TableRow>
          <TableRow><TableCell colSpan={3} className="text-muted-foreground">Per year</TableCell><TableCell className="num text-right text-muted-foreground">{money(total * 12)}</TableCell></TableRow></TableFooter>
      </Table>
      <p className="mt-3 text-[0.8125rem] text-muted-foreground">Seats follow the People directory ({seats} today). Turning a module off lowers the total straight away; there is no minimum term.</p>
    </Slab>
  )
}
