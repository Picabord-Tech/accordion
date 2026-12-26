import { create } from "zustand"
import { persist } from "zustand/middleware"
import { z } from "zod"
import type { ComponentType } from "react"
import {
  Barbell, Buildings, CalendarCheck, Certificate, ClipboardText, Eye, Handshake, Package, Truck, Wrench, Ticket, UsersThree, Star, Flag, Briefcase, Leaf,
} from "@phosphor-icons/react"
import type { Row } from "@/lib/seed"

/** Custom module definitions: pure data (validated by zod), turned into a registry module by lib/custom-mod.ts. */
export const ICONS: Record<string, ComponentType<{ className?: string; weight?: "fill" | "regular" }>> = {
  Certificate, Wrench, Package, Truck, ClipboardText, Eye, CalendarCheck, Ticket, UsersThree, Handshake, Buildings, Briefcase, Star, Flag, Leaf, Barbell,
}
export const COL_TYPES = ["text", "number", "money", "date", "status", "person", "percent"] as const
export const ColDef = z.object({
  label: z.string().trim().min(1).max(40),
  type: z.enum(COL_TYPES),
  /** status options, in order; the first is the default */
  options: z.array(z.string().trim().min(1)).max(8).optional(),
  /** example values used to seed text/person columns */
  samples: z.array(z.string()).max(5).optional(),
})
export const CustomDef = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).max(40),
  name: z.string().trim().min(1).max(40),
  icon: z.string().refine((k) => k in ICONS),
  blurb: z.string().max(120),
  cols: z.array(ColDef).min(1).max(8),
})
export type CustomDef = z.infer<typeof CustomDef>
export type ColDef = z.infer<typeof ColDef>

export const useCustom = create<{ defs: CustomDef[]; add: (d: CustomDef) => void; remove: (id: string) => void }>()(
  persist(
    (set) => ({
      defs: [],
      add: (d) => set((s) => ({ defs: [...s.defs.filter((x) => x.id !== d.id), d] })),
      remove: (id) => set((s) => ({ defs: s.defs.filter((x) => x.id !== id) })),
    }),
    { name: "accordion-custom" },
  ),
)

export const dataKey = (id: string) => `custom:${id}`
export const colKey = (i: number) => `f${i}`
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "module"

const PEOPLE = ["Maya Chen", "Daniel Okafor", "Priya Nair", "Tom Becker", "Lena Fischer"]
const WORDS = ["Northwind", "Harbor", "Summit", "Kestrel", "Bluebird"]

/** Five deterministic, plausible rows from a definition (no randomness, so every load matches). */
export function seedRows(def: CustomDef): Row[] {
  return Array.from({ length: 5 }, (_, i) => {
    const row: Row = {}
    let firstText = true
    def.cols.forEach((c, j) => {
      const k = colKey(j), s = c.samples?.filter(Boolean)
      switch (c.type) {
        case "text": row[k] = s?.length ? s[i % s.length] : firstText ? `${WORDS[i]} ${def.name}` : `${c.label} ${i + 1}`; firstText = false; break
        case "person": row[k] = s?.length ? s[i % s.length] : PEOPLE[(i + j) % PEOPLE.length]; break
        case "number": row[k] = (3 + ((i * 7 + j * 5) % 23)) * (/km|mile|odometer/i.test(c.label) ? 4100 : 1); break
        case "money": row[k] = 450 + ((i * 37 + j * 11) % 9) * 275; break
        case "percent": row[k] = [100, 80, 55, 30, 10][(i + j) % 5]; break
        case "date": row[k] = new Date(Date.UTC(2026, 11, 1 + i * 11 + j * 3)).toISOString().slice(0, 10); break
        case "status": { const o = c.options?.length ? c.options : ["Open", "In progress", "Done"]; row[k] = o[(i * 2 + j) % o.length] }
      }
    })
    return row
  })
}

/** Seeds for every saved module; merged into the data store on load so `custom:<id>` keys always exist. */
export const customSeeds = (): Record<string, Row[]> => Object.fromEntries(useCustom.getState().defs.map((d) => [dataKey(d.id), seedRows(d)]))

const st = (label: string, ...options: string[]) => ({ label, type: "status" as const, options })
const tx = (label: string, ...samples: string[]) => ({ label, type: "text" as const, samples })
const pe = (label: string, ...samples: string[]) => ({ label, type: "person" as const, samples })
const c = (label: string, type: ColDef["type"]) => ({ label, type })

/** The six descriptions the simulated designer understands. */
export const CANNED: { text: string; keywords: string[]; def: CustomDef }[] = [
  { text: "Track vendor certifications with an expiry date", keywords: ["vendor", "certification", "certifications", "expiry", "certificate"], def: { id: "vendor-certs", name: "Vendor certifications", icon: "Certificate", blurb: "Who is certified, and until when",
    cols: [tx("Vendor", "Harbor Metals", "Kestrel Logistics", "Summit Plastics", "Bluebird Packaging", "Northwind Tools"), tx("Certification", "ISO 9001", "ISO 14001", "SOC 2", "ISO 9001", "ISO 45001"), c("Expires", "date"), pe("Reviewer"), st("Status", "Valid", "Expiring", "Expired")] } },
  { text: "Equipment loans", keywords: ["equipment", "loan", "loans", "borrow", "lend", "tools"], def: { id: "equipment-loans", name: "Equipment loans", icon: "Wrench", blurb: "Who has what, and when it is due back",
    cols: [tx("Item", "Laser level", "Pallet jack", "Torque wrench", "Projector", "Laptop dock"), pe("Borrower"), c("Due back", "date"), c("Deposit", "money"), st("Status", "Out", "Returned", "Overdue")] } },
  { text: "Customer onboarding checklist", keywords: ["onboarding", "checklist", "onboard", "welcome", "kickoff"], def: { id: "onboarding", name: "Customer onboarding", icon: "ClipboardText", blurb: "Steps to get a new customer live",
    cols: [tx("Customer", "Brightside Dental", "Cobalt Freight", "Fernhill Studio", "Orchard Foods", "Pinecrest Labs"), pe("Owner"), c("Go-live", "date"), c("Progress", "percent"), st("Status", "Not started", "In progress", "Blocked", "Done")] } },
  { text: "Competitor watchlist", keywords: ["competitor", "competitors", "watchlist", "rival", "market"], def: { id: "competitors", name: "Competitor watchlist", icon: "Eye", blurb: "Rivals, pricing and threat level",
    cols: [tx("Competitor", "Ledgerly", "Stackform", "Tallyhouse", "Brightbooks", "Quillon"), tx("Focus", "SMB accounting", "Inventory", "Payroll", "Invoicing", "Reporting"), c("Entry price", "money"), c("Last reviewed", "date"), st("Threat", "Low", "Medium", "High")] } },
  { text: "Event registrations", keywords: ["event", "events", "registration", "registrations", "attendee", "webinar", "conference"], def: { id: "event-registrations", name: "Event registrations", icon: "CalendarCheck", blurb: "Attendees, tickets and check-in",
    cols: [tx("Attendee", "Ana Souza", "Ben Archer", "Chloe Park", "Dmitri Volkov", "Eli Rossi"), tx("Event", "Spring summit", "Partner webinar", "Spring summit", "Product day", "Partner webinar"), c("Tickets", "number"), c("Paid", "money"), st("Status", "Registered", "Confirmed", "Cancelled")] } },
  { text: "Fleet maintenance", keywords: ["fleet", "maintenance", "vehicle", "vehicles", "truck", "trucks", "van", "service"], def: { id: "fleet-maintenance", name: "Fleet maintenance", icon: "Truck", blurb: "Vehicles, service dates and costs",
    cols: [tx("Vehicle", "Van 01 (KX21 TRV)", "Van 02 (KX21 TRW)", "Truck 07", "Pickup 03", "Van 04 (KY70 BNA)"), c("Odometer (km)", "number"), c("Next service", "date"), c("Last cost", "money"), st("Status", "Healthy", "Due soon", "In workshop")] } },
]

export function matchDescription(text: string): CustomDef | null {
  const w = text.toLowerCase().split(/\W+/)
  let best: { n: number; d: CustomDef } | null = null
  for (const p of CANNED) { const n = p.keywords.filter((k) => w.includes(k)).length; if (n && (!best || n > best.n)) best = { n, d: p.def } }
  return best && CustomDef.parse(best.d)
}
