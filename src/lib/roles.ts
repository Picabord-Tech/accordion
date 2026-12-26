export type Role = "owner" | "finance" | "sales" | "operations"

export const ROLES: Record<Role, { name: string; hint: string; modules: string[] | "all" }> = {
  owner: { name: "Owner", hint: "Everything, including settings", modules: "all" },
  finance: { name: "Finance", hint: "Money, sales, people, documents", modules: ["finance", "sales", "people", "documents", "saas", "startup"] },
  sales: { name: "Sales", hint: "Pipeline, support, services", modules: ["crm", "sales", "support", "documents", "services", "saas"] },
  operations: { name: "Operations", hint: "Stock, production, delivery", modules: ["inventory", "manufacturing", "projects", "time", "support", "people"] },
}

/** Modules that are enabled for the company and allowed for the role. */
export const visibleModules = (enabled: string[], role: Role) => {
  const m = ROLES[role].modules
  return m === "all" ? enabled : enabled.filter((id) => m.includes(id))
}
