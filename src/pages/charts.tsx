import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useEffect, useState } from "react"
import { money } from "@/lib/format"

const axis = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const
export const tip = { contentStyle: { background: "var(--popover)", border: "none", borderRadius: 12, boxShadow: "var(--float-shadow)", fontSize: 12, color: "var(--foreground)" }, cursor: { fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" } }

/** True below the sm breakpoint: charts get shorter, sparser axes. */
export function usePhone() {
  const q = "(max-width: 639px)"
  const [m, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const l = matchMedia(q), f = () => set(l.matches); l.addEventListener("change", f); return () => l.removeEventListener("change", f) }, [])
  return m
}
export function Bars({ data, keys, h = 220, fmt = (v: number) => money(v, true) }: { data: Record<string, number | string>[]; keys: { k: string; color: string; name: string }[]; h?: number; fmt?: (v: number) => string }) {
  const phone = usePhone()
  return (
    <div style={{ height: phone ? Math.min(h, 170) : h }} role="img" aria-label={keys.map((k) => k.name).join(" and ") + " by month"}>
      <ResponsiveContainer>
        <BarChart data={data} barGap={2}>
          <CartesianGrid vertical={false} stroke="color-mix(in srgb, var(--foreground) 8%, transparent)" />
          <XAxis dataKey="x" {...axis} interval={phone ? 1 : "preserveEnd"} minTickGap={phone ? 4 : 8} /><YAxis {...axis} tickFormatter={fmt} width={phone ? 40 : 48} tickCount={phone ? 4 : 5} />
          <Tooltip {...tip} wrapperStyle={{ zIndex: 30, maxWidth: "70vw" }} formatter={(v) => fmt(Number(v))} />
          {keys.map((k) => <Bar key={k.k} dataKey={k.k} name={k.name} fill={k.color} radius={[4, 4, 0, 0]} maxBarSize={18} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Lines({ data, k, name, color = "var(--chart-1)", h = 220, fmt = (v: number) => money(v, true) }: { data: Record<string, number | string>[]; k: string; name: string; color?: string; h?: number; fmt?: (v: number) => string }) {
  const phone = usePhone()
  return (
    <div style={{ height: phone ? Math.min(h, 170) : h }} role="img" aria-label={`${name} by month`}>
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid vertical={false} stroke="color-mix(in srgb, var(--foreground) 8%, transparent)" />
          <XAxis dataKey="x" {...axis} interval={phone ? 1 : "preserveEnd"} minTickGap={phone ? 4 : 8} /><YAxis {...axis} tickFormatter={fmt} width={phone ? 40 : 48} tickCount={phone ? 4 : 5} />
          <Tooltip {...tip} wrapperStyle={{ zIndex: 30, maxWidth: "70vw" }} formatter={(v) => fmt(Number(v))} />
          <Line type="monotone" dataKey={k} name={name} stroke={color} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
