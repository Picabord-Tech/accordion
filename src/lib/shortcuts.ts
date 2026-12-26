import { appHref, HASH_ROUTES } from "@/lib/href"
import { useEffect } from "react"
import { useNavigate } from "react-router"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { visibleModules } from "@/lib/roles"
import { typing, useUi } from "@/lib/ui-bus"
import { getAllScreens } from "@/modules/registry"

/** `g` then a key. Paths outside the registry (extras) are always reachable; registry ones only when their module is visible. */
export const GOTO: Record<string, { path: string; label: string }> = {
  d: { path: "/", label: "Dashboard" }, a: { path: "/approvals", label: "Approvals" }, k: { path: "/calendar", label: "Calendar" },
  c: { path: "/crm/customers", label: "Customers" }, i: { path: "/finance/invoices", label: "Invoices" }, b: { path: "/finance/bills", label: "Bills" },
  e: { path: "/finance/expenses", label: "Expenses" }, o: { path: "/sales/orders", label: "Orders" }, p: { path: "/inventory/products", label: "Products" },
  t: { path: "/support/tickets", label: "Tickets" }, l: { path: "/crm/deals", label: "Deals" }, m: { path: "/mail-in", label: "Forward bills" },
  u: { path: "/import", label: "Import hub" }, s: { path: "/settings", label: "Settings" }, y: { path: "/activity", label: "Activity" },
}
export const gotoHint = (path: string) => { const k = Object.keys(GOTO).find((x) => GOTO[x].path === path); return k ? ["G", k.toUpperCase()] : undefined }

export const SHORTCUTS: { keys: string[]; label: string; group: string }[] = [
  { keys: ["Ctrl", "K"], label: "Open the action palette", group: "General" },
  { keys: ["?"], label: "Show keyboard shortcuts", group: "General" },
  { keys: ["Esc"], label: "Close the open dialog, panel or palette", group: "General" },
  ...Object.entries(GOTO).map(([k, v]) => ({ keys: ["G", k.toUpperCase()], label: `Go to ${v.label}`, group: "Go to" })),
  { keys: ["C"], label: "Create a record on a list screen", group: "Lists" },
  { keys: ["/"], label: "Focus the search box", group: "Lists" },
  { keys: ["J"], label: "Move the row highlight down", group: "Lists" },
  { keys: ["K"], label: "Move the row highlight up", group: "Lists" },
  { keys: ["Enter"], label: "Open the highlighted row", group: "Lists" },
  { keys: ["Esc"], label: "Clear the highlight and selection", group: "Lists" },
]

export function resetDemo() {
  useConfig.getState().reset(); useData.getState().reset()
  // every persisted store (activity, comments, views, pins, ledger, custom modules, config) starts clean on reload
  Object.keys(localStorage).filter((k) => k.startsWith("accordion-") && k !== "accordion-display").forEach((k) => localStorage.removeItem(k))
  window.location.assign(appHref("setup"))
  // a hash-only change does not reload, and the cleared stores must be re-read
  if (HASH_ROUTES) window.location.reload()
}

export function useShortcuts() {
  const nav = useNavigate()
  useEffect(() => {
    let armed = 0
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1 && e.key !== "Escape" || typing(e)) return
      const cfg = useConfig.getState(), key = e.key
      if (armed && Date.now() - armed < 1200) {
        armed = 0
        const g = GOTO[key.toLowerCase()]
        if (g) {
          e.preventDefault()
          const reg = getAllScreens().find((s) => s.path === g.path)
          const ok = reg ? visibleModules(cfg.modules, cfg.role).includes(reg.mod) : g.path !== "/settings" || cfg.role === "owner"
          if (ok) nav(g.path)
        }
        return
      }
      if (key === "g") { armed = Date.now(); return }
      if (key === "?") { e.preventDefault(); useUi.getState().setHelp(true) }
      else if (key === "c") { useUi.getState().requestCreate(); } // list screens listen; elsewhere nothing happens and the request is dropped below
      else if (key === "/") {
        const s = document.querySelector<HTMLInputElement>('main input[aria-label="Search"]')
        if (s) { e.preventDefault(); s.focus(); s.select() }
      }
    }
    addEventListener("keydown", on)
    return () => removeEventListener("keydown", on)
  }, [nav])
  // a "c" pressed away from any list is dropped instead of waiting to pop a dialog later
  useEffect(() => useUi.subscribe((s, p) => { if (s.create === "" && p.create !== "") setTimeout(() => { if (useUi.getState().create === "") useUi.getState().clearCreate() }, 60) }), [])
}
