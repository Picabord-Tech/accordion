import { useOnline } from "@/lib/net"
import { cn } from "@/lib/utils"

/** Sidebar footer: the app is local-first, so offline only means "no sync to wait for". Text, not colour alone. */
export function NetPill() {
  const on = useOnline()
  return (
    <p role="status" title={on ? "Online. Everything is stored in this browser." : "Offline. Edits keep saving in this browser."} className="flex items-center gap-2 px-2.5 py-1 text-xs text-muted-foreground group-data-[rail=true]/side:max-lg:justify-center group-data-[rail=true]/side:max-lg:px-0">
      <span aria-hidden className={cn("size-1.5 rounded-full", on ? "bg-success" : "bg-volt")} /><span className="group-data-[rail=true]/side:max-lg:sr-only">{on ? "Online" : "Offline, saved locally"}</span>
    </p>
  )
}
