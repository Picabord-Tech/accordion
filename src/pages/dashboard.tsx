import { useState } from "react"
import { ArrowDown, ArrowUp, Check, Plus, X } from "@/components/icons"
import { Page, Slab } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger, DrawerClose } from "@/components/ui/drawer"
import { useConfig } from "@/lib/config"
import { visibleModules } from "@/lib/roles"
import { WIDGETS } from "@/modules/widgets"
import { useData } from "@/lib/data"
import { GenView } from "@/components/gen-view"
import { usePins } from "@/lib/pins"
import { useT } from "@/lib/use-t"
import { cn } from "@/lib/utils"
import { PencilSimple } from "@phosphor-icons/react"

const SPAN = { 1: "", 2: "xl:col-span-2", 4: "md:col-span-2 xl:col-span-4" }

export function Dashboard() {
  const { widgets, modules: enabled, role, company, patch } = useConfig()
  const modules = visibleModules(enabled, role)
  const [edit, setEdit] = useState(false)
  const t = useT()
  const { pins, unpin } = usePins()
  const D = useData((u) => u.rows)
  const shown = widgets.filter((w) => WIDGETS[w]?.needs.every((m) => modules.includes(m)))
  const available = Object.keys(WIDGETS).filter((id) => !shown.includes(id) && WIDGETS[id].needs.every((m) => modules.includes(m)))
  const move = (i: number, d: number) => { const n = [...shown]; [n[i], n[i + d]] = [n[i + d], n[i]]; patch({ widgets: n }) }
  return (
    <Page title="Dashboard" crumbs={[{ label: company }]}
      actions={<>
        {edit && !!available.length && (
          <Drawer>
            <DrawerTrigger asChild><Button variant="outline"><Plus />Add widget</Button></DrawerTrigger>
            <DrawerContent>
              <DrawerHeader><DrawerTitle>Add widget</DrawerTitle></DrawerHeader>
              <ul className="flex max-h-[60dvh] flex-col overflow-y-auto px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {available.map((id) => <li key={id}><DrawerClose asChild><button type="button" className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm hover:bg-muted" onClick={() => patch({ widgets: [...shown, id] })}>{t(WIDGETS[id].title)}</button></DrawerClose></li>)}
              </ul>
            </DrawerContent>
          </Drawer>)}
        <Button data-tour="edit-layout" variant={edit ? "default" : "outline"} onClick={() => setEdit(!edit)}>{edit ? <><Check />Done</> : <><PencilSimple />Edit layout</>}</Button>
      </>}>
      {!shown.length && <Slab><p className="py-8 text-center text-muted-foreground">No widgets yet. Choose Edit layout, then Add widget.</p></Slab>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {shown.map((id, i) => {
          const w = WIDGETS[id]
          // KPI rows are bare tiles; the rest sit on a slab.
          const body = w.render(t, D)
          return (
            <div key={id} className={cn("relative min-w-0", SPAN[w.span], edit && "rounded-[20px] outline-2 outline-dashed outline-volt/50 outline-offset-2")}>
              {edit && (
                <div className={cn("z-10 mb-2 ml-auto flex w-fit gap-1 rounded-full bg-popover p-1 shadow-(--float-shadow)", w.span !== 4 && "sm:absolute sm:top-2 sm:right-2 sm:mb-0")}>
                  <Button size="icon-sm" variant="ghost" className="pointer-coarse:size-11" aria-label="Move earlier" disabled={!i} onClick={() => move(i, -1)}><ArrowUp /></Button>
                  <Button size="icon-sm" variant="ghost" className="pointer-coarse:size-11" aria-label="Move later" disabled={i === shown.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                  <Button size="icon-sm" variant="ghost" className="pointer-coarse:size-11" aria-label={`Remove ${t(w.title)}`} onClick={() => patch({ widgets: shown.filter((x) => x !== id) })}><X /></Button>
                </div>)}
              {w.span === 4 ? body : <Slab title={t(w.title)} className="h-full">{body}</Slab>}
            </div>)
        })}
      </div>
      {!!pins.length && (
        <section aria-label="Pinned answers" className="mt-6 flex flex-col gap-6">
          <p className="label-caps">Pinned from Ask</p>
          {pins.map((p) => (
            <div key={p.id} className="flex flex-col gap-3">
              <div className="flex items-center gap-2"><h2 className="text-base font-medium">{t(p.spec.title)}</h2>
                <Button size="icon-xs" variant="ghost" className="ml-auto" aria-label={`Unpin ${t(p.spec.title)}`} onClick={() => unpin(p.id)}><X /></Button></div>
              <GenView spec={p.spec} />
            </div>))}
        </section>)}
    </Page>
  )
}
