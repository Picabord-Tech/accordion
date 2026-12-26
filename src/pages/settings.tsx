import { useNavigate } from "react-router"
import { LookPicker, ModulePicker } from "@/components/pickers"
import { Page, Slab } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useTour } from "@/components/tour"
import { useConfig } from "@/lib/config"
import { Switch } from "@/components/ui/switch"
import { CURRENCIES, money, type Currency } from "@/lib/format"
import { INDUSTRIES, TERMS, type Industry } from "@/lib/terms"
import { resetDemo } from "@/lib/shortcuts"
import { Developers } from "@/components/developers"
import { useOnline } from "@/lib/net"
import { cn } from "@/lib/utils"
import { DataPanel, LeavePanel } from "@/components/data-panel"
import { PlanPanel } from "@/components/plan-panel"

export function Settings() {
  const { company, industry, patch, currency, taxName, taxRate, taxInclusive } = useConfig()
  const nav = useNavigate()
  const online = useOnline()
  return (
    <Page title="Settings" crumbs={[{ label: company }]}>
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <Slab title="Workspace" sub="The vocabulary follows your industry: each label below updates everywhere.">
          <label className="mb-4 flex flex-col gap-2 text-sm font-medium">Company name<Input value={company} onChange={(e) => patch({ company: e.target.value })} className="sm:max-w-sm" /></label>
          <p className="label-caps mb-2">Terminology</p>
          <div className="flex flex-wrap gap-2">
            {INDUSTRIES.filter((i) => !i.soon).map((i) => (
              <button key={i.id} aria-pressed={industry === i.id} onClick={() => patch({ industry: i.id as Industry })}
                className={cn("h-9 rounded-full px-4 text-[0.8125rem] font-medium pointer-coarse:h-11", industry === i.id ? "bg-foreground text-background" : "bg-muted hover:bg-accent")}>{i.name}</button>))}
          </div>
          <p className="mt-3 text-[0.8125rem] text-muted-foreground">Now reading: {Object.values(TERMS[industry]).map((t) => t[1]).join(", ")}.</p>
        </Slab>
        <Slab title="Modules" sub="Turn blocks on or off. The sidebar, dashboard and search follow."><ModulePicker /></Slab>
        <PlanPanel />
        <Slab title="Currency & tax" sub="Seed amounts are in USD. Other currencies use fixed demo rates, not live market rates.">
          <p className="label-caps mb-2">Base currency</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
              <button key={c} aria-pressed={currency === c} onClick={() => patch({ currency: c })}
                className={cn("h-9 rounded-full px-4 text-[0.8125rem] font-medium pointer-coarse:h-11", currency === c ? "bg-foreground text-background" : "bg-muted hover:bg-accent")}>{c}</button>))}
          </div>
          <p className="mb-4 text-[0.8125rem] text-muted-foreground">Demo rate: 1 USD = {CURRENCIES[currency]} {currency}. Example: {money(1000)}.</p>
          <p className="label-caps mb-2">Tax</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {["VAT", "GST", "Sales tax"].map((n) => (
              <button key={n} aria-pressed={taxName === n} onClick={() => patch({ taxName: n })}
                className={cn("h-9 rounded-full px-4 text-[0.8125rem] font-medium pointer-coarse:h-11", taxName === n ? "bg-foreground text-background" : "bg-muted hover:bg-accent")}>{n}</button>))}
          </div>
          <label className="mb-4 flex flex-col gap-2 text-sm font-medium">{taxName} rate (%)
            <Input type="number" min={0} max={25} step={0.5} value={taxRate} className="max-w-32"
              onChange={(e) => patch({ taxRate: Math.min(25, Math.max(0, Number(e.target.value) || 0)) })} /></label>
          <label className="flex items-center gap-3 text-sm font-medium"><Switch checked={taxInclusive} onCheckedChange={(v) => patch({ taxInclusive: v })} />Prices include {taxName}</label>
        </Slab>
        <Slab title="Look"><LookPicker /></Slab>
        <Slab title="Works offline" sub="Install Accordion from your browser's address bar and it opens without a connection.">
          <p className="text-[0.8125rem] text-muted-foreground">Every change is already saved in this browser, so editing keeps working offline. You are {online ? "online" : "offline"} right now.</p>
        </Slab>
        <Slab title="Developers" sub="Demo only: webhooks, API keys and API examples. Nothing here makes a network call."><Developers /></Slab>
        <DataPanel />
        <LeavePanel />
        <Slab title="Demo">
          <div className="mb-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => useTour.getState().start()}>Take the tour</Button>
            <Button variant="outline" onClick={() => nav("/field")}>Field app</Button>
            <Button variant="outline" onClick={() => nav("/builder")}>Module builder</Button>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">Clear your choices and run the setup wizard again.</p>
          <Button variant="destructive" onClick={resetDemo}>Reset demo</Button>
        </Slab>
      </div>
    </Page>
  )
}
