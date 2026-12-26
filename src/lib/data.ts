import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useLedger } from "@/lib/ledger"
import { record } from "@/lib/activity"
import { SEED, type Row } from "@/lib/seed"
import { customSeeds, useCustom } from "@/lib/custom"

/** Demo data lives here so created rows show up everywhere (lists, board, dashboard). Persisted locally. */
export const useData = create<{
  rows: Record<string, Row[]>
  add: (key: string, row: Row) => void
  update: (key: string, i: number, patch: Row) => void
  remove: (key: string, i: number) => void
  insertAt: (key: string, i: number, row: Row) => void
  reset: () => void
}>()(
  persist(
    (set, get) => ({
      rows: SEED,
      add: (key, row) => { record(key, row, "created"); set((s) => ({ rows: { ...s.rows, [key]: [row, ...s.rows[key]] } })) },
      update: (key, i, patch) => { const old = get().rows[key][i]; record(key, { ...old, ...patch }, "edited", Object.keys(patch).filter((k) => String(old[k] ?? "") !== String(patch[k] ?? "")).map((k) => ({ k, from: String(old[k] ?? ""), to: String(patch[k] ?? "") }))); set((s) => ({ rows: { ...s.rows, [key]: s.rows[key].map((r, j) => (j === i ? { ...r, ...patch } : r)) } })) },
      remove: (key, i) => { record(key, get().rows[key][i], "deleted"); set((s) => ({ rows: { ...s.rows, [key]: s.rows[key].filter((_, j) => j !== i) } })) },
      insertAt: (key, i, row) => { record(key, row, "restored"); set((s) => ({ rows: { ...s.rows, [key]: s.rows[key].toSpliced(i, 0, row) } })) },
      reset: () => { useLedger.getState().reset(); useCustom.setState({ defs: [] }); set({ rows: SEED }) },
    }),
    { name: "accordion-data", merge: (p, cur) => ({ ...cur, ...(p as object), rows: { ...cur.rows, ...customSeeds(), ...(p as { rows?: Record<string, Row[]> })?.rows } }) },
  ),
)
