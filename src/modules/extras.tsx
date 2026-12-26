import { Automations } from "@/pages/automations"
import { Lightning } from "@phosphor-icons/react"
import { TodayPage } from "@/pages/today"
import { AgentLogPage } from "@/pages/agent-log"
import { useExceptionCount } from "@/lib/agent-log"
import { Sun, Robot } from "@phosphor-icons/react"
const PrintDoc = lazy(() => import("@/pages/print").then((m) => ({ default: m.PrintDoc })))
const Customer360 = lazy(() => import("@/pages/customer360").then((m) => ({ default: m.Customer360 })))
import { lazy, type ComponentType, type ReactElement } from "react"
import { CalendarBlank, CheckCircle } from "@phosphor-icons/react"
import { CalendarPage } from "@/pages/calendar"
import { ApprovalsPage, useApprovalCount } from "@/pages/approvals"
import { ActivityPage } from "@/pages/activity"
import { EnvelopeSimple, Hammer, Pulse, UploadSimple } from "@phosphor-icons/react"
const ImportHub = lazy(() => import("@/pages/import").then((m) => ({ default: m.ImportHub })))
const MailIn = lazy(() => import("@/pages/mail-in").then((m) => ({ default: m.MailIn })))
const Builder = lazy(() => import("@/pages/builder").then((m) => ({ default: m.Builder })))
const Field = lazy(() => import("@/pages/field").then((m) => ({ default: m.Field })))

/**
 * Extension points so features can be added without editing App.tsx or shell.tsx.
 * Append one line per feature. Routes inside the shell get the sidebar; standalone ones (print, field app) do not.
 */
type Icon = ComponentType<{ className?: string; weight?: "fill" | "regular" }>
export const EXTRA_ROUTES: { path: string; element: ReactElement }[] = [
  { path: "/calendar", element: <CalendarPage /> },
  { path: "/approvals", element: <ApprovalsPage /> },
]
export const EXTRA_STANDALONE: { path: string; element: ReactElement }[] = []
/** Sidebar and Ctrl+K entries under the Dashboard/Ask group. `module` hides it when that module is off. */
export const EXTRA_NAV: { to: string; label: string; icon: Icon; module?: string; owner?: boolean; badge?: () => number }[] = []
EXTRA_STANDALONE.push({ path: "/print/:kind/:id", element: <PrintDoc /> })
EXTRA_ROUTES.push({ path: "crm/customers/:name", element: <Customer360 /> })
EXTRA_ROUTES.push({ path: "builder", element: <Builder /> })
EXTRA_NAV.push({ to: "/builder", label: "Builder", icon: Hammer, owner: true })
EXTRA_ROUTES.push({ path: "activity", element: <ActivityPage /> })
EXTRA_NAV.push({ to: "/activity", label: "Activity", icon: Pulse })
EXTRA_NAV.push({ to: "/calendar", label: "Calendar", icon: CalendarBlank }, { to: "/approvals", label: "Approvals", icon: CheckCircle, badge: useApprovalCount })
EXTRA_STANDALONE.push({ path: "/field", element: <Field /> })
EXTRA_ROUTES.push({ path: "today", element: <TodayPage /> }, { path: "agent-log", element: <AgentLogPage /> })
EXTRA_NAV.unshift({ to: "/today", label: "Today", icon: Sun, badge: useExceptionCount })
EXTRA_NAV.push({ to: "/agent-log", label: "Agent log", icon: Robot })
EXTRA_ROUTES.push({ path: "automations", element: <Automations /> })
EXTRA_NAV.push({ to: "/automations", label: "Automations", icon: Lightning })
EXTRA_ROUTES.push({ path: "import", element: <ImportHub /> }, { path: "mail-in", element: <MailIn /> })
EXTRA_NAV.push({ to: "/import", label: "Import hub", icon: UploadSimple, owner: true }, { to: "/mail-in", label: "Forward bills", icon: EnvelopeSimple, module: "finance" })
