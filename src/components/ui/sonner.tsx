import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useConfig } from "@/lib/config"

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme={useConfig((s) => s.theme)}
    className="toaster group"
    style={{ "--normal-bg": "var(--popover)", "--normal-text": "var(--popover-foreground)", "--normal-border": "var(--border)" } as React.CSSProperties}
    {...props}
  />
)

export { Toaster }
