import { lazy, useMemo, type ComponentType } from "react"
import {
  Briefcase, SquaresFour, ClipboardText, CurrencyDollar, Factory, FolderSimple, Gauge, Handshake, IdentificationBadge,
  Kanban, TrendUp, Lifebuoy, ListChecks, Package, Receipt, Repeat, ShieldCheck, Truck, UsersThree, Wallet, CalendarBlank, Tag, Wrench, Timer, Files, Notebook, Stack, RocketLaunch, Hourglass, ChartDonut, UserPlus,
} from "@phosphor-icons/react"
import { S, type ListSpec } from "@/components/kit"
import { quoteActions, orderActions, invoiceActions, expenseActions, leaveActions, purchaseActions, ticketActions, workOrderActions } from "@/lib/workflows"
import { useCustom } from "@/lib/custom"
import { toMod } from "@/lib/custom-mod"
import { withPrint } from "@/lib/print-action"
import { Deals } from "@/pages/deals"
import { FinanceOverview } from "@/pages/finance"
import { SaasMetrics } from "@/pages/saas"
const CrmHub = lazy(() => import("@/pages/hubs/crm"))
const SalesHub = lazy(() => import("@/pages/hubs/sales"))
const PeopleHub = lazy(() => import("@/pages/hubs/people"))
const InventoryHub = lazy(() => import("@/pages/hubs/inventory"))
const ProjectsHub = lazy(() => import("@/pages/hubs/projects"))
const TimeHub = lazy(() => import("@/pages/hubs/time"))
const SupportHub = lazy(() => import("@/pages/hubs/support"))
const DocumentsHub = lazy(() => import("@/pages/hubs/documents"))
const ServicesHub = lazy(() => import("@/pages/hubs/services"))
const MfgHub = lazy(() => import("@/pages/hubs/manufacturing"))
const CashForecast = lazy(() => import("@/pages/forecast").then((m) => ({ default: m.CashForecast })))
const PipelineForecast = lazy(() => import("@/pages/forecast").then((m) => ({ default: m.PipelineForecast })))
import { Runway } from "@/pages/startup/runway"
import { CapTable } from "@/pages/startup/captable"
import { Fundraising, Pipeline } from "@/pages/startup/fundraising"
import { InvestorUpdate } from "@/pages/startup/update"
import { Hiring } from "@/pages/startup/hiring"

type Icon = ComponentType<{ className?: string; weight?: "fill" | "regular" }>
export interface Screen { path: string; label: string; icon: Icon; list?: ListSpec; page?: ComponentType }
export interface Mod { id: string; name: string; blurb: string; icon: Icon; kind: "core" | "optional" | "pack"; screens: Screen[] }

const cnt = (rows: { [k: string]: string | number }[]) => String(rows.length)

export const MODULES: Mod[] = [
  { id: "crm", name: "CRM", blurb: "{Customers}, {deals} pipeline, activities", icon: Handshake, kind: "core", screens: [
    { path: "/crm", label: "Overview", icon: SquaresFour, page: CrmHub },
    { path: "/crm/customers", label: "{Customers}", icon: UsersThree, list: { data: "customers", filter: "status", cta: "New {customer}",
      cols: [{ k: "name", h: "{Customer}", kind: "customer" }, { k: "contact", h: "Contact" }, { k: "owner", h: "Owner" }, { k: "status", h: "Status", kind: "status" }, { k: "value", h: "Lifetime value", kind: "money" }, { k: "since", h: "Since", kind: "date" }],
      kpis: (r) => [{ label: "Total {customers}", value: cnt(r) }, { label: "Active", value: String(S.count(r, "status", "Active")), tone: "success" }, { label: "At risk", value: String(S.count(r, "status", "At risk")), tone: "danger" }, { label: "Lifetime value", value: S.money(S.sum(r, "value")) }] } },
    { path: "/crm/deals", label: "{Deals}", icon: Kanban, page: Deals },
    { path: "/crm/forecast", label: "Forecast", icon: TrendUp, page: PipelineForecast },
    { path: "/crm/activities", label: "Activities", icon: ListChecks, list: { data: "activities", filter: "status", cta: "New activity",
      cols: [{ k: "subject", h: "Subject", kind: "strong" }, { k: "kind", h: "Type" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "owner", h: "Owner" }, { k: "due", h: "Due", kind: "date" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "sales", name: "Sales", blurb: "Quotes and {orders}", icon: Tag, kind: "core", screens: [
    { path: "/sales", label: "Overview", icon: SquaresFour, page: SalesHub },
    { path: "/sales/quotes", label: "Quotes", icon: ClipboardText, list: { actions: withPrint("quote", quoteActions), data: "quotes", filter: "status", cta: "New quote",
      cols: [{ k: "id", h: "Quote", kind: "mono" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "total", h: "Total", kind: "money" }, { k: "valid", h: "Valid until", kind: "date" }, { k: "owner", h: "Owner" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "Quoted value", value: S.money(S.sum(r, "total")) }, { label: "Awaiting reply", value: String(S.count(r, "status", "Sent")) }, { label: "Accepted", value: String(S.count(r, "status", "Accepted")), tone: "success" }, { label: "Expired", value: String(S.count(r, "status", "Expired")), tone: "danger" }] } },
    { path: "/sales/orders", label: "{Orders}", icon: Receipt, list: { actions: withPrint("order", orderActions), data: "orders", filter: "status", cta: "New {order}",
      cols: [{ k: "id", h: "Number", kind: "mono" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "total", h: "Total", kind: "money" }, { k: "date", h: "Date", kind: "date" }, { k: "owner", h: "Owner" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "finance", name: "Finance", blurb: "Invoices, bills, expenses, P&L", icon: CurrencyDollar, kind: "core", screens: [
    { path: "/finance", label: "Overview", icon: SquaresFour, page: FinanceOverview },
    { path: "/finance/forecast", label: "Forecast", icon: TrendUp, page: CashForecast },
    { path: "/finance/invoices", label: "Invoices", icon: Receipt, list: { actions: withPrint("invoice", invoiceActions), data: "invoices", filter: "status", cta: "New invoice",
      cols: [{ k: "id", h: "Invoice", kind: "mono" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "amount", h: "Amount", kind: "money" }, { k: "issued", h: "Issued", kind: "date" }, { k: "due", h: "Due", kind: "date" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "Outstanding", value: S.money(S.sum(r.filter((x) => x.status === "Open" || x.status === "Overdue"), "amount")) }, { label: "Overdue", value: S.money(S.sum(r.filter((x) => x.status === "Overdue"), "amount")), tone: "danger" }, { label: "Paid", value: S.money(S.sum(r.filter((x) => x.status === "Paid"), "amount")), tone: "success" }, { label: "Drafts", value: String(S.count(r, "status", "Draft")) }] } },
    { path: "/finance/bills", label: "Bills", icon: Wallet, list: { data: "bills", filter: "status", cta: "New bill",
      cols: [{ k: "id", h: "Bill", kind: "mono" }, { k: "vendor", h: "Vendor", kind: "strong" }, { k: "category", h: "Category" }, { k: "amount", h: "Amount", kind: "money" }, { k: "due", h: "Due", kind: "date" }, { k: "status", h: "Status", kind: "status" }] } },
    { path: "/finance/expenses", label: "Expenses", icon: Receipt, list: { actions: expenseActions, data: "expenses", filter: "status", cta: "Add expense",
      cols: [{ k: "date", h: "Date", kind: "date" }, { k: "who", h: "Who", kind: "strong" }, { k: "category", h: "Category" }, { k: "note", h: "Note" }, { k: "amount", h: "Amount", kind: "money" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "people", name: "People", blurb: "Directory and leave", icon: IdentificationBadge, kind: "core", screens: [
    { path: "/people", label: "Overview", icon: SquaresFour, page: PeopleHub },
    { path: "/people/directory", label: "Directory", icon: UsersThree, list: { data: "employees", filter: "team", cta: "Add person",
      cols: [{ k: "name", h: "Name", kind: "strong" }, { k: "role", h: "Role" }, { k: "team", h: "Team" }, { k: "email", h: "Email" }, { k: "started", h: "Started", kind: "date" }, { k: "status", h: "Status", kind: "status" }] } },
    { path: "/people/leave", label: "Leave", icon: CalendarBlank, list: { actions: leaveActions, data: "leave", filter: "status", cta: "Request leave",
      cols: [{ k: "who", h: "Who", kind: "strong" }, { k: "kind", h: "Type" }, { k: "from", h: "From", kind: "date" }, { k: "to", h: "To", kind: "date" }, { k: "days", h: "Days", kind: "num" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "inventory", name: "Inventory", blurb: "Stock levels, reorder points, purchasing", icon: Package, kind: "optional", screens: [
    { path: "/inventory", label: "Overview", icon: SquaresFour, page: InventoryHub },
    { path: "/inventory/products", label: "{Products}", icon: Package, list: { data: "products", filter: "category", cta: "New {product}",
      cols: [{ k: "sku", h: "SKU", kind: "mono" }, { k: "name", h: "Name", kind: "strong" }, { k: "category", h: "Category" }, { k: "bin", h: "Bin", kind: "mono" }, { k: "stock", h: "In stock", kind: "level" }, { k: "reorder", h: "Reorder at", kind: "num" }, { k: "price", h: "Price", kind: "money" }],
      kpis: (r) => [{ label: "SKUs", value: cnt(r) }, { label: "Units on hand", value: String(S.sum(r, "stock")) }, { label: "Stock value", value: S.money(r.reduce((a, x) => a + Number(x.stock) * Number(x.price), 0)) }, { label: "Below reorder", value: String(r.filter((x) => x.stock < x.reorder).length), tone: "danger" }] } },
    { path: "/inventory/purchasing", label: "Purchasing", icon: Truck, list: { actions: purchaseActions, data: "purchase", filter: "status", cta: "New purchase order",
      cols: [{ k: "id", h: "PO", kind: "mono" }, { k: "supplier", h: "Supplier", kind: "strong" }, { k: "items", h: "Lines", kind: "num" }, { k: "total", h: "Total", kind: "money" }, { k: "eta", h: "ETA", kind: "date" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "projects", name: "Projects", blurb: "{Projects}, budgets, progress", icon: FolderSimple, kind: "optional", screens: [
    { path: "/projects", label: "Overview", icon: SquaresFour, page: ProjectsHub },
    { path: "/projects/all", label: "{Projects}", icon: FolderSimple, list: { data: "projects", filter: "status", cta: "New {project}",
      cols: [{ k: "name", h: "{Project}", kind: "strong" }, { k: "client", h: "{Customer}", kind: "customer" }, { k: "owner", h: "Lead" }, { k: "budget", h: "Budget", kind: "money" }, { k: "spent", h: "Spent", kind: "money" }, { k: "progress", h: "Progress", kind: "bar" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "Active {projects}", value: String(r.filter((x) => x.status !== "Done").length) }, { label: "Budget", value: S.money(S.sum(r, "budget")) }, { label: "Spent", value: S.money(S.sum(r, "spent")) }, { label: "At risk", value: String(S.count(r, "status", "At risk")), tone: "danger" }] } },
  ] },
  { id: "time", name: "Time tracking", blurb: "Timesheets, billable hours", icon: Timer, kind: "optional", screens: [
    { path: "/time", label: "Overview", icon: SquaresFour, page: TimeHub },
    { path: "/time/entries", label: "Timesheets", icon: Timer, list: { data: "timesheets", filter: "billable", cta: "Log time",
      cols: [{ k: "date", h: "Date", kind: "date" }, { k: "who", h: "Who", kind: "strong" }, { k: "project", h: "{Project}" }, { k: "note", h: "Note" }, { k: "hours", h: "Hours", kind: "num" }, { k: "billable", h: "Billable" }],
      kpis: (r) => [{ label: "Hours logged", value: String(S.sum(r, "hours")) }, { label: "Billable", value: String(S.sum(r.filter((x) => x.billable === "Yes"), "hours")), tone: "success" }, { label: "Non-billable", value: String(S.sum(r.filter((x) => x.billable === "No"), "hours")) }, { label: "Entries", value: cnt(r) }] } },
  ] },
  { id: "support", name: "Support", blurb: "Tickets and priorities", icon: Lifebuoy, kind: "optional", screens: [
    { path: "/support", label: "Overview", icon: SquaresFour, page: SupportHub },
    { path: "/support/tickets", label: "Tickets", icon: Lifebuoy, list: { actions: ticketActions, data: "tickets", filter: "status", cta: "New ticket",
      cols: [{ k: "id", h: "Ticket", kind: "mono" }, { k: "subject", h: "Subject", kind: "strong" }, { k: "customer", h: "{Customer}", kind: "customer" }, { k: "priority", h: "Priority", kind: "status" }, { k: "assignee", h: "Assignee" }, { k: "opened", h: "Opened", kind: "date" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "Open", value: String(r.filter((x) => x.status !== "Resolved").length) }, { label: "Urgent / high", value: String(r.filter((x) => x.priority === "Urgent" || x.priority === "High").length), tone: "danger" }, { label: "Resolved", value: String(S.count(r, "status", "Resolved")), tone: "success" }, { label: "Total", value: cnt(r) }] } },
  ] },
  { id: "documents", name: "Documents", blurb: "Contracts, policies, files", icon: Files, kind: "optional", screens: [
    { path: "/documents", label: "Overview", icon: SquaresFour, page: DocumentsHub },
    { path: "/documents/files", label: "Documents", icon: Files, list: { data: "documents", filter: "kind", cta: "Upload",
      cols: [{ k: "name", h: "Name", kind: "strong" }, { k: "kind", h: "Type" }, { k: "owner", h: "Owner" }, { k: "updated", h: "Updated", kind: "date" }, { k: "size", h: "Size", kind: "mono" }] } },
  ] },
  { id: "saas", name: "SaaS", blurb: "Subscriptions, plans, MRR and churn", icon: Repeat, kind: "pack", screens: [
    { path: "/saas/metrics", label: "MRR & churn", icon: Gauge, page: SaasMetrics },
    { path: "/saas/subscriptions", label: "Subscriptions", icon: Repeat, list: { data: "subscriptions", filter: "status", cta: "New subscription",
      cols: [{ k: "account", h: "{Customer}", kind: "customer" }, { k: "plan", h: "{Product}" }, { k: "seats", h: "Seats", kind: "num" }, { k: "mrr", h: "MRR", kind: "money" }, { k: "renews", h: "Renews", kind: "date" }, { k: "status", h: "Status", kind: "status" }] } },
    { path: "/saas/plans", label: "Plans & pricing", icon: Stack, list: { data: "plans", filter: "status", cta: "New plan",
      cols: [{ k: "plan", h: "Plan", kind: "strong" }, { k: "price", h: "Price / seat", kind: "money" }, { k: "seats", h: "Seat limit" }, { k: "subscribers", h: "Subscribers", kind: "num" }, { k: "mrr", h: "MRR", kind: "money" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "services", name: "Services", blurb: "Retainers and utilisation", icon: Briefcase, kind: "pack", screens: [
    { path: "/services", label: "Overview", icon: SquaresFour, page: ServicesHub },
    { path: "/services/retainers", label: "Retainers", icon: Briefcase, list: { data: "retainers", filter: "status", cta: "New retainer",
      cols: [{ k: "client", h: "{Customer}", kind: "customer" }, { k: "scope", h: "Scope" }, { k: "hours", h: "Hours / month", kind: "num" }, { k: "used", h: "Used", kind: "num" }, { k: "monthly", h: "Monthly fee", kind: "money" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "Retainer revenue", value: S.money(S.sum(r, "monthly")), hint: "per month" }, { label: "Hours committed", value: String(S.sum(r, "hours")) }, { label: "Hours used", value: String(S.sum(r, "used")) }, { label: "Over budget", value: String(S.count(r, "status", "Over")), tone: "danger" }] } },
    { path: "/services/utilisation", label: "Utilisation", icon: Gauge, list: { data: "utilisation", cta: "Plan capacity",
      cols: [{ k: "name", h: "Name", kind: "strong" }, { k: "role", h: "Role" }, { k: "capacity", h: "Capacity (h)", kind: "num" }, { k: "booked", h: "Booked (h)", kind: "num" }, { k: "billable", h: "Billable (h)", kind: "num" }, { k: "rate", h: "Rate", kind: "money" }] } },
  ] },
  { id: "manufacturing", name: "Manufacturing", blurb: "BOMs, work orders, quality", icon: Factory, kind: "pack", screens: [
    { path: "/mfg", label: "Overview", icon: SquaresFour, page: MfgHub },
    { path: "/mfg/workorders", label: "Work orders", icon: Wrench, list: { actions: workOrderActions, data: "workorders", filter: "status", cta: "New work order",
      cols: [{ k: "id", h: "Order", kind: "mono" }, { k: "product", h: "{Product}", kind: "strong" }, { k: "qty", h: "Qty", kind: "num" }, { k: "line", h: "Line" }, { k: "due", h: "Due", kind: "date" }, { k: "progress", h: "Progress", kind: "bar" }, { k: "status", h: "Status", kind: "status" }],
      kpis: (r) => [{ label: "In progress", value: String(S.count(r, "status", "In progress")) }, { label: "Scheduled", value: String(S.count(r, "status", "Scheduled")) }, { label: "Delayed", value: String(S.count(r, "status", "Delayed")), tone: "danger" }, { label: "Units planned", value: String(S.sum(r, "qty")) }] } },
    { path: "/mfg/boms", label: "Bills of materials", icon: Notebook, list: { data: "boms", filter: "status", cta: "New BOM",
      cols: [{ k: "code", h: "Code", kind: "mono" }, { k: "product", h: "{Product}", kind: "strong" }, { k: "components", h: "Components", kind: "num" }, { k: "revision", h: "Rev" }, { k: "cost", h: "Unit cost", kind: "money" }, { k: "status", h: "Status", kind: "status" }] } },
    { path: "/mfg/quality", label: "Quality", icon: ShieldCheck, list: { data: "quality", filter: "status", cta: "New check",
      cols: [{ k: "id", h: "Check", kind: "mono" }, { k: "workorder", h: "Work order", kind: "mono" }, { k: "check", h: "Inspection", kind: "strong" }, { k: "sample", h: "Sample", kind: "num" }, { k: "defects", h: "Defects", kind: "num" }, { k: "inspector", h: "Inspector" }, { k: "status", h: "Status", kind: "status" }] } },
  ] },
  { id: "startup", name: "Startup", blurb: "Runway, cap table, fundraising, investor updates", icon: RocketLaunch, kind: "pack", screens: [
    { path: "/startup/runway", label: "Runway & burn", icon: Hourglass, page: Runway },
    { path: "/startup/cap-table", label: "Cap table", icon: ChartDonut, page: CapTable },
    { path: "/startup/fundraising", label: "Fundraising", icon: TrendUp, page: Fundraising },
    { path: "/startup/pipeline", label: "Investor pipeline", icon: Kanban, page: Pipeline },
    { path: "/startup/update", label: "Investor update", icon: Notebook, page: InvestorUpdate },
    { path: "/startup/hiring", label: "Hiring plan", icon: UserPlus, page: Hiring },
  ] },
]
export const ALL_SCREENS = MODULES.flatMap((m) => m.screens.map((s) => ({ ...s, mod: m.id })))

/** Built-in modules plus the ones saved in the builder. useModules() re-renders when the custom set changes. */
export const getModules = (): Mod[] => [...MODULES, ...useCustom.getState().defs.map(toMod)]
export function useModules(): Mod[] {
  const defs = useCustom((s) => s.defs)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(getModules, [defs])
}
export const screensOf = (mods: Mod[]) => mods.flatMap((m) => m.screens.map((s) => ({ ...s, mod: m.id })))
export const getAllScreens = () => screensOf(getModules())
