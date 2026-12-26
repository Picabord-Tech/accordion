import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FormError, FormFields, optionsFor, parseValues } from "@/components/form-fields"
import type { Col } from "@/components/kit"
import { useData } from "@/lib/data"
import { useT } from "@/lib/use-t"
import type { Row } from "@/lib/seed"

const today = () => new Date().toISOString().slice(0, 10)

/** Next document number: the prefix and width of the highest existing one ("INV-3310" -> "INV-3311"). */
export function nextId(ids: string[]) {
  const ms = ids.map((x) => /^(.*?)(\d+)$/.exec(x)).filter((m): m is RegExpExecArray => !!m)
  const top = ms.sort((a, b) => Number(b[2]) - Number(a[2]))[0]
  return top ? top[1] + String(Number(top[2]) + 1).padStart(top[2].length, "0") : ""
}

/**
 * One form for every list screen, derived from its columns: numbers, dates and document numbers by column
 * kind; a dropdown when a text column only ever holds a few values (owners, statuses, categories);
 * free text otherwise. The first column is required.
 */
export function CreateDialog({ open, onOpenChange, title, dataKey, cols, onCreated, defaults }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; dataKey: string; cols: Col[]; onCreated?: (r: Row) => void; defaults?: Record<string, string>
}) {
  const t = useT()
  const rows = useData((s) => s.rows[dataKey])
  const add = useData((s) => s.add)
  const init = () => Object.fromEntries(cols.map((c) => [c.k, defaults?.[c.k] ?? (c.kind === "date" ? today() : c.kind === "mono" ? nextId(rows.map((r) => String(r[c.k]))) : optionsFor(c, cols, rows)?.[0] ?? "")]))
  const [v, setV] = useState<Record<string, string>>(init)
  const [err, setErr] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const p = parseValues(cols, v, t)
    if ("err" in p) return setErr(p.err)
    const row = p.row
    add(dataKey, row)
    onCreated?.(row)
    toast.success(`${t(title)} added`)
    setV(init()); setErr(null); onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setErr(null) }}>
      <DialogContent className="max-w-lg">
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <DialogHeader><DialogTitle>{t(title)}</DialogTitle><DialogDescription>Saved in this browser only.</DialogDescription></DialogHeader>
          <FormFields cols={cols} rows={rows} v={v} setV={setV} err={err} t={t} />
          <FormError err={err} />
          <DialogFooter className="max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-popover max-sm:flex-col-reverse [&>button]:max-sm:h-11"><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit">Create</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
