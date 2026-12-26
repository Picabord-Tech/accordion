import { ChevronRight } from "@/components/icons"
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react"
import { Link } from "react-router"
import { cn } from "@/lib/utils"

/**
 * Linear-style page frame. Renders a sticky header bar (breadcrumbs + actions), an optional
 * toolbar row (tabs, filters, search) and the body.
 *   <Page title="Members" crumbs={[{label:"People"}]} actions={<Button/>} toolbar={<FilterBar/>}>…</Page>
 * `width="narrow"` for forms/settings (max-w-3xl); otherwise content fills the panel.
 */
export function Page({
  title, crumbs = [], actions, toolbar, children, width = "default", flush, surface = "ground",
}: {
  title: ReactNode
  crumbs?: { label: string; to?: string }[]
  actions?: ReactNode
  toolbar?: ReactNode
  children: ReactNode
  width?: "default" | "narrow" | "wide"
  /** Remove body padding (for full-bleed tables/boards). */
  flush?: boolean
  /** "ground": the page sits on the app ground and its content is Slabs (DESIGN.md §5). */
  surface?: "panel" | "ground"
}) {
  // Table headers stick below the page header and toolbar, whose height changes when the toolbar wraps.
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = root.current
    const bars = el?.querySelectorAll<HTMLElement>(":scope > [data-sticky-bar]")
    if (!el || !bars) return
    const set = () => { el.style.setProperty("--hdr-h", `${bars[0].offsetHeight}px`); el.style.setProperty("--sticky-top", `${[...bars].reduce((t, b) => t + b.offsetHeight, 0)}px`) }
    set()
    const ro = new ResizeObserver(set)
    bars.forEach((b) => ro.observe(b))
    return () => ro.disconnect()
  }, [!!toolbar])
  // Content fills the panel beside the sidebar, whatever its width; only forms keep a reading measure.
  const max = width === "narrow" ? "max-w-3xl" : "max-w-none"
  return (
    <div ref={root} data-surface={surface} className="flex min-h-full flex-col">
      <header data-sticky-bar className={cn("sticky top-0 z-20 flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 backdrop-blur-md sm:min-h-[4.5rem] sm:py-3 lg:flex-nowrap md:min-h-20 md:px-7",
        surface === "ground" ? "bg-background/90" : "bg-panel/90")}>
        <nav aria-label="Breadcrumb" className="flex min-w-0 max-w-full items-center gap-1.5 text-[0.9375rem] max-sm:basis-full">
          {crumbs.map((c) => (
            <span key={c.label} className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
              {c.to ? <Link to={c.to} className="inline-flex min-h-6 items-center hover:text-foreground">{c.label}</Link> : c.label}
              <ChevronRight className="size-3.5 opacity-60" />
            </span>
          ))}
          <h1 title={typeof title === "string" ? title : undefined} className="min-w-0 truncate text-xl font-medium tracking-[-0.03em] text-foreground md:text-2xl">{title}</h1>
        </nav>
        {actions && (
          // The page's actions are real work, not chrome: full-size pills, and the ink one is the hero.
          <div className={cn("ml-auto flex shrink-0 items-center gap-2 max-sm:no-scrollbar max-sm:ml-0 max-sm:w-full max-sm:basis-full max-sm:flex-row-reverse max-sm:justify-end max-sm:overflow-x-auto max-sm:pb-px [&>*]:max-sm:shrink-0",
            "[&_[data-slot=button]:not([data-size^=icon])]:h-10 [&_[data-slot=button]:not([data-size^=icon])]:px-4 [&_[data-slot=button]:not([data-size^=icon])]:text-sm [&_[data-slot=button][data-size^=icon]]:size-10",
            "[&_[data-slot=button][data-variant=default]]:h-11 [&_[data-slot=button][data-variant=default]]:gap-2 [&_[data-slot=button][data-variant=default]]:px-6 [&_[data-slot=button][data-variant=default]]:text-[0.9375rem] [&_[data-slot=button][data-variant=default]_svg]:size-[1.125rem]",
            "max-sm:[&_[data-slot=button][data-variant=default]]:h-10 max-sm:[&_[data-slot=button][data-variant=default]]:px-4")}>
            {actions}
          </div>
        )}
      </header>
      {toolbar && (
        <div data-sticky-bar className={cn("sticky top-(--hdr-h,3.5rem) z-10 px-4 pb-2 backdrop-blur-md sm:pb-3 md:px-7 ", surface === "ground" ? "bg-background/90" : "border-b bg-panel/90")}>
          <div className={cn("mx-auto flex flex-wrap items-center gap-2", max)}>{toolbar}</div>
        </div>
      )}
      <div className={cn("flex-1", !flush && "px-4 pt-3 pb-8 md:px-7 md:pt-4")}>
        <div className={cn("mx-auto", max)}>{children}</div>
      </div>
    </div>
  )
}

/**
 * A card on the ground: its own fill is its edge, so no border and no shadow. Title 16/500, one quiet
 * line under it at most, and whatever controls the card has on the right. Padding 20, corner 20, so
 * anything nested inside takes 20 − its inset as its own corner (concentric).
 */
export function Slab({ title, sub, aside, children, className, ...rest }: {
  title?: ReactNode; sub?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string
} & Omit<ComponentProps<"section">, "title">) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-[20px] bg-card p-4 text-card-foreground md:p-5", className)} {...rest}>
      {(title || aside) && (
        <div className="mb-4 flex min-h-8 items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-base leading-8 font-medium">{title}</h2>}
            {sub && <p className="-mt-1 text-[0.8125rem] text-muted-foreground">{sub}</p>}
          </div>
          {aside && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** A quiet pill for a card's own link or action: a wash of the ink, never a second solid pill. */
export const washPill = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 text-[0.8125rem] font-medium whitespace-nowrap text-foreground transition-[background-color,scale] duration-150 ease-(--ease-out) hover:bg-accent active:scale-[0.96] outline-none focus-visible:ring-2 focus-visible:ring-ring"
