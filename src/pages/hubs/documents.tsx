import { File, FilePdf, FilePpt, FileText, FileXls } from "@phosphor-icons/react"
import { Slab } from "@/components/page"
import { Stat } from "@/components/kit"
import { Mix } from "@/components/charts-mini"
import { date } from "@/lib/format"
import { Grid, Hub, Item, PAL, Ring, group, num, useRows } from "@/components/viz"
import { SERIES } from "@/lib/seed"

const mb = (s: unknown) => { const [n, u] = String(s).split(" "); return num(n) * (u === "KB" ? 1 / 1024 : u === "GB" ? 1024 : 1) }
const icon = (n: string) => { const e = n.split(".").pop(); return e === "pdf" ? FilePdf : e === "pptx" ? FilePpt : e === "xlsx" ? FileXls : e === "docx" ? FileText : File }

export default function DocumentsHub() {
  const docs = useRows("documents")
  const kinds = group(docs, (d) => String(d.kind)).map((p, i) => ({ ...p, color: PAL[i % 6] }))
  const bytes = group(docs, (d) => String(d.kind), (d) => mb(d.size)).map((p, i) => ({ ...p, v: Math.round(p.v * 10) / 10, color: PAL[i % 6] }))
  const used = SERIES.storageBaseMb + docs.reduce((a, d) => a + mb(d.size), 0), quota = SERIES.storageGb * 1024
  const recent = [...docs].sort((a, b) => String(b.updated).localeCompare(String(a.updated))).slice(0, 6)
  return (
    <Hub crumb="Documents">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Files" value={docs.length} />
        <Stat label="Types" value={kinds.length} />
        <Stat label="Storage used" value={`${(used / 1024).toFixed(1)} GB`} hint={`of ${SERIES.storageGb} GB`} />
        <Stat label="Updated this month" value={docs.filter((d) => String(d.updated).startsWith("2026-12")).length} hint="December" />
      </div>
      <Grid>
        <Slab title="Type mix"><Ring label="Documents by type" sub="files" parts={kinds} /></Slab>
        <Slab title="Storage" sub={`${Math.round((used / quota) * 100)}% of ${SERIES.storageGb} GB used`}>
          <div role="meter" aria-label="Storage used" aria-valuemin={0} aria-valuemax={quota} aria-valuenow={Math.round(used)} className="h-4 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.min(100, (used / quota) * 100)}%` }} /></div>
          <p className="num mt-2 text-sm">{(used / 1024).toFixed(2)} GB <span className="text-muted-foreground">of {SERIES.storageGb} GB · {((quota - used) / 1024).toFixed(1)} GB free</span></p>
          <p className="mt-5 mb-2 text-xs text-muted-foreground">Files tracked here, by type (MB)</p>
          <Mix label="Storage by document type in megabytes" parts={bytes} />
        </Slab>
      </Grid>
      <Slab title="Recently updated">
        <ul role="list" className="grid gap-x-8 divide-y lg:grid-cols-2 lg:divide-y-0">
          {recent.map((d) => { const I = icon(String(d.name)); return <Item key={String(d.name)} lead={<span className="flex size-8 items-center justify-center rounded-lg bg-muted"><I className="size-4" aria-hidden /></span>} a={String(d.name)} b={`${d.kind} · ${d.owner} · ${date(String(d.updated))}`} c={String(d.size)} /> })}
        </ul>
      </Slab>
    </Hub>
  )
}
