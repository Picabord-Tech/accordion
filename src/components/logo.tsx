import { cn } from "@/lib/utils"
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-foreground" />
      <path d="M7 10h18M7 16h18M7 22h18" className="stroke-volt" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 3" fill="none" />
    </svg>
  )
}
