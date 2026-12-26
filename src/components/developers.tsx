import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Check, Copy, Eye, EyeSlash, PaperPlaneTilt, Plus, Trash } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EVENTS, apiReference, mask, secretOf, sendTest, useDev, type Hook } from "@/lib/developers"
import { useData } from "@/lib/data"
import { cn } from "@/lib/utils"

const copy = (text: string, what: string) => navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied`), () => toast.error("Copy was blocked by the browser"))
const CopyBtn = ({ text, what }: { text: string; what: string }) => <Button size="icon-sm" variant="ghost" aria-label={`Copy ${what}`} onClick={() => copy(text, what)}><Copy /></Button>

function HookCard({ h }: { h: Hook }) {
  const { toggleHook, removeHook, log } = useDev()
  const [show, setShow] = useState(false)
  const [ev, setEv] = useState(h.events[0])
  const cancel = useRef<() => void>(() => {})
  useEffect(() => () => cancel.current(), [])
  const mine = log.filter((d) => d.hook === h.id).slice(0, 4)
  const secret = secretOf(h.id)
  return (
    <li className="rounded-[16px] bg-muted/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="num min-w-0 flex-1 truncate text-[0.8125rem] font-medium">{h.url}</p>
        <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={h.active} onCheckedChange={() => toggleHook(h.id)} aria-label={`${h.url} active`} />{h.active ? "Active" : "Paused"}</label>
        <Button size="icon-sm" variant="ghost" aria-label={`Delete ${h.url}`} onClick={() => removeHook(h.id)}><Trash /></Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">{h.events.map((e) => <Badge key={e} tone="blue" look="outline">{e}</Badge>)}</div>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <span className="label-caps mr-1">Signing secret</span>
        <code className="num rounded-full bg-background px-3 py-1 text-xs">{show ? secret : `whsec_${"•".repeat(20)}`}</code>
        <Button size="icon-sm" variant="ghost" aria-label={show ? "Hide secret" : "Reveal secret"} onClick={() => setShow(!show)}>{show ? <EyeSlash /> : <Eye />}</Button>
        <CopyBtn text={secret} what="signing secret" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select aria-label="Test event type" value={ev} onChange={(e) => setEv(e.target.value)} className="h-8 pointer-coarse:h-11 rounded-full bg-background px-3 text-xs">{h.events.map((e) => <option key={e}>{e}</option>)}</select>
        <Button size="sm" variant="outline" disabled={!h.active} onClick={() => { cancel.current(); cancel.current = sendTest(h, ev); toast(`Test ${ev} sent (simulated)`) }}><PaperPlaneTilt />Send test event</Button>
      </div>
      {mine.length > 0 && (
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[22rem] text-xs"><caption className="sr-only">Recent deliveries</caption>
          <thead className="text-left text-muted-foreground"><tr><th className="py-1 font-medium">Event</th><th className="font-medium">Status</th><th className="font-medium">Latency</th><th className="font-medium">Attempt</th></tr></thead>
          <tbody>{mine.map((d) => (
            <tr key={d.id}><td className="py-1">{d.event}</td>
              <td><Badge tone={d.status < 300 ? "green" : "red"} dot>{d.status} {d.status < 300 ? "OK" : "Failed"}</Badge></td>
              <td className="num">{d.ms} ms</td>
              <td>{d.attempt > 1 ? <Badge tone="amber">Retry {d.attempt - 1}</Badge> : <span className="text-muted-foreground">First</span>}</td></tr>))}</tbody>
        </table></div>)}
    </li>
  )
}

function Webhooks() {
  const { hooks, addHook } = useDev()
  const [url, setUrl] = useState(""), [sel, setSel] = useState<string[]>(["invoice.paid"]), [err, setErr] = useState("")
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(url)) return setErr("Enter a full https:// address.")
    if (!sel.length) return setErr("Pick at least one event.")
    addHook(url, sel); setUrl(""); setErr(""); toast.success("Endpoint added")
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">{hooks.map((h) => <HookCard key={h.id} h={h} />)}</ul>
      <form onSubmit={add} className="flex flex-col gap-3 rounded-[16px] border border-dashed p-4" noValidate>
        <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">New endpoint URL<Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/webhooks" aria-invalid={!!err} /></label>
        <div role="group" aria-label="Events" className="flex flex-wrap gap-1.5">
          {EVENTS.map((e) => <button key={e} type="button" aria-pressed={sel.includes(e)} onClick={() => setSel(sel.includes(e) ? sel.filter((x) => x !== e) : [...sel, e])}
            className={cn("h-8 pointer-coarse:h-10 rounded-full px-3 text-xs font-medium", sel.includes(e) ? "bg-foreground text-background" : "bg-muted hover:bg-accent")}>{e}</button>)}
        </div>
        {err && <p role="alert" className="text-xs text-destructive">{err}</p>}
        <div><Button type="submit" size="sm"><Plus />Add endpoint</Button></div>
      </form>
    </div>
  )
}

function Keys() {
  const { keys, addKey, revoke } = useDev()
  const [name, setName] = useState(""), [fresh, setFresh] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      {fresh && <p role="status" className="rounded-[16px] bg-success/12 p-3 text-[0.8125rem]">Copy your new key now, it is shown once: <code className="num font-medium break-all">{fresh}</code> <CopyBtn text={fresh} what="API key" /></p>}
      <ul className="flex flex-col gap-2">
        {keys.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-muted/60 px-4 py-3">
            <span className="min-w-0 flex-1"><span className="block text-[0.8125rem] font-medium">{k.name}</span><code className="num text-xs text-muted-foreground">{mask(k.key)}</code></span>
            <span className="num text-xs text-muted-foreground">Created {k.created}</span>
            {k.revoked ? <Badge tone="red">Revoked</Badge> : <><Badge tone="green" dot>Active</Badge><Button size="sm" variant="ghost" className="text-destructive" aria-label={`Revoke ${k.name}`} onClick={() => { revoke(k.id); toast(`${k.name} revoked`) }}>Revoke</Button></>}
          </li>))}
      </ul>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { setFresh(addKey(name.trim()).key); setName("") } }}>
        <Input aria-label="Key name" className="min-w-0 flex-1 sm:max-w-xs" placeholder="Key name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" size="sm" disabled={!name.trim()}><Plus />Create key</Button>
      </form>
    </div>
  )
}

function Reference() {
  const rows = useData((s) => s.rows)
  const eps = apiReference(rows)
  const [i, setI] = useState(0)
  const e = eps[i]
  return (
    <div className="grid gap-3 md:grid-cols-[14rem_1fr]">
      <ul aria-label="Endpoints" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:overflow-x-visible md:px-0">
        {eps.map((x, n) => (
          <li key={x.path} className="shrink-0 md:shrink"><button type="button" aria-pressed={n === i} onClick={() => setI(n)} className={cn("flex h-9 pointer-coarse:h-11 md:w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[0.8125rem]", n === i ? "bg-muted font-medium" : "hover:bg-muted/60")}>
            <Badge tone={x.method === "GET" ? "green" : "blue"} className="w-11">{x.method}</Badge><span className="num truncate">{x.path}</span></button></li>))}
      </ul>
      <div className="min-w-0 flex flex-col gap-3">
        <p className="text-[0.8125rem] font-medium">{e.title}</p>
        {([["Request", e.curl], ["Response", e.json]] as const).map(([h, code]) => (
          <section key={h}><div className="mb-1 flex items-center"><h4 className="label-caps flex-1">{h}</h4><CopyBtn text={code} what={h.toLowerCase()} /></div>
            <pre tabIndex={0} className="max-h-64 overflow-auto rounded-[12px] bg-muted p-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">{code}</pre></section>))}
        <p className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3" />Sample responses are built from your live rows. Demo only, no server behind these URLs.</p>
      </div>
    </div>
  )
}

export function Developers() {
  return (
    <Tabs defaultValue="hooks">
      <TabsList className="max-w-full overflow-x-auto no-scrollbar"><TabsTrigger value="hooks">Webhooks</TabsTrigger><TabsTrigger value="keys">API keys</TabsTrigger><TabsTrigger value="ref">API reference</TabsTrigger></TabsList>
      <TabsContent value="hooks" className="mt-4"><Webhooks /></TabsContent>
      <TabsContent value="keys" className="mt-4"><Keys /></TabsContent>
      <TabsContent value="ref" className="mt-4"><Reference /></TabsContent>
    </Tabs>
  )
}
