import { useRef, useState } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { DownloadSimple, UploadSimple } from "@phosphor-icons/react"
import { Slab } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { CURRENCIES, type Currency } from "@/lib/format"
import { useLedger } from "@/lib/ledger"
import { toCsv, download } from "@/lib/csv"
import { resetDemo } from "@/lib/shortcuts"
import { saveFile } from "@/lib/save-file"

const Cell = z.union([z.string(), z.number()])
const Backup = z.object({
  app: z.literal("accordion"),
  tables: z.record(z.string(), z.array(z.record(z.string(), Cell))),
  config: z.object({ company: z.string(), industry: z.enum(["saas", "services", "manufacturing", "general"]), modules: z.array(z.string()), currency: z.enum(Object.keys(CURRENCIES) as [Currency, ...Currency[]]), taxName: z.string(), taxRate: z.number(), taxInclusive: z.boolean(), widgets: z.array(z.string()) }).partial(),
  ledger: z.number().optional(),
})

const stamp = () => new Date().toISOString().slice(0, 10)

export function exportAll() {
  const config = Object.fromEntries(Object.entries(useConfig.getState()).filter(([, v]) => typeof v !== "function"))
  const stores = Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith("accordion-")).map((k) => [k, JSON.parse(localStorage.getItem(k)!)]))
  saveFile(`accordion-backup-${stamp()}.json`, JSON.stringify({ app: "accordion", exportedAt: new Date().toISOString(), tables: useData.getState().rows, config, ledger: useLedger.getState().paidExtra, stores }, null, 2), "application/json")
}

export function DataPanel() {
  const rows = useData((s) => s.rows)
  const file = useRef<HTMLInputElement>(null)
  const [wipe, setWipe] = useState(false), [typed, setTyped] = useState("")
  const restore = async (f: File) => {
    try {
      const b = Backup.parse(JSON.parse(await f.text()))
      useData.setState((s) => ({ rows: { ...s.rows, ...b.tables } }))
      useConfig.setState(b.config)
      if (b.ledger !== undefined) useLedger.setState({ paidExtra: b.ledger })
      toast.success(`Restored ${Object.keys(b.tables).length} tables`)
    } catch { toast.error("That file is not an Accordion backup, so nothing was changed.") }
  }
  return (
    <Slab title="Your data" sub="Everything lives in this browser. Take all of it with you, or wipe it, at any time.">
      <div className="mb-5 flex flex-wrap gap-2">
        <Button onClick={exportAll}><DownloadSimple />Export everything (JSON)</Button>
        <Button variant="outline" onClick={() => file.current?.click()}><UploadSimple />Restore from JSON</Button>
        <input ref={file} type="file" accept="application/json,.json" aria-label="Choose a backup file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = "" }} />
      </div>
      <p className="label-caps mb-2">One table at a time (CSV)</p>
      <div className="mb-5 flex flex-wrap gap-2">
        {Object.entries(rows).filter(([, r]) => r.length).map(([k, r]) => {
          const keys = Object.keys(r[0])
          return <Button key={k} size="sm" variant="outline" aria-label={`Download ${k} as CSV`} onClick={() => download(`${k}.csv`, toCsv([keys, ...r.map((x) => keys.map((c) => x[c] ?? ""))]))}>{k}</Button>
        })}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">Delete everything clears all rows, settings, saved views and comments, then opens the setup wizard. It is the same reset as Reset demo.</p>
      <Button variant="destructive" className="self-start" onClick={() => { setTyped(""); setWipe(true) }}>Delete everything</Button>
      <Dialog open={wipe} onOpenChange={setWipe}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete everything?</DialogTitle><DialogDescription>This cannot be undone. Export a backup first if you might want the data back. Type DELETE to confirm.</DialogDescription></DialogHeader>
          <Input aria-label="Type DELETE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
          <DialogFooter><Button variant="outline" onClick={() => setWipe(false)}>Cancel</Button><Button variant="destructive" disabled={typed !== "DELETE"} onClick={resetDemo}>Delete everything</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Slab>
  )
}

export function LeavePanel() {
  return (
    <Slab title="If you leave" sub="Plainly stated.">
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
        <li>Your data is yours. One JSON file holds every table, your settings and the ledger. Each table also downloads as a CSV that opens in any spreadsheet.</li>
        <li>The JSON backup restores into any Accordion workspace, so moving between machines or workspaces needs no help from us.</li>
        <li>There is no lock-in: no proprietary format, no export fee, no waiting period, and no cancellation call. Turn modules off and the monthly total drops immediately.</li>
        <li>In this demo nothing leaves your browser, so there is no server copy to ask us to delete. Delete everything removes it all.</li>
      </ul>
    </Slab>
  )
}
