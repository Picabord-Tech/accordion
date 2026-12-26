import type { Mod } from "@/modules/registry"

/** Fictional demo prices in USD. Nothing here is billed; it shows what a transparent price list looks like. */
export const PRICES: Record<string, { amount: number; per: "seat" | "month" }> = {
  crm: { amount: 12, per: "seat" }, sales: { amount: 9, per: "seat" }, finance: { amount: 15, per: "seat" }, people: { amount: 6, per: "seat" },
  inventory: { amount: 8, per: "seat" }, projects: { amount: 7, per: "seat" }, time: { amount: 4, per: "seat" }, support: { amount: 9, per: "seat" }, documents: { amount: 3, per: "seat" },
  saas: { amount: 49, per: "month" }, services: { amount: 39, per: "month" }, manufacturing: { amount: 79, per: "month" }, startup: { amount: 29, per: "month" },
}
/** Modules made in the builder are not in the list above. */
const CUSTOM = { amount: 5, per: "month" } as const

export const priceOf = (m: Pick<Mod, "id">, seats: number) => {
  const p = PRICES[m.id] ?? CUSTOM
  return { ...p, monthly: p.per === "seat" ? p.amount * seats : p.amount }
}
export const totalOf = (mods: Pick<Mod, "id">[], seats: number) => mods.reduce((a, m) => a + priceOf(m, seats).monthly, 0)

if (import.meta.env.DEV) console.assert(totalOf([{ id: "crm" }, { id: "saas" }, { id: "nope" }], 2) === 24 + 49 + 5, "pricing self-check failed")
