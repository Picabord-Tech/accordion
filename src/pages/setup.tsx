import { useState } from "react"
import { useNavigate } from "react-router"
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react"
import { LogoMark } from "@/components/logo"
import { LookPicker, ModulePicker } from "@/components/pickers"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PRESETS, useConfig, widgetsFor } from "@/lib/config"
import { INDUSTRIES, TERMS, tpl, type Industry } from "@/lib/terms"
import { TEMPLATES, WIDGETS, type TemplateId } from "@/modules/widgets"
import { cn } from "@/lib/utils"

const STEPS = ["Your company", "Modules", "Look", "Dashboard"]

export function Setup() {
  const { company, industry, modules, patch, setIndustry, finish } = useConfig()
  const [step, setStep] = useState(0)
  const [tplId, setTpl] = useState<TemplateId>(PRESETS[industry].template)
  const nav = useNavigate()
  const T = TERMS[industry]
  const last = step === STEPS.length - 1
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:py-8">
      <header className="flex items-center gap-3"><LogoMark /><span className="text-lg font-medium tracking-tight">Accordion</span>
        <ol className="ml-auto flex items-center gap-1.5 sm:gap-2" aria-label="Setup progress">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={cn("h-1.5 w-7 rounded-full sm:w-8", i <= step ? "bg-volt" : "bg-foreground/12")}><span className="sr-only">{s}</span></li>)}</ol>
      </header>
      <div className="flex-1 py-6 sm:py-10">
        <p className="label-caps">Step {step + 1} of {STEPS.length}</p>
        <h1 className="mt-1 mb-6 font-(family-name:--font-display) text-2xl font-semibold sm:text-3xl tracking-[-0.035em]">{["Set up your workspace", "Pick your building blocks", "Make it yours", "Lay out your dashboard"][step]}</h1>

        {step === 0 && (
          <div className="flex flex-col gap-6">
            <label className="flex flex-col gap-2 text-sm font-medium">Company name<Input value={company} onChange={(e) => patch({ company: e.target.value })} className="sm:max-w-sm" /></label>
            <div>
              <p className="mb-2 text-sm font-medium">What kind of business?</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {INDUSTRIES.map((i) => (
                  <button key={i.id} disabled={i.soon} aria-pressed={industry === i.id} onClick={() => { setIndustry(i.id as Industry); setTpl(PRESETS[i.id as Industry].template) }}
                    className={cn("flex flex-col gap-1 rounded-[16px] bg-card p-4 text-left transition-[background-color,scale] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:active:scale-[0.985] disabled:opacity-55", industry === i.id && "ring-2 ring-volt")}>
                    <span className="flex items-center gap-2 text-sm font-medium">{i.name}{i.soon && <Badge tone="grey">Soon</Badge>}</span>
                    <span className="text-[0.8125rem] text-muted-foreground">{i.blurb}</span>
                  </button>))}
              </div>
            </div>
            <p className="rounded-[16px] bg-muted p-4 text-sm text-muted-foreground">Your workspace will say <b className="text-foreground">{T.customer[1]}</b>, <b className="text-foreground">{T.deal[1]}</b>, <b className="text-foreground">{T.product[1]}</b> and <b className="text-foreground">{T.project[1]}</b>.</p>
          </div>)}
        {step === 1 && <ModulePicker />}
        {step === 2 && <LookPicker />}
        {step === 3 && (
          <div className="flex flex-col gap-3">
            {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
              <button key={id} aria-pressed={tplId === id} onClick={() => setTpl(id)} className={cn("rounded-[16px] bg-card p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", tplId === id && "ring-2 ring-volt")}>
                <p className="text-sm font-medium">{TEMPLATES[id].name}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{TEMPLATES[id].blurb}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{widgetsFor(id, modules).map((w) => <Badge key={w} tone="grey">{tpl(WIDGETS[w].title, industry)}</Badge>)}</div>
              </button>))}
            <p className="text-[0.8125rem] text-muted-foreground">You can add, remove and reorder widgets any time with Edit layout.</p>
          </div>)}
      </div>
      <footer className="sticky bottom-0 z-10 -mx-5 flex items-center justify-between bg-background/90 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <Button variant="ghost" className="max-sm:h-12" disabled={!step} onClick={() => setStep(step - 1)}><ArrowLeft />Back</Button>
        <Button size="lg" className="max-sm:ml-3 max-sm:h-12 max-sm:flex-1" disabled={!company.trim() || !modules.length} onClick={() => { if (last) { finish(tplId); nav("/") } else setStep(step + 1) }}>{last ? "Open my workspace" : "Continue"}<ArrowRight /></Button>
      </footer>
    </main>
  )
}
