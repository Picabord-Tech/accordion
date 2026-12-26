import { useState } from "react"
import { Page, Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Ring, PAL, useRows, num } from "@/components/viz"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ROUND_TARGET } from "@/lib/seed"
import { money } from "@/lib/format"
import { Ctl, m0 } from "./shared"

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const nf = (n: number) => Math.round(n).toLocaleString("en-US")

/** Before and after share as two thin bars. */
function Pair({ a, b }: { a: number; b: number }) {
  return (
    <div className="flex w-36 flex-col sm:w-44 gap-1" role="img" aria-label={`Before ${pct(a)}, after ${pct(b)}`}>
      {[[a, "bg-muted-foreground/40"], [b, "bg-chart-1"]].map(([v, c], i) => (
        <div key={i} className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${c}`} style={{ width: `${Math.min(100, Number(v) * 100)}%` }} /></div><span className="num w-11 text-right text-xs text-muted-foreground">{pct(Number(v))}</span></div>))}
    </div>
  )
}

export function CapTable() {
  const holders = useRows("holders")
  const total = holders.reduce((a, h) => a + num(h.shares), 0)
  const last = holders.find((h) => num(h.invested) > 0)!
  const price = num(last.invested) / num(last.shares)
  const post = total * price
  const [raise, setRaise] = useState(ROUND_TARGET), [pre, setPre] = useState(Math.round((post * 1.6) / 5e5) * 5e5), [pool, setPool] = useState(3)

  // option pool shuffle: the pool top-up is part of the pre-money, so existing holders carry it
  const newPost = pre + raise, invPct = raise / newPost, poolPct = pool / 100
  const afterShares = total / (1 - invPct - poolPct)
  const invShares = afterShares * invPct, topUp = afterShares * poolPct
  const newPrice = raise / invShares
  const rows = [
    ...holders.map((h) => { const s = num(h.shares) + (h.kind === "Pool" ? topUp : 0); return { name: String(h.holder), kind: String(h.kind), before: num(h.shares), after: s } }),
    { name: "New investors", kind: "Investor", before: 0, after: invShares },
  ]
  const founders = holders.filter((h) => h.kind === "Founder").reduce((a, h) => a + num(h.shares), 0)
  const foundersAfter = founders / afterShares
  return (
    <Page title="Cap table" crumbs={[{ label: "Startup" }]}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Fully diluted shares" value={nf(total)} hint={`${holders.length} holders`} />
          <Stat label="Last round price" value={money(price)} hint="per share, seed round" />
          <Stat label="Implied valuation" value={m0(post)} hint="shares times last price" />
          <Stat label="Founders own" value={pct(founders / total)} hint="fully diluted" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[26rem_1fr]">
          <Slab title="Ownership"><Ring label="Ownership by holder" money={(v) => `${(v / 1e6).toFixed(1)}M`} center={pct(founders / total)} sub="founders" parts={holders.map((h, i) => ({ name: String(h.holder), v: num(h.shares), color: PAL[i % PAL.length] }))} /></Slab>
          <Slab title="Holders">
            <Table>
              <TableHeader><TableRow><TableHead>Holder</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Shares</TableHead><TableHead className="text-right">Ownership</TableHead><TableHead className="text-right">Invested</TableHead></TableRow></TableHeader>
              <TableBody>{holders.map((h) => (
                <TableRow key={String(h.holder)}><TableCell className="font-medium">{h.holder}</TableCell><TableCell className="text-muted-foreground">{h.kind}</TableCell>
                  <TableCell className="num text-right">{nf(num(h.shares))}</TableCell><TableCell className="num text-right">{pct(num(h.shares) / total)}</TableCell>
                  <TableCell className="num text-right">{num(h.invested) ? money(num(h.invested)) : "n/a"}</TableCell></TableRow>))}</TableBody>
            </Table>
          </Slab>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <Slab title="Round simulator" sub="Who owns what after a new round">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Post-money" value={m0(newPost)} />
              <Stat label="New price" value={money(newPrice)} hint={`${(newPrice / price).toFixed(2)}x the last round`} tone={newPrice >= price ? "success" : "danger"} />
              <Stat label="New shares issued" value={nf(invShares + topUp)} hint={`${nf(topUp)} to the pool`} />
              <Stat label="Founders after" value={pct(foundersAfter)} hint={`${((foundersAfter - founders / total) * 100).toFixed(1)} points`} />
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Holder</TableHead><TableHead className="text-right">Shares after</TableHead><TableHead>Before / after</TableHead><TableHead className="text-right">Dilution</TableHead></TableRow></TableHeader>
              <TableBody>{rows.map((r) => {
                const a = r.before / total, b = r.after / afterShares
                return (
                  <TableRow key={r.name}><TableCell className="font-medium">{r.name}</TableCell><TableCell className="num text-right">{nf(r.after)}</TableCell>
                    <TableCell><Pair a={a} b={b} /></TableCell>
                    <TableCell className="num text-right">{r.before ? `${((b - a) * 100).toFixed(1)} pts (${(((b - a) / a) * 100).toFixed(0)}%)` : `new, ${pct(b)}`}</TableCell></TableRow>)
              })}</TableBody>
            </Table>
          </Slab>
          <Slab title="New round" sub="Change an input, the table recomputes">
            <div className="flex flex-col gap-5">
              <Ctl label="Raise" value={raise} text={m0(raise)} min={250000} max={10000000} step={250000} onChange={setRaise} hint={`The open round targets ${m0(ROUND_TARGET)}.`} />
              <Ctl label="Pre-money valuation" value={pre} text={m0(pre)} min={2000000} max={100000000} step={500000} onChange={setPre} hint={`Seed post-money was ${m0(post)}.`} />
              <Ctl label="Option pool top-up" value={pool} text={`${pool}% of post-money`} min={0} max={15} step={0.5} onChange={setPool} hint="New options created before the round, so existing holders absorb them." />
            </div>
          </Slab>
        </div>
      </div>
    </Page>
  )
}
