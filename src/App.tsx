import { lazy, Suspense } from "react"
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router"
import { HASH_ROUTES } from "@/lib/href"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ListScreen } from "@/components/kit"
import { Shell } from "@/components/shell"
import { useConfig } from "@/lib/config"
import { visibleModules } from "@/lib/roles"
import { useT } from "@/lib/use-t"
import { screensOf, useModules } from "@/modules/registry"
import { Dashboard } from "@/pages/dashboard"
const Ask = lazy(() => import("@/pages/ask").then((m) => ({ default: m.Ask })))
import { EXTRA_ROUTES, EXTRA_STANDALONE } from "@/modules/extras"
const Settings = lazy(() => import("@/pages/settings").then((m) => ({ default: m.Settings })))
import { Setup } from "@/pages/setup"

function Guarded() {
  const { setup, modules: enabled, role } = useConfig()
  const modules = visibleModules(enabled, role)
  const t = useT()
  const all = useModules()
  if (!setup) return <Navigate to="/setup" replace />
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="ask" element={<Ask />} />
        {EXTRA_ROUTES.map((r) => <Route key={r.path} path={r.path} element={r.element} />)}
        {role === "owner" && <Route path="settings" element={<Settings />} />}
        {screensOf(all).filter((s) => modules.includes(s.mod)).map((s) => {
          const crumb = all.find((m) => m.id === s.mod)!.name
          const Page = s.page
          return <Route key={s.path} path={s.path.slice(1)} element={Page ? <Page /> : <ListScreen title={t(s.label)} crumb={crumb} spec={s.list!} />} />
        })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

const Router = HASH_ROUTES ? HashRouter : BrowserRouter

export default function App() {
  const setup = useConfig((s) => s.setup)
  const cur = useConfig((s) => s.currency) // remounts the tree so every money() call re-renders
  return (
    <Router>
      <TooltipProvider key={cur}>
        <Suspense fallback={null}>
        <Routes>
          {EXTRA_STANDALONE.map((r) => <Route key={r.path} path={r.path} element={setup ? r.element : <Navigate to="/setup" replace />} />)}
          <Route path="/setup" element={setup ? <Navigate to="/" replace /> : <Setup />} />
          <Route path="*" element={<Guarded />} />
        </Routes>
        </Suspense>
        <Toaster />
      </TooltipProvider>
    </Router>
  )
}
