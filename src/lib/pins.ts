import { uid } from "@/lib/utils"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Gen } from "@/lib/genui"

/** Generated screens pinned to the dashboard. Specs are stored, data is re-read live on every render. */
export const usePins = create<{ pins: { id: string; spec: Gen }[]; pin: (spec: Gen) => void; unpin: (id: string) => void }>()(
  persist((set) => ({
    pins: [],
    pin: (spec) => set((s) => (s.pins.some((p) => p.spec.title === spec.title) ? s : { pins: [...s.pins, { id: uid(), spec }] })),
    unpin: (id) => set((s) => ({ pins: s.pins.filter((p) => p.id !== id) })),
  }), { name: "accordion-pins" }),
)
