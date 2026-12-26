import { Check } from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { ACCENTS, useConfig, type Accent, type Theme } from "@/lib/config"
import { SCALES, useDisplay } from "@/lib/display"
import { useT } from "@/lib/use-t"
import { useModules } from "@/modules/registry"
import { cn } from "@/lib/utils"
import { money } from "@/lib/format"
import { priceOf, totalOf } from "@/lib/pricing"
import { useSeats } from "@/components/plan-panel"

const card = "flex items-start gap-3 rounded-[16px] bg-card p-4 text-left transition-[background-color,scale] duration-150 ease-(--ease-out) outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985]"

export function ModulePicker() {
  const { modules, toggleModule } = useConfig()
  const t = useT()
  const MODULES = useModules()
  const seats = useSeats()
  const groups = [["core", "Core"], ["optional", "Optional blocks"], ["pack", "Industry packs"]] as const
  return (
    <div className="flex flex-col gap-6">
      {groups.map(([kind, label]) => (
        <div key={kind}>
          <p className="label-caps mb-2">{label}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {MODULES.filter((m) => m.kind === kind).map((m) => {
              const on = modules.includes(m.id)
              return (
                <button key={m.id} aria-pressed={on} onClick={() => toggleModule(m.id)} className={cn(card, on ? "ring-2 ring-volt" : "hover:bg-[color-mix(in_srgb,var(--card),var(--foreground)_3%)]")}>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", on ? "bg-volt text-volt-foreground" : "bg-muted")}><m.icon className="size-5" weight={on ? "fill" : "regular"} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{m.name}</span>
                    <span className="block text-[0.8125rem] text-muted-foreground">{t(m.blurb)}</span>
                    <span className="num mt-1 block text-xs text-muted-foreground">{on ? "-" : "+"}{money(priceOf(m, seats).monthly)}/mo</span>
                  </span>
                  {on ? <Badge tone="blue"><Check />On</Badge> : <Badge tone="grey">Off</Badge>}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <p className="text-sm text-muted-foreground" aria-live="polite">Estimated total: <span className="num font-medium text-foreground">{money(totalOf(MODULES.filter((m) => modules.includes(m.id)), seats))}/mo</span> for {modules.length} modules and {seats} seats. Demo prices.</p>
    </div>
  )
}

const seg = (on: boolean) => cn("h-9 rounded-full px-4 text-[0.8125rem] pointer-coarse:h-11 pointer-coarse:px-5 font-medium transition-colors", on ? "bg-foreground text-background" : "bg-muted hover:bg-accent")

export function LookPicker() {
  const { theme, accent, patch } = useConfig()
  const { scale, setScale } = useDisplay()
  return (
    <div className="flex flex-col gap-6">
      <div><p className="label-caps mb-2">Theme</p>
        <div className="flex flex-wrap gap-2 pointer-coarse:gap-2.5">{(["light", "dark", "system"] as Theme[]).map((x) => <button key={x} aria-pressed={theme === x} onClick={() => patch({ theme: x })} className={cn(seg(theme === x), "capitalize")}>{x === "light" ? "Chalk" : x === "dark" ? "Graphite" : "Match device"}</button>)}</div></div>
      <div><p className="label-caps mb-2">Accent</p>
        <div className="flex flex-wrap gap-2 pointer-coarse:gap-2.5">{(Object.keys(ACCENTS) as Accent[]).map((a) => (
          <button key={a} aria-pressed={accent === a} onClick={() => patch({ accent: a })} className={cn(seg(accent === a), "flex items-center gap-2")}>
            <span className="size-3 rounded-full" style={{ background: ACCENTS[a].light }} />{ACCENTS[a].label}</button>))}</div></div>
      <div><p className="label-caps mb-2">Interface size</p>
        <div className="flex flex-wrap gap-2 pointer-coarse:gap-2.5">{SCALES.map((s) => <button key={s.value} aria-pressed={scale === s.value} onClick={() => setScale(s.value)} className={seg(scale === s.value)}>{s.label}</button>)}</div></div>
    </div>
  )
}
