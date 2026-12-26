import { Suspense, useEffect, useState } from "react"
import { Link, Outlet, useLocation } from "react-router"
import { useHotkeys } from "react-hotkeys-hook"
import { CaretDoubleLeft, CaretDoubleRight, CaretUpDown, Check, Funnel, House, GearSix, DeviceMobile, List, MagnifyingGlass, Moon, Sun, Path, Sparkle, DotsThree } from "@phosphor-icons/react"
import { LogoMark } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Palette, ShortcutHelp } from "@/components/palette"
import { NetPill } from "@/components/net-pill"
import { useShortcuts } from "@/lib/shortcuts"
import { NotificationBell } from "@/components/notifications"
import { Tour, useTour } from "@/components/tour"
import { ROLES, visibleModules, type Role } from "@/lib/roles"
import { Kbd } from "@/components/ui/kbd"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { applyLook, enabledModules, useConfig } from "@/lib/config"
import { useViews } from "@/lib/views"
import { EXTRA_NAV } from "@/modules/extras"
import { useModules } from "@/modules/registry"
import { useT } from "@/lib/use-t"
import { cn } from "@/lib/utils"

const ROW = "relative flex h-9 items-center gap-3 rounded-[10px] px-2.5 text-[0.8125rem] font-medium outline-none transition-[background-color,color,scale] duration-150 ease-(--ease-out) focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] [&_svg]:size-[1.125rem] [&_svg]:shrink-0 pointer-coarse:h-11 group-data-[rail=true]/side:max-lg:justify-center group-data-[rail=true]/side:max-lg:px-0"
/** Row label: hidden when the tablet rail is collapsed. */
const LBL = "min-w-0 truncate group-data-[rail=true]/side:max-lg:hidden"

/** Count pill for an EXTRA_NAV entry; its own component so the entry's hooks stay stable. */
const NavBadge = ({ use }: { use: () => number }) => { const n = use(); return n ? <span aria-label={`${n} pending`} className="num ml-auto rounded-full bg-volt px-1.5 text-xs leading-4 group-data-[rail=true]/side:max-lg:absolute group-data-[rail=true]/side:max-lg:top-0 group-data-[rail=true]/side:max-lg:right-1 group-data-[rail=true]/side:max-lg:ml-0 group-data-[rail=true]/side:max-lg:px-1 group-data-[rail=true]/side:max-lg:text-[0.625rem] font-semibold text-volt-foreground">{n}</span> : null }

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const modules = visibleModules(useConfig((s) => s.modules), useConfig((s) => s.role))
  const all = useModules()
  const owner = useConfig((s) => s.role) === "owner"
  const t = useT()
  const { pathname, search } = useLocation()
  const pinned = useViews((s) => s.views).filter((v) => v.pinned)
  const reachable = new Set(enabledModules(modules).flatMap((m) => m.screens.map((s) => s.path)))
  const item = (to: string, label: string, Icon: React.ElementType, badge?: () => number) => {
    const on = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(to + "/")
    return (
      <Link key={to} to={to} onClick={onNavigate} title={label} aria-current={on ? "page" : undefined}
        className={cn(ROW, on ? "bg-card text-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}>
        <Icon weight={on ? "fill" : "regular"} /><span className={LBL}>{label}</span>{badge && <NavBadge use={badge} />}
      </Link>)
  }
  return (
    <nav aria-label="Main" data-tour="nav" className="flex flex-col gap-5">
      <div className="flex flex-col gap-px">{item("/", "Dashboard", House)}{item("/ask", "Ask", Sparkle)}{EXTRA_NAV.filter((x) => (!x.module || modules.includes(x.module)) && (!x.owner || owner)).map((x) => item(x.to, x.label, x.icon, x.badge))}</div>
      {enabledModules(modules, all).map((m) => (
        <div key={m.id} className="flex flex-col gap-px group-data-[rail=true]/side:max-lg:border-t group-data-[rail=true]/side:max-lg:pt-3">
          <p className="label-caps px-2.5 pb-1 group-data-[rail=true]/side:max-lg:hidden">{m.name}</p>
          {m.screens.map((s) => item(s.path, t(s.label), s.icon))}
        </div>))}
      {pinned.some((v) => reachable.has(v.path)) && (
        <div className="flex flex-col gap-px group-data-[rail=true]/side:max-lg:border-t group-data-[rail=true]/side:max-lg:pt-3">
          <p className="label-caps px-2.5 pb-1 group-data-[rail=true]/side:max-lg:hidden">Views</p>
          {pinned.filter((v) => reachable.has(v.path)).map((v) => {
            const to = `${v.path}?view=${v.id}`, on = pathname + search === to
            return (
              <Link key={v.id} to={to} onClick={onNavigate} title={v.name} aria-current={on ? "page" : undefined}
                className={cn(ROW, on ? "bg-card text-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}>
                <Funnel weight={on ? "fill" : "regular"} /><span className={LBL}>{v.name}</span>
              </Link>)
          })}
        </div>)}
    </nav>
  )
}

function Sidebar({ onNavigate, onSearch, rail }: { onNavigate?: () => void; onSearch: () => void; rail?: { expanded: boolean; toggle: () => void } }) {
  const { company, theme, role, patch } = useConfig()
  const dark = document.documentElement.classList.contains("dark")
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center gap-1 pt-1 group-data-[rail=true]/side:max-lg:flex-col">
        <DropdownMenu>
          <DropdownMenuTrigger data-tour="role" aria-label={`Workspace menu, viewing as ${ROLES[role].name}`} title={company} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-1 py-1 text-left group-data-[rail=true]/side:max-lg:flex-none group-data-[rail=true]/side:max-lg:justify-center outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring">
            <LogoMark className="size-7 shrink-0" />
            <span className="min-w-0 flex-1 group-data-[rail=true]/side:max-lg:hidden"><span className="block truncate text-[0.9375rem] leading-tight font-medium">{company}</span><span className="block truncate text-xs text-muted-foreground">Viewing as {ROLES[role].name}</span></span>
            <CaretUpDown className="size-3.5 shrink-0 text-muted-foreground group-data-[rail=true]/side:max-lg:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>View as</DropdownMenuLabel>
            {(Object.keys(ROLES) as Role[]).map((id) => (
              <DropdownMenuItem key={id} onSelect={() => patch({ role: id })} className="items-start">
                <span className="flex min-w-0 flex-1 flex-col"><span className="font-medium">{ROLES[id].name}</span><span className="text-xs text-muted-foreground">{ROLES[id].hint}</span></span>
                {id === role && <Check className="mt-0.5" />}
              </DropdownMenuItem>))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => { onNavigate?.(); setTimeout(() => useTour.getState().start(), 150) }}><Path />Take the tour</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <NotificationBell />
      </div>
      <button title="Search" onClick={onSearch} className={cn(ROW, "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground lg:hidden")}><MagnifyingGlass /><span className={LBL}>Search</span></button>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1"><NavLinks onNavigate={onNavigate} /></div>
      <div className="flex flex-col gap-px">
        {role === "owner" && <Link to="/settings" onClick={onNavigate} title="Settings" className={cn(ROW, "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}><GearSix /><span className={LBL}>Settings</span></Link>}
        <Link to="/field" onClick={onNavigate} title="Field app" className={cn(ROW, "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}><DeviceMobile /><span className={LBL}>Field app</span></Link>
        <button className={cn(ROW, "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")} title={dark ? "Chalk mode" : "Graphite mode"} onClick={() => patch({ theme: dark ? "light" : "dark" })} data-theme={theme}>
          {dark ? <Sun /> : <Moon />}<span className={LBL}>{dark ? "Chalk mode" : "Graphite mode"}</span>
        </button>
        <NetPill />
        {rail && <button aria-label={rail.expanded ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={rail.expanded} title={rail.expanded ? "Collapse sidebar" : "Expand sidebar"} onClick={rail.toggle} className={cn(ROW, "hidden text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground md:flex lg:hidden")}>
          {rail.expanded ? <CaretDoubleLeft /> : <CaretDoubleRight />}<span className={LBL}>Collapse</span>
        </button>}
      </div>
    </div>
  )
}

const RAIL_KEY = "accordion-rail"
const TABS = ["/", "/today", "/ask", "/approvals"]

/** Phone-only bottom tab bar: the four most useful destinations the role can see, plus More (the full drawer). */
function TabBar({ onMore }: { onMore: () => void }) {
  const modules = visibleModules(useConfig((s) => s.modules), useConfig((s) => s.role))
  const owner = useConfig((s) => s.role) === "owner"
  const { pathname } = useLocation()
  const extra = EXTRA_NAV.filter((x) => (!x.module || modules.includes(x.module)) && (!x.owner || owner))
  type Tab = { to: string; label: string; icon: React.ElementType; badge?: () => number }
  const tabs = TABS.flatMap((to): Tab[] => {
    if (to === "/") return [{ to, label: "Home", icon: House }]
    if (to === "/ask") return [{ to, label: "Ask", icon: Sparkle }]
    const x = extra.find((e) => e.to === to)
    return x ? [{ to, label: x.label, icon: x.icon, badge: x.badge }] : []
  })
  const on = (to: string) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(to + "/"))
  const cell = "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] [&_svg]:size-6"
  return (
    <nav aria-label="Tabs" data-tour="tabs" className="fixed inset-x-0 bottom-0 z-40 flex h-(--bottom-bar) items-stretch gap-1 bg-popover px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-(--float-shadow) md:hidden">
      {tabs.map((t) => (
        <Link key={t.to} to={t.to} aria-current={on(t.to) ? "page" : undefined} className={cn(cell, on(t.to) ? "text-foreground" : "text-muted-foreground")}>
          <span className="relative"><t.icon weight={on(t.to) ? "fill" : "regular"} />{t.badge && <TabBadge use={t.badge} />}</span>
          <span className="max-w-full truncate">{t.label}</span>
        </Link>))}
      <button data-tour="nav" onClick={onMore} aria-haspopup="dialog" className={cn(cell, tabs.some((t) => on(t.to)) ? "text-muted-foreground" : "text-foreground")}>
        <DotsThree weight="bold" /><span>More</span>
      </button>
    </nav>
  )
}
const TabBadge = ({ use }: { use: () => number }) => { const n = use(); return n ? <span aria-label={`${n} pending`} className="num absolute -top-1 left-3.5 min-w-4 rounded-full bg-volt px-1 text-center text-[0.625rem] leading-4 font-semibold text-volt-foreground">{n}</span> : null }

/** Name of the screen or module the route is in, for the phone top bar (the page itself carries the title). */
function useContext() {
  const { pathname } = useLocation()
  const all = useModules()
  if (pathname === "/") return "Dashboard"
  if (pathname === "/ask") return "Ask"
  const hit = all.find((m) => m.screens.some((s) => pathname === s.path || pathname.startsWith(s.path + "/")))
  return hit?.name ?? EXTRA_NAV.find((x) => pathname === x.to || pathname.startsWith(x.to + "/"))?.label ?? (pathname.startsWith("/settings") ? "Settings" : "")
}

export function Shell() {
  const [palette, setPalette] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [expanded, setExpanded] = useState(() => { try { return localStorage.getItem(RAIL_KEY) === "1" } catch { return false } })
  const toggleRail = () => setExpanded((e) => { try { localStorage.setItem(RAIL_KEY, e ? "0" : "1") } catch { /* private mode */ } return !e })
  const { pathname } = useLocation()
  const where = useContext()
  const company = useConfig((s) => s.company)
  useShortcuts()
  useHotkeys("mod+k", (e) => { e.preventDefault(); setPalette((o) => !o) }, { enableOnFormTags: true })
  useEffect(() => { document.getElementById("main")?.scrollTo(0, 0) }, [pathname])
  // keep the sidebar's sun/moon label in step with the theme
  const theme = useConfig((s) => s.theme)
  useEffect(applyLook, [theme])
  const search = () => setPalette(true)
  return (
    <div className="flex h-dvh bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3">Skip to content</a>
      {/* md to lg: a 64px icon rail (or the full sidebar, pushed, once expanded); lg and up: the full sidebar */}
      <aside data-rail={!expanded} className={cn("group/side hidden shrink-0 bg-sidebar md:block lg:w-60", expanded ? "md:w-60" : "md:w-16")}><Sidebar onSearch={search} rail={{ expanded, toggle: toggleRail }} /></aside>
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" showCloseButton={false} className="w-72 max-w-[85vw] bg-sidebar p-0 sm:w-64"><SheetTitle className="sr-only">Navigation</SheetTitle><div className="group/side min-h-0 flex-1"><Sidebar onSearch={() => { setDrawer(false); search() }} onNavigate={() => setDrawer(false)} /></div></SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 md:hidden">
          <Button variant="outline" size="icon" aria-label="Open menu" onClick={() => setDrawer(true)}><List /></Button>
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium" title={company}>{where || company}</p>
          <Button variant="outline" size="icon" aria-label="Search" data-tour="search" onClick={search}><MagnifyingGlass /></Button>
          <NotificationBell side="bottom" align="end" className="pointer-coarse:size-11 size-9 border border-input" />
        </div>
        <main id="main" className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><Suspense fallback={<div role="status" aria-label="Loading" className="p-7"><div className="h-8 w-48 animate-pulse rounded-full bg-muted" /></div>}><Outlet /></Suspense></main>
      </div>
      <TabBar onMore={() => setDrawer(true)} />
      <button data-tour="search" onClick={search} className="fixed right-6 bottom-6 z-30 hidden h-10 items-center gap-2 rounded-full bg-popover px-4 text-[0.8125rem] text-muted-foreground shadow-(--float-shadow) outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:flex">
        <MagnifyingGlass className="size-4" />Search <Kbd>Ctrl K</Kbd>
      </button>
      <Palette open={palette} setOpen={setPalette} />
      <ShortcutHelp />
      <Tour />
    </div>
  )
}
