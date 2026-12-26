import { useEffect, useRef, useState } from "react"
import { Check, PushPin, Sparkle } from "@phosphor-icons/react"
import { GenView } from "@/components/gen-view"
import { Page, Slab } from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useConfig } from "@/lib/config"
import { GenSpec, PHRASES, resolve, type Gen, type Phrase } from "@/lib/genui"
import { usePins } from "@/lib/pins"
import { visibleModules } from "@/lib/roles"
import { useT } from "@/lib/use-t"
import { getModules } from "@/modules/registry"
import { toast } from "sonner"

const STEPS = ["Reading your question", "Choosing components", "Building the screen"]

export function Ask() {
  const t = useT()
  const enabled = visibleModules(useConfig((s) => s.modules), useConfig((s) => s.role))
  const [q, setQ] = useState("")
  const [step, setStep] = useState(-1)
  const [res, setRes] = useState<{ spec?: Gen; blocked?: Phrase; miss?: boolean; asked: string } | null>(null)
  const [json, setJson] = useState(false)
  const { pin, pins } = usePins()
  const timer = useRef<number[]>([])
  useEffect(() => () => timer.current.forEach(clearTimeout), [])

  const run = (text: string) => {
    if (!text.trim() || (step >= 0 && step < STEPS.length)) return
    setQ(text); setRes(null); setJson(false); setStep(0)
    timer.current = [1, 2, 3].map((n) => window.setTimeout(() => {
      if (n < 3) return setStep(n)
      const r = resolve(text, enabled)
      // the same check a real model's output would go through
      const ok = r.phrase ? GenSpec.safeParse(r.phrase.spec) : null
      setRes(ok?.success ? { spec: ok.data, asked: text } : r.blocked ? { blocked: r.blocked, asked: text } : { miss: true, asked: text })
      setStep(-1)
    }, n * 380))
  }
  const available = PHRASES.filter((p) => p.needs.every((m) => enabled.includes(m)))
  const pinned = res?.spec && pins.some((p) => p.spec.title === res.spec!.title)
  const missing = res?.blocked && getModules().filter((m) => res.blocked!.needs.includes(m.id) && !enabled.includes(m.id)).map((m) => m.name).join(", ")

  return (
    <Page title="Ask" crumbs={[{ label: "Accordion" }]}>
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <Slab>
          <form onSubmit={(e) => { e.preventDefault(); run(q) }} className="flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="ask-q">Ask a question about your business</label>
            <Input id="ask-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try: which projects are over budget?" className="h-11 flex-1 text-[0.9375rem]" autoFocus={!matchMedia("(pointer: coarse)").matches} />
            <Button type="submit" size="lg" className="max-sm:w-full" disabled={!q.trim() || (step >= 0)}><Sparkle weight="fill" />Generate</Button>
          </form>
          <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Example questions">
            {available.map((p) => (
              <button key={p.text} onClick={() => run(t(p.text))} className="h-8 shrink-0 rounded-full bg-muted px-3 text-[0.8125rem] font-medium transition-colors hover:bg-accent pointer-coarse:h-10 sm:shrink">{t(p.text)}</button>))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Demo: questions are matched to prepared answers, not sent to a model. The screens it builds are real components over your live data.</p>
        </Slab>

        <div aria-live="polite">
          {step >= 0 && (
            <Slab><ol className="flex flex-col gap-2 text-sm">{STEPS.map((s, i) => (
              <li key={s} className={i > step ? "text-muted-foreground/50" : i < step ? "text-muted-foreground" : "font-medium"}>
                {i < step ? <Check className="mr-2 inline size-4 text-success" /> : <span className="mr-2 inline-block size-4 align-middle" />}{s}{i === step && "…"}</li>))}</ol></Slab>)}
          {res?.miss && <Slab title="I only know a few questions in this demo"><p className="text-sm text-muted-foreground">I couldn't match “{res.asked}”. Pick one of the examples above, or rephrase with words like overdue, stock, pipeline, tickets or budget.</p></Slab>}
          {res?.blocked && <Slab title={`That needs ${missing}`}><p className="text-sm text-muted-foreground">“{t(res.blocked.text)}” reads from a module that is switched off. Turn it on in Settings, then ask again.</p></Slab>}
        </div>

        {res?.spec && (
          <>
            <div className="flex flex-wrap items-start gap-3 max-sm:[&>[data-slot=button]]:flex-1">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <h2 className="font-(family-name:--font-display) text-2xl font-semibold tracking-[-0.03em]">{t(res.spec.title)}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t(res.spec.summary)}</p>
              </div>
              <Badge tone="violet"><Sparkle weight="fill" />{res.spec.blocks.some((b) => b.type === "proposals") ? "Suggested by rules" : "Generated"}</Badge>
              <Button variant={pinned ? "secondary" : "outline"} disabled={!!pinned} onClick={() => { pin(res.spec!); toast.success("Pinned to your dashboard") }}><PushPin weight={pinned ? "fill" : "regular"} />{pinned ? "Pinned" : "Pin to dashboard"}</Button>
              <Button variant="ghost" aria-expanded={json} onClick={() => setJson(!json)}>{json ? "Hide spec" : "View spec"}</Button>
            </div>
            {json && <pre tabIndex={0} className="max-h-80 max-w-full overflow-auto overscroll-contain rounded-[16px] bg-muted p-4 text-xs"><code>{JSON.stringify(res.spec, null, 2)}</code></pre>}
            <GenView spec={res.spec} />
          </>
        )}
      </div>
    </Page>
  )
}
