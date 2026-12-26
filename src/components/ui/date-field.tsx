import { format, parseISO } from "date-fns"
import { useState } from "react"
import { CalendarIcon } from "@/components/icons"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

const FIELD = "flex h-9 w-full items-center gap-2 px-3 text-left text-[0.8125rem] outline-none pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"

/**
 * Date field in place of <input type="date">: the field opens a calendar from itself, with month and
 * year menus so a birthday is three taps, not forty months back. Value stays "yyyy-MM-dd" (or "").
 */
export function DateField({ id, value, onChange, max, min, placeholder = "Pick a date", invalid }: {
  id?: string; value?: string; onChange: (v: string) => void; max?: string; min?: string; placeholder?: string; invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const date = value ? parseISO(value) : undefined
  const end = max ? parseISO(max) : new Date(new Date().getFullYear() + 2, 11)
  const start = min ? parseISO(min) : new Date(1940, 0)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" data-slot="select-trigger" aria-invalid={invalid || undefined} className={FIELD}>
          <CalendarIcon />
          <span className={cn("flex-1 truncate", !date && "text-muted-foreground")}>{date ? format(date, "d MMMM yyyy") : placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar mode="single" selected={date} defaultMonth={date ?? end} captionLayout="dropdown" startMonth={start} endMonth={end}
          disabled={[...(max ? [{ after: end }] : []), ...(min ? [{ before: start }] : [])]}
          onSelect={(d) => { onChange(d ? format(d, "yyyy-MM-dd") : ""); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}

/** "HH:mm" every 15 minutes from 5 AM to 10:45 PM, the hours a gym is open. */
const TIMES = Array.from({ length: 72 }, (_, i) => {
  const m = 5 * 60 + i * 15
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
})
const label = (t: string) => format(parseISO(`2000-01-01T${t}`), "h:mm a")

/** Time field in place of <input type="time">: a menu of quarter hours. Value stays "HH:mm". */
export function TimeField({ id, value, onChange, invalid }: { id?: string; value?: string; onChange: (v: string) => void; invalid?: boolean }) {
  // Keep an off-grid stored time selectable rather than silently changing it.
  const times = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} aria-invalid={invalid || undefined} className="h-9 w-full pointer-coarse:h-11"><SelectValue placeholder="Pick a time" /></SelectTrigger>
      <SelectContent position="popper" className="max-h-64">
        {times.map((t) => <SelectItem key={t} value={t}>{label(t)}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
