import { useId } from "react"
import { cn } from "@/lib/utils"

/** After wareMan's Sparkline: a line with a soft fill fading to the card, latest point ringed. Colour it with text-*. */
export function Sparkline({ data, label, className }: { data: number[]; label: string; className?: string }) {
  const id = useId()
  if (data.length < 2) return null
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * 100, max === min ? 16 : 28 - ((v - min) / span) * 24] as const)
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ")
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" role="img" aria-label={label} className={cn("h-9 w-full overflow-visible text-muted-foreground", className)}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity={0.22} /><stop offset="1" stopColor="currentColor" stopOpacity={0} /></linearGradient></defs>
      <polygon points={`0,32 ${line} 100,32`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <line x1={lx} y1={ly} x2={lx} y2={ly} stroke="currentColor" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <line x1={lx} y1={ly} x2={lx} y2={ly} stroke="var(--card)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** After wareMan's StockBar: full width is twice the reorder point, the tick marks the reorder point; amber when low, red when out. */
export function StockBar({ onHand, reorder, className }: { onHand: number; reorder: number; className?: string }) {
  const out = onHand <= 0, low = !out && onHand < reorder
  const pct = Math.min(100, (onHand / Math.max(1, reorder * 2)) * 100)
  return (
    <span role="img" aria-label={`${onHand} on hand, reorder point ${reorder}${out ? ", out of stock" : low ? ", low" : ""}`} className={cn("relative inline-block h-1.5 w-16 shrink-0 rounded-full bg-muted", className)}>
      <span className={cn("absolute inset-y-0 left-0 rounded-full", out ? "bg-destructive" : low ? "bg-chart-4" : "bg-chart-5")} style={{ width: out ? "4px" : `${pct}%` }} />
      <span className="absolute -inset-y-0.5 left-1/2 w-px bg-foreground/60" />
    </span>
  )
}

/** One stacked bar split by status, with a legend carrying the colour, the word and the count (colour is never the only signal). */
export function Mix({ parts, label, money }: { parts: { name: string; v: number; color: string }[]; label: string; money?: (n: number) => string }) {
  const total = parts.reduce((a, p) => a + p.v, 0) || 1
  return (
    <div>
      <div role="img" aria-label={label} className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.filter((p) => p.v > 0).map((p) => <span key={p.name} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.v / total) * 100}%`, background: p.color }} />)}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="truncate">{p.name}</span><span className="num ml-auto text-muted-foreground">{money ? money(p.v) : p.v}</span></li>))}
      </ul>
    </div>
  )
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{items.map((i) => <li key={i.name} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: i.color }} />{i.name}</li>)}</ul>
}
