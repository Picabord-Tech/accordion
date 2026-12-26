import { create } from "zustand"
import { persist } from "zustand/middleware"
import { SERIES } from "@/lib/seed"

export const BASE_CASH = SERIES.cash.at(-1)!
/** Cash received through the "Mark paid" action, on top of the seeded balance. */
export const useLedger = create<{ paidExtra: number; add: (n: number) => void; reset: () => void }>()(
  persist((set) => ({ paidExtra: 0, add: (n) => set((s) => ({ paidExtra: s.paidExtra + n })), reset: () => set({ paidExtra: 0 }) }), { name: "accordion-ledger" }),
)
