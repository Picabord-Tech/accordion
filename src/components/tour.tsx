import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboard } from "react"
import { useLocation, useNavigate } from "react-router"
import { create } from "zustand"
import { X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { PRESETS, useConfig, widgetsFor } from "@/lib/config"
import { visibleModules } from "@/lib/roles"
import type { Industry } from "@/lib/terms"
import { cn } from "@/lib/utils"
import { getAllScreens } from "@/modules/registry"

export const useTour = create<{ active: boolean; start: () => void; stop: () => void }>((set) => ({
  active: false,
  start: () => set({ active: true }),
  stop: () => { useConfig.getState().patch({ toured: true }); set({ active: false }) },
}))

const PAD = 8, GAP = 20, M = 12
const FLOAT = "bg-popover text-popover-foreground shadow-[0_0_0_1px_var(--float-edge),var(--float-shadow)]"

interface Step { title: string; body: string; target?: string; route?: () => string | undefined; industry?: boolean }

const STEPS: Step[] = [
  { title: "Welcome to your workspace", body: "A quick look at the six things worth knowing. Use the arrow keys, or Esc to leave at any time." },
  { title: "Modules live in the sidebar", body: "Each enabled module gets a group of screens. Turn modules on or off in Settings and this list follows.", target: '[data-tour="nav"]', route: () => "/" },
  { title: "Make the dashboard yours", body: "Edit layout lets you add, reorder and remove widgets.", target: '[data-tour="edit-layout"]', route: () => "/" },
  { title: "Jump anywhere", body: "Press Ctrl K (or Cmd K) to search every screen you can see.", target: '[data-tour="search"]' },
  { title: "Create from any list", body: "Each list has its main action in the top right, such as New or Add.", target: "main [data-slot=button][data-variant=default]",
    route: () => getAllScreens().find((s) => s.list?.cta && visibleModules(useConfig.getState().modules, useConfig.getState().role).includes(s.mod))?.path },
  { title: "View as a role", body: "Owner, Finance, Sales or Operations: each role sees only its own modules. Try one from this menu.", target: '[data-tour="role"]', route: () => "/" },
  { title: "Change your industry live", body: "Words, modules and widgets follow the industry. Switch and watch the sidebar and dashboard change behind this card.", target: '[data-tour="nav"]', route: () => "/", industry: true },
  { title: "You are set", body: "Reopen this tour any time from the workspace menu or Settings." },
]

function useTarget(selector?: string) {
  const [st, setSt] = useState<{ sel?: string; rect: DOMRect | null; missing: boolean }>({ rect: null, missing: false })
  useEffect(() => {
    if (!selector) return
    let raf = 0, scrolled = false, last = ""
    const t0 = performance.now()
    const tick = () => {
      const el = [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.getClientRects().length > 0)
      const rect = el?.getBoundingClientRect() ?? null
      const missing = !el && performance.now() - t0 > 1500
      const key = rect ? `${rect.x | 0},${rect.y | 0},${rect.width | 0},${rect.height | 0}` : missing ? "m" : "-"
      if (key !== last) { last = key; setSt({ sel: selector, rect, missing }) }
      if (el && !scrolled) { scrolled = true; el.scrollIntoView({ block: innerWidth < 640 ? "center" : "nearest", behavior: "auto" }) }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [selector])
  return st
}

function place(r: DOMRect, w: number, h: number, vw: number, vh: number): CSSProperties {
  const cx = Math.min(Math.max(M, r.left + r.width / 2 - w / 2), vw - w - M)
  const cy = Math.min(Math.max(M, r.top + r.height / 2 - h / 2), vh - h - M)
  if (r.bottom + GAP + h <= vh - M) return { left: cx, top: r.bottom + GAP }
  if (r.right + GAP + w <= vw - M) return { left: r.right + GAP, top: cy }
  if (r.top - GAP - h >= M) return { left: cx, top: r.top - GAP - h }
  if (r.left - GAP - w >= M) return { left: r.left - GAP - w, top: cy }
  return { left: cx, top: vh - h - 24 }
}

function Coach() {
  const [i, setI] = useState(0)
  const coarse = matchMedia("(pointer: coarse)").matches
  const step = { ...STEPS[i], body: coarse ? STEPS[i].body.replace("Press Ctrl K (or Cmd K) to search", "Tap the search button to search") : STEPS[i].body }, last = i === STEPS.length - 1
  const nav = useNavigate()
  const card = useRef<HTMLDivElement>(null)
  const snap = useRef<{ industry: Industry; modules: string[]; widgets: string[] } | null>(null)
  const industry = useConfig((s) => s.industry)
  const titleId = useId(), bodyId = useId()
  const [vp, setVp] = useState({ w: innerWidth, h: innerHeight })
  const [size, setSize] = useState({ w: 340, h: 230 })
  const found = useTarget(step.target)
  const stop = useTour((s) => s.stop)

  // leaving the tour with the demo industry applied keeps it; "Switch back" is the way home
  useEffect(() => { const f = () => setVp({ w: innerWidth, h: innerHeight }); addEventListener("resize", f); return () => removeEventListener("resize", f) }, [])
  useEffect(() => { const to = step.route?.(); if (to) nav(to) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  const ready = !step.target || (found.sel === step.target && (!!found.rect || found.missing))
  useEffect(() => { if (ready) { const t = setTimeout(() => card.current?.focus({ preventScroll: true }), 100); return () => clearTimeout(t) } }, [i, ready])
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") stop() }
    addEventListener("keydown", k)
    return () => removeEventListener("keydown", k)
  }, [stop])

  const next = () => (last ? stop() : setI(i + 1))
  const back = () => i > 0 && setI(i - 1)
  const onKey = (e: ReactKeyboard) => {
    if (e.key === "ArrowRight") next()
    else if (e.key === "ArrowLeft") back()
    else if (e.key === "Tab") { // keep focus inside the card
      const f = [...card.current!.querySelectorAll<HTMLElement>("button:not([disabled])")]
      const at = f.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && at <= 0) { e.preventDefault(); f.at(-1)?.focus() } else if (!e.shiftKey && at === f.length - 1) { e.preventDefault(); f[0]?.focus() }
    }
  }
  const swap = () => {
    const c = useConfig.getState()
    if (!snap.current) snap.current = { industry: c.industry, modules: c.modules, widgets: c.widgets }
    const to: Industry = c.industry === "manufacturing" ? "saas" : "manufacturing"
    c.setIndustry(to)
    c.patch({ widgets: widgetsFor(PRESETS[to].template, PRESETS[to].modules) })
  }
  const restore = () => { if (snap.current) { useConfig.getState().patch(snap.current); snap.current = null } }

  const w = Math.min(340, vp.w - 2 * M)
  const rect = step.target && found.sel === step.target ? found.rect : null
  const sheet = vp.w < 640
  // phones: a sheet docked to the bottom, or to the top when the highlighted thing sits in the lower half
  const pos: CSSProperties = sheet ? (rect && rect.top > vp.h / 2 ? { left: M, right: M, top: "max(0.75rem, env(safe-area-inset-top))" } : { left: M, right: M, bottom: "max(0.75rem, env(safe-area-inset-bottom))" })
    : rect ? place(rect, w, size.h, vp.w, vp.h) : { left: (vp.w - w) / 2, top: step.target ? vp.h - size.h - 24 : (vp.h - size.h) / 2 }
  const swapped = !!snap.current
  return (
    <>
      {rect ? (
        <div aria-hidden className="pointer-events-none fixed z-[100] rounded-2xl ring-2 ring-primary shadow-[0_0_0_9999px_var(--scrim)] motion-safe:transition-[left,top,width,height] motion-safe:duration-200"
          style={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + 2 * PAD, height: rect.height + 2 * PAD }} />
      ) : <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] bg-(--scrim)" />}
      <div className="sr-only" aria-live="polite">{`Step ${i + 1} of ${STEPS.length}: ${step.title}. ${step.body}`}</div>
      <div ref={card} role="dialog" aria-label="Product tour" aria-labelledby={titleId} aria-describedby={bodyId} tabIndex={-1} onKeyDown={onKey}
        className={cn("fixed z-[101] max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl p-4 outline-none", FLOAT)} style={{ ...pos, ...(sheet ? {} : { width: w }), visibility: ready ? "visible" : "hidden" }}>
        <div className="mb-2.5 flex items-center gap-1">
          {STEPS.map((_, n) => <span key={n} aria-hidden className={cn("h-1 rounded-full", n === i ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30")} />)}
          <button onClick={stop} aria-label="Skip tour (Esc)" className="ml-auto grid size-6 place-items-center rounded-full pointer-coarse:size-11 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><X className="size-3.5" /></button>
        </div>
        <h2 id={titleId} className="text-base font-medium tracking-[-0.01em]">{step.title}</h2>
        <p id={bodyId} className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
        {step.industry && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" className="pointer-coarse:h-11" onClick={swap}>{swapped ? "Switch again" : `Switch to ${industry === "manufacturing" ? "SaaS" : "Manufacturing"}`}</Button>
            {swapped && <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={restore}>Switch back</Button>}
          </div>)}
        <div className="mt-4 flex items-center gap-2">
          {i > 0 && <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={back}>Back</Button>}
          {!last && <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={stop}>Skip</Button>}
          <Button size="sm" onClick={next} className="ml-auto pointer-coarse:h-11 pointer-coarse:px-6">{last ? "Done" : "Next"}</Button>
        </div>
      </div>
    </>
  )
}

/** Mount once inside the router and the shell. Offers the tour once on the first dashboard visit after setup. */
export function Tour() {
  const active = useTour((s) => s.active)
  const toured = useConfig((s) => s.toured)
  const { pathname } = useLocation()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (toured || pathname !== "/") return
    const t = setTimeout(() => setShow(true), 1200)
    return () => clearTimeout(t)
  }, [toured, pathname])
  if (active) return <Coach />
  if (!show || toured) return null
  return (
    <div role="region" aria-label="Tour offer" className={cn("fixed right-6 bottom-20 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-4 max-sm:right-4 max-sm:bottom-[calc(var(--bottom-bar,0px)+env(safe-area-inset-bottom)+0.75rem)] max-sm:left-4 max-sm:w-auto", FLOAT)}>
      <p className="text-sm font-medium">New here?</p>
      <p className="mt-1 text-sm text-muted-foreground">A one-minute tour shows where things are, and lets you change industry live.</p>
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" className="pointer-coarse:h-11" onClick={() => { useTour.getState().start() }}>Take the tour</Button>
        <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={() => useConfig.getState().patch({ toured: true })}>Not now</Button>
      </div>
    </div>
  )
}
