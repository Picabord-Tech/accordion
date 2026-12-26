import { S, type Col, type ListSpec } from "@/components/kit"
import { ICONS, colKey, dataKey, type CustomDef } from "@/lib/custom"
import type { Mod } from "@/modules/registry"

const KIND: Record<string, Col["kind"]> = { number: "num", money: "money", date: "date", status: "status", percent: "bar" }

/** The list screen a custom module renders: same ListSpec the built-in modules use. */
export function specOf(def: CustomDef): ListSpec {
  const cols: Col[] = def.cols.map((c, i) => ({ k: colKey(i), h: c.label, kind: i === 0 ? "strong" : KIND[c.type] }))
  const at = (t: string) => def.cols.findIndex((c) => c.type === t)
  const mi = at("money"), ni = at("number"), si = at("status"), pi = at("percent")
  const so = si >= 0 ? def.cols[si].options ?? [] : []
  return {
    data: dataKey(def.id), cols, filter: si >= 0 ? colKey(si) : undefined, cta: `New ${def.name.toLowerCase()} entry`,
    kpis: (r) => [
      { label: "Entries", value: String(r.length) },
      ...(mi >= 0 ? [{ label: def.cols[mi].label, value: S.money(S.sum(r, colKey(mi))) }] : ni >= 0 ? [{ label: def.cols[ni].label, value: String(S.sum(r, colKey(ni))) }] : []),
      ...(pi >= 0 && r.length ? [{ label: `Avg ${def.cols[pi].label.toLowerCase()}`, value: `${Math.round(S.sum(r, colKey(pi)) / r.length)}%` }] : []),
      ...(si >= 0 && so[0] ? [{ label: so[0], value: String(S.count(r, colKey(si), so[0])), tone: "success" as const }] : []),
      ...(si >= 0 && so.length > 1 ? [{ label: so[so.length - 1], value: String(S.count(r, colKey(si), so[so.length - 1])), tone: "danger" as const }] : []),
    ].slice(0, 4),
  }
}

export const toMod = (def: CustomDef): Mod => ({
  id: def.id, name: def.name, blurb: def.blurb, icon: ICONS[def.icon], kind: "optional",
  screens: [{ path: `/custom/${def.id}`, label: def.name, icon: ICONS[def.icon], list: specOf(def) }],
})
