import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

/** Interface size. Type and spacing are rem, so scaling the root scales the whole UI evenly. */
export const SCALES = [
  { value: "compact", label: "Compact", pct: 93.75 },
  { value: "default", label: "Default", pct: 100 },
  { value: "large", label: "Large", pct: 112.5 },
  { value: "larger", label: "Larger", pct: 125 },
] as const
export type Scale = (typeof SCALES)[number]["value"]
export type Density = "comfortable" | "compact"
const apply = (s: Scale) => { document.documentElement.style.fontSize = `${SCALES.find((x) => x.value === s)?.pct ?? 100}%` }

/** Device preferences like theme; kept out of the demo data so Reset demo never touches them. */
export const useDisplay = create<{ scale: Scale; density: Density; setScale: (s: Scale) => void; setDensity: (d: Density) => void }>()(
  persist(
    (set) => ({
      scale: "default",
      density: "comfortable",
      setScale: (scale) => { apply(scale); set({ scale }) },
      setDensity: (density) => set({ density }),
    }),
    // localStorage reads are synchronous, so the saved size is applied when this module loads (main.tsx imports it before render).
    { name: "accordion-display", storage: createJSONStorage(() => localStorage), onRehydrateStorage: () => (st) => { if (st) apply(st.scale) } },
  ),
)
