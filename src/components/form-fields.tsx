import { useEffect, useRef } from "react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Col } from "@/components/kit"
import type { Row } from "@/lib/seed"

export const NUM = ["money", "num", "bar", "level"]

/** A dropdown when a text column only ever holds a few values (owners, statuses, categories); otherwise null. */
export function optionsFor(c: Col, cols: Col[], rows: Row[]) {
  if (NUM.includes(c.kind ?? "") || c.kind === "date" || c.kind === "mono" || c === cols[0] && (c.kind === "strong" || c.kind === "customer")) return null
  const vals = [...new Set(rows.map((r) => String(r[c.k])))]
  return c.kind === "status" || (vals.length <= 8 && rows.length >= 4) ? vals : null
}

export const toValues = (cols: Col[], r: Row) => Object.fromEntries(cols.map((c) => [c.k, String(r[c.k] ?? "")]))

/** Form values -> a typed row, or the first validation error. The first column is required. */
export function parseValues(cols: Col[], v: Record<string, string>, t: (s: string) => string): { row: Row } | { err: string } {
  if (!v[cols[0].k].trim()) return { err: `${t(cols[0].h)} is required.` }
  const row: Row = {}
  for (const c of cols) {
    if (NUM.includes(c.kind ?? "")) {
      const n = Number(v[c.k] || 0)
      if (!Number.isFinite(n) || n < 0 || (c.kind === "bar" && n > 100)) return { err: `${t(c.h)} must be ${c.kind === "bar" ? "between 0 and 100" : "a positive number"}.` }
      row[c.k] = n
    } else row[c.k] = v[c.k].trim()
  }
  return { row }
}

/** Validation message: announced, and scrolled into view (the form may be taller than a phone screen). */
export function FormError({ err }: { err: string | null }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (err) ref.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) }, [err])
  return err ? <p ref={ref} role="alert" className="scroll-mb-4 text-[0.8125rem] text-destructive">{err}</p> : null
}

/** The inputs for a list's columns, shared by the create dialog and the row detail panel. */
export function FormFields({ cols, rows, v, setV, err, t, cls = "grid gap-4 sm:grid-cols-2" }: {
  cols: Col[]; rows: Row[]; v: Record<string, string>; setV: (v: Record<string, string>) => void; err: string | null; t: (s: string) => string; cls?: string
}) {
  return (
    <div className={cls}>
      {cols.map((c, i) => {
        const opts = optionsFor(c, cols, rows), id = `f-${c.k}`
        return (
          <label key={c.k} htmlFor={id} className={`flex flex-col gap-1.5 text-[0.8125rem] font-medium pointer-coarse:text-sm ${i === 0 ? "sm:col-span-2" : ""}`}>
            {t(c.h)}{i === 0 && <span className="sr-only"> (required)</span>}
            {opts ? (
              <Select value={v[c.k]} onValueChange={(x) => setV({ ...v, [c.k]: x })}>
                <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{[...new Set([...opts, v[c.k]])].map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            ) : (
              <Input id={id} name={c.k} autoComplete="off" autoFocus={i === 0 && !matchMedia("(pointer: coarse)").matches} // no auto keyboard on touch
                inputMode={c.kind === "money" || c.kind === "bar" ? "decimal" : NUM.includes(c.kind ?? "") ? "numeric" : undefined} enterKeyHint={i === cols.length - 1 ? "done" : "next"} value={v[c.k]} aria-invalid={i === 0 && !!err && !v[c.k].trim()}
                type={c.kind === "date" ? "date" : NUM.includes(c.kind ?? "") ? "number" : "text"} step={c.kind === "money" ? "0.01" : undefined} min={NUM.includes(c.kind ?? "") ? 0 : undefined}
                onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
            )}
          </label>
        )
      })}
    </div>
  )
}
