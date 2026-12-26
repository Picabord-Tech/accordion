import { appHref } from "@/lib/href"
import type { ListSpec } from "@/components/kit"

type Actions = NonNullable<ListSpec["actions"]>
/** Adds a "Print / PDF" button that opens the printable document for the row in a new tab. */
export const withPrint = (kind: "invoice" | "quote" | "order", base: Actions): Actions => (r, c) => [
  ...base(r, c),
  { label: "Print / PDF", run: () => window.open(appHref(`print/${kind}/${encodeURIComponent(String(r.id))}`), "_blank") },
]
