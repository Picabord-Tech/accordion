import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"

/**
 * Tiny cross-component bus: keyboard shortcuts and the action palette ask list screens to do things
 * (open Create, export the view) without importing them. "" means "whichever list is on screen".
 */
export const useUi = create<{
  help: boolean
  create: string | null
  exportReq: number
  setHelp: (o: boolean) => void
  requestCreate: (table?: string) => void
  clearCreate: () => void
  requestExport: () => void
}>((set) => ({
  help: false,
  create: null,
  exportReq: 0,
  setHelp: (help) => set({ help }),
  requestCreate: (table = "") => set({ create: table }),
  clearCreate: () => set({ create: null }),
  requestExport: () => set((s) => ({ exportReq: s.exportReq + 1 })),
}))

/** True while the user is typing in a field or a dialog/menu is open, so single-key shortcuts must stay quiet. */
export const typing = (e: KeyboardEvent) => {
  if (typeof matchMedia === "function" && !matchMedia("(any-pointer: fine)").matches) return true // touch-only device: single keys are stray soft-keyboard input
  const el = e.target as HTMLElement | null
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest("[role=combobox],[role=listbox],[role=menu]"))) return true
  return !!document.querySelector("[role=dialog],[role=alertdialog]")
}

/** Palette ids picked most recently, newest first. */
export const useRecent = create<{ ids: string[]; push: (id: string) => void }>()(
  persist((set) => ({ ids: [], push: (id) => set((s) => ({ ids: [id, ...s.ids.filter((x) => x !== id)].slice(0, 5) })) }), { name: "accordion-recent" }),
)

/** Open this screen's Create dialog when asked for it (by "c", or by the palette for a specific table). */
export function useCreateRequest(table: string, open: () => void) {
  const req = useUi((s) => s.create)
  useEffect(() => { if (req !== null && (req === "" || req === table)) { open(); useUi.getState().clearCreate() } }, [req]) // eslint-disable-line react-hooks/exhaustive-deps
}
