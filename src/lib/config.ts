import { create } from "zustand"
import { persist } from "zustand/middleware"
import { getModules } from "@/modules/registry"
import { WIDGETS, TEMPLATES, type TemplateId } from "@/modules/widgets"
import type { Industry } from "@/lib/terms"
import type { Role } from "@/lib/roles"
import type { Currency } from "@/lib/format"

export type Theme = "light" | "dark" | "system"
export const ACCENTS = {
  blue: { label: "Blue", light: "#2c5fd9", dark: "#5b8dff" },
  green: { label: "Green", light: "#1f7a46", dark: "#4cc77a" },
  violet: { label: "Violet", light: "#7436c9", dark: "#b48cff" },
  orange: { label: "Orange", light: "#b9480a", dark: "#ff9a52" },
  ink: { label: "Ink", light: "#1c1a17", dark: "#f2f2ee" },
} as const
export type Accent = keyof typeof ACCENTS

export const PRESETS: Record<Industry, { modules: string[]; template: TemplateId }> = {
  saas: { modules: ["crm", "sales", "finance", "people", "support", "documents", "saas", "startup"], template: "executive" },
  services: { modules: ["crm", "sales", "finance", "people", "projects", "time", "documents", "services", "startup"], template: "executive" },
  manufacturing: { modules: ["crm", "sales", "finance", "people", "inventory", "support", "manufacturing"], template: "operations" },
  general: { modules: ["crm", "sales", "finance", "people"], template: "sales" },
}

export const widgetsFor = (template: TemplateId, modules: string[]) =>
  TEMPLATES[template].widgets.filter((id) => WIDGETS[id].needs.every((m) => modules.includes(m)))

interface Config {
  setup: boolean
  company: string
  industry: Industry
  modules: string[]
  theme: Theme
  accent: Accent
  widgets: string[]
  role: Role
  currency: Currency
  taxName: string
  taxRate: number
  taxInclusive: boolean
  /** the intro tour was finished or dismissed */
  toured: boolean
  patch: (p: Partial<Config>) => void
  setIndustry: (i: Industry) => void
  toggleModule: (id: string) => void
  finish: (template: TemplateId) => void
  reset: () => void
}

const initial = { setup: false, company: "Acme Labs", industry: "saas" as Industry, modules: PRESETS.saas.modules, theme: "system" as Theme, accent: "blue" as Accent, widgets: [] as string[], role: "owner" as Role, currency: "USD" as Currency, taxName: "VAT", taxRate: 10, taxInclusive: false, toured: false }

export const useConfig = create<Config>()(
  persist(
    (set, get) => ({
      ...initial,
      patch: (p) => set(p),
      setIndustry: (industry) => set({ industry, modules: PRESETS[industry].modules }),
      toggleModule: (id) => {
        const { modules, widgets, industry } = get()
        const on = modules.includes(id)
        const next = on ? modules.filter((m) => m !== id) : [...modules, id]
        const kept = widgets.filter((w) => WIDGETS[w]?.needs.every((m) => next.includes(m)))
        // a freshly enabled module brings its widgets with it
        const added = on ? [] : widgetsFor(PRESETS[industry].template, next).filter((w) => !kept.includes(w) && WIDGETS[w].needs.includes(id))
        set({ modules: next, widgets: [...kept, ...added] })
      },
      finish: (template) => set((s) => ({ setup: true, widgets: widgetsFor(template, s.modules) })),
      reset: () => set({ ...initial, widgets: [] }),
    }),
    { name: "accordion-config" },
  ),
)

export const enabledModules = (ids: string[], mods = getModules()) => mods.filter((m) => ids.includes(m.id))

/** Push theme + accent onto <html>. Called from main.tsx and on every change. */
export function applyLook() {
  const { theme, accent } = useConfig.getState()
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  document.documentElement.classList.toggle("dark", dark)
  const a = ACCENTS[accent]
  let el = document.getElementById("accent-style")
  if (!el) { el = document.createElement("style"); el.id = "accent-style"; document.head.appendChild(el) }
  const fg = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.299 + parseInt(hex.slice(3, 5), 16) * 0.587 + parseInt(hex.slice(5, 7), 16) * 0.114 > 150 ? "#0f0f0e" : "#ffffff")
  el.textContent = `:root{--volt:${a.light};--volt-ink:${a.light};--volt-foreground:${fg(a.light)};--primary-foreground:${fg(a.light)}}.dark{--volt:${a.dark};--volt-ink:${a.dark};--volt-foreground:${fg(a.dark)};--primary-foreground:${fg(a.dark)}}`
}
