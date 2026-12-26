import { create } from "zustand"
import { persist } from "zustand/middleware"
import { NUM } from "@/components/form-fields"
import type { Col } from "@/components/kit"
import { useData } from "@/lib/data"
import type { Row } from "@/lib/seed"

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")
const today = () => new Date().toISOString().slice(0, 10)

/** For each of our columns, the index of the incoming field that matches by key, label or alias; -1 when none. */
export const autoMap = (cols: Col[], head: string[], t: (s: string) => string, alias: Record<string, string> = {}) =>
  Object.fromEntries(cols.map((c) => [c.k, head.findIndex((h) => [norm(c.k), norm(t(c.h)), norm(c.h), ...Object.entries(alias).filter(([, v]) => v === c.k).map(([k]) => norm(k))].includes(norm(h)))])) as Record<string, number>

/** Convert one incoming record to a typed row, collecting every problem found. */
export function convert(cols: Col[], map: Record<string, number>, rec: string[], t: (s: string) => string) {
  const row: Row = {}, errs: string[] = []
  cols.forEach((c, n) => {
    const raw = (map[c.k] >= 0 ? rec[map[c.k]] ?? "" : "").trim()
    if (n === 0 && !raw) errs.push(`${t(c.h)} is missing`)
    if (NUM.includes(c.kind ?? "")) {
      const x = raw === "" ? 0 : Number(raw.replace(/[$,]/g, ""))
      if (!Number.isFinite(x) || x < 0 || (c.kind === "bar" && x > 100)) errs.push(`${t(c.h)} "${raw}" is not a valid number`)
      row[c.k] = x
    } else if (c.kind === "date") {
      const d = raw === "" ? today() : /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : isNaN(Date.parse(raw)) ? "" : new Date(Date.parse(raw) - new Date(raw).getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
      if (!d || isNaN(Date.parse(d))) errs.push(`${t(c.h)} "${raw}" is not a date`)
      row[c.k] = d
    } else row[c.k] = raw
  })
  return { row, errs }
}

/** Validate and de-duplicate a batch against the rows already stored (first column is the identity). */
export function check(cols: Col[], map: Record<string, number>, body: string[][], existing: Row[], t: (s: string) => string) {
  const seen = new Set(existing.map((r) => norm(String(r[cols[0].k]))))
  return body.map((rec) => {
    const { row, errs } = convert(cols, map, rec, t), key = norm(String(row[cols[0].k]))
    const dup = !errs.length && seen.has(key)
    if (key) seen.add(key)
    return { row, errs, dup }
  })
}

/** Add rows in order (add() prepends, hence the reverse) and hand back an undo. */
export function commit(table: string, rows: Row[]) {
  const d = useData.getState()
  ;[...rows].reverse().forEach((r) => d.add(table, r))
  return () => rows.forEach((r) => { const i = useData.getState().rows[table].indexOf(r); if (i >= 0) useData.getState().remove(table, i) })
}

export interface ImportRecord { id: string; at: string; source: string; table: string; added: number; skipped: number; undone?: boolean }
export const useImports = create<{ log: ImportRecord[]; add: (r: ImportRecord) => void; markUndone: (id: string) => void }>()(
  persist((set) => ({
    log: [],
    add: (r) => set((s) => ({ log: [r, ...s.log].slice(0, 50) })),
    markUndone: (id) => set((s) => ({ log: s.log.map((r) => (r.id === id ? { ...r, undone: true } : r)) })),
  }), { name: "accordion-imports" }),
)

if (import.meta.env.DEV) {
  const cols: Col[] = [{ k: "id", h: "Id", kind: "mono" }, { k: "amount", h: "Amount", kind: "money" }]
  const out = check(cols, { id: 0, amount: 1 }, [["A-1", "5"], ["A-1", "6"], ["A-2", "x"], ["", "1"], ["A-3", "7"]], [{ id: "A-3", amount: 1 }], (s) => s)
  console.assert(JSON.stringify(out.map((x) => [x.dup, x.errs.length])) === "[[false,0],[true,0],[false,1],[false,1],[true,0]]", "imports self-check failed", out)
}
