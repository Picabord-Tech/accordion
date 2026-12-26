import * as React from "react"
import { cn } from "cn"

/** Scroll-edge hint: the sides of a horizontally scrolling box fade out while more content lies beyond them. */
export function useFade(left = true) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [s, set] = React.useState({ l: false, r: false })
  const upd = React.useCallback(() => {
    const e = ref.current
    if (!e) return
    const l = e.scrollLeft > 4, r = e.scrollLeft + e.clientWidth < e.scrollWidth - 4
    set((p) => (p.l === l && p.r === r ? p : { l, r }))
  }, [])
  React.useEffect(() => {
    upd()
    const e = ref.current
    if (!e) return
    const ro = new ResizeObserver(upd)
    ro.observe(e); if (e.firstElementChild) ro.observe(e.firstElementChild)
    return () => ro.disconnect()
  }, [upd])
  const mask = `linear-gradient(to right, ${s.l && left ? "transparent, #000 28px" : "#000, #000"}, ${s.r ? "#000 calc(100% - 28px), transparent" : "#000, #000"})`
  return { ref, onScroll: upd, style: s.l && left || s.r ? { maskImage: mask, WebkitMaskImage: mask } : undefined }
}

function Table({ className, ...props }: React.ComponentProps<"table">) {
  const fade = useFade(false) // the sticky first column owns the left edge
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto overscroll-x-contain"
      {...fade}
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "group/row border-b transition-colors hover:bg-muted/50 active:bg-muted has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
