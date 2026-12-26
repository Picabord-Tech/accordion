import * as React from "react"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * Badge, after Runic's labels in the Bencho hues. One hue per meaning (`tone`), three weights:
 *   soft (default): a 15% wash of the hue, its text the hue pulled toward the ink, no outline
 *   solid: the hue itself, for the one thing on screen that must be seen
 *   outline: ink text in a hairline, the hue only in its dot
 * `dot` puts a hue dot before the label; an icon child sits where the dot would.
 * The old `variant` names still work and map onto tones.
 */
export type Tone = "red" | "orange" | "amber" | "green" | "sky" | "blue" | "violet" | "grey"
type Look = "soft" | "solid" | "outline"
type Variant = "default" | "secondary" | "volt" | "success" | "warning" | "info" | "destructive" | "outline" | "ghost" | "link"

const VARIANT: Record<Variant, { tone?: Tone; look?: Look; cls?: string }> = {
  default: { cls: "bg-primary text-primary-foreground" },
  secondary: { tone: "grey" },
  volt: { tone: "blue" },
  success: { tone: "green" },
  warning: { tone: "amber" },
  info: { tone: "sky" },
  destructive: { tone: "red" },
  outline: { tone: "grey", look: "outline" },
  ghost: { cls: "hover:bg-muted" },
  link: { cls: "text-primary underline-offset-4 hover:underline" },
}

const LOOK: Record<Look, string> = { soft: "tone-soft", solid: "tone-solid", outline: "tone-outline" }

export const badgeBase =
  "group/badge inline-flex h-[1.375rem] w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-2 text-xs font-medium whitespace-nowrap transition-[color,background-color,box-shadow] focus-visible:ring-2 focus-visible:ring-ring has-[>svg]:pl-1.5 has-[>[data-dot]]:pl-2 [&>svg]:pointer-events-none [&>svg]:size-3.5!"

function Badge({
  className, variant = "default", tone, look, dot, asChild = false, children, ...props
}: React.ComponentProps<"span"> & { variant?: Variant; tone?: Tone; look?: Look; dot?: boolean; asChild?: boolean }) {
  const v = VARIANT[variant]
  const l = look ?? v.look ?? "soft"
  // An outline badge is a neutral tag unless told otherwise.
  const t = tone ?? v.tone ?? (look === "outline" ? "grey" : undefined)
  const Comp = asChild ? Slot.Root : "span"
  return (
    <Comp data-slot="badge" data-variant={variant} data-tone={t} className={cn(badgeBase, t ? LOOK[l] : v.cls, className)} {...props}>
      {dot && t && <span data-dot aria-hidden className={cn("size-1.5 shrink-0 rounded-full", l === "solid" ? "bg-current opacity-80" : "bg-(--tone)")} />}
      {children}
    </Comp>
  )
}

export { Badge }
