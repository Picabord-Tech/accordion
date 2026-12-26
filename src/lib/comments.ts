import { uid } from "@/lib/utils"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { logComment, persona } from "@/lib/activity"

export interface Comment { id: string; table: string; rowLabel: string; author: string; at: string; text: string }

const h = (n: number) => new Date(Date.now() - n * 36e5).toISOString()
const seed = (table: string, rowLabel: string, author: string, hrs: number, text: string): Comment =>
  ({ id: uid(), table, rowLabel, author, at: h(hrs), text })

export const useComments = create<{
  list: Comment[]; read: string[]
  post: (table: string, rowLabel: string, text: string) => void
  markRead: (ids: string[]) => void
}>()(
  persist((set) => ({
    list: [
      seed("deals", "Platform rollout", "Arjun Rao", 30, "Legal came back with two redlines. @Maya Chen can you sign off on the discount?"),
      seed("deals", "Platform rollout", "Maya Chen", 26, "Fine with 8%. Please keep the onboarding fee as is."),
      seed("invoices", "INV-3304", "Hana Kim", 20, "Third reminder sent. @Maya Chen should we call their CFO directly?"),
      seed("tickets", "T-879", "Ben Okafor", 9, "Reproduced the SSO loop in staging. @Priya Nair this looks like the cookie domain change."),
      seed("quotes", "Q-1043", "Sofia Alvarez", 6, "Customer asked for a 12 month term, updating the validity date."),
      seed("workorders", "WO-3102", "Liam O'Connor", 3, "Line 2 is waiting on housings. @Hana Kim can the purchase order be expedited?"),
    ],
    read: [],
    post: (table, rowLabel, text) => {
      set((s) => ({ list: [...s.list, { id: uid(), table, rowLabel, author: persona(), at: new Date().toISOString(), text }] }))
      logComment(table, rowLabel)
    },
    markRead: (ids) => set((s) => ({ read: [...new Set([...s.read, ...ids])] })),
  }), { name: "accordion-comments" }),
)

export const mentions = (c: Comment, name: string) => c.text.includes(`@${name}`)
