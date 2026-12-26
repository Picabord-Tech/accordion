import { uid } from "@/lib/utils"
import { create } from "zustand"
import { persist } from "zustand/middleware"

/** Items that automations drop into the bell. `team` decides who sees it (the owner sees all). */
export interface Notice { id: string; at: string; team: string; text: string; to?: string; read: boolean }
export const TEAMS = ["Finance", "Sales", "Operations", "Support", "Owner"] as const
export const TEAM_ROLE: Record<string, string> = { Finance: "finance", Sales: "sales", Operations: "operations", Support: "operations", Owner: "owner" }

export const useNotices = create<{ list: Notice[]; push: (n: Omit<Notice, "id" | "at" | "read">) => void; markRead: (ids: string[]) => void }>()(
  persist((set) => ({
    list: [],
    push: (n) => set((s) => ({ list: [{ ...n, id: uid(), at: new Date().toISOString(), read: false }, ...s.list].slice(0, 50) })),
    markRead: (ids) => set((s) => ({ list: s.list.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) })),
  }), { name: "accordion-notices" }),
)
