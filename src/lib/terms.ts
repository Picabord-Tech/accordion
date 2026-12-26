/** Industry vocabulary: [singular, plural]. Strings across the app use tokens like {Customers}, {deal}. */
export type Industry = "saas" | "services" | "manufacturing" | "general"
type Terms = Record<"customer" | "deal" | "product" | "project" | "order", [string, string]>

export const TERMS: Record<Industry, Terms> = {
  saas: { customer: ["Account", "Accounts"], deal: ["Opportunity", "Opportunities"], product: ["Plan", "Plans"], project: ["Initiative", "Initiatives"], order: ["Subscription order", "Subscription orders"] },
  services: { customer: ["Client", "Clients"], deal: ["Proposal", "Proposals"], product: ["Service", "Services"], project: ["Engagement", "Engagements"], order: ["Statement of work", "Statements of work"] },
  manufacturing: { customer: ["Customer", "Customers"], deal: ["RFQ", "RFQs"], product: ["Item", "Items"], project: ["Job", "Jobs"], order: ["Sales order", "Sales orders"] },
  general: { customer: ["Customer", "Customers"], deal: ["Deal", "Deals"], product: ["Product", "Products"], project: ["Project", "Projects"], order: ["Order", "Orders"] },
}

export const INDUSTRIES: { id: Industry | string; name: string; blurb: string; soon?: boolean }[] = [
  { id: "saas", name: "SaaS", blurb: "Subscriptions, MRR and churn, support" },
  { id: "services", name: "Services & agency", blurb: "Engagements, timesheets, retainers, utilisation" },
  { id: "manufacturing", name: "Manufacturing", blurb: "BOMs, work orders, quality, inventory" },
  { id: "general", name: "Something else", blurb: "Just the building blocks, pick your own" },
  { id: "retail", name: "Retail & e-commerce", blurb: "Catalog, channels, returns", soon: true },
  { id: "construction", name: "Construction", blurb: "Jobs, change orders, subcontractors", soon: true },
  { id: "clinic", name: "Clinic & healthcare", blurb: "Patients, appointments, billing", soon: true },
  { id: "hospitality", name: "Hospitality", blurb: "Bookings, rooms, covers", soon: true },
  { id: "nonprofit", name: "Nonprofit", blurb: "Donors, grants, programmes", soon: true },
  { id: "education", name: "Education", blurb: "Cohorts, enrolment, fees", soon: true },
]

/** Replace {Customer} {customers} {Customers} … with the industry's words, keeping the case of the token. */
export function tpl(s: string, ind: Industry): string {
  return s.replace(/\{(\w+)\}/g, (m, key: string) => {
    const k = key.toLowerCase()
    const base = (k in TERMS[ind] ? k : k.replace(/s$/, "")) as keyof Terms
    const pair = TERMS[ind][base]
    if (!pair) return m
    const w = pair[k === base ? 0 : 1]
    return key[0] === key[0].toUpperCase() ? w : /^[A-Z]{2}/.test(w) ? w : w[0].toLowerCase() + w.slice(1)
  })
}
