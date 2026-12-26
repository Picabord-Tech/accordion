import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronDown } from "@/components/icons"
import { usePhone } from "@/lib/use-media"
import { Button } from "@/components/ui/button"
import { ago, PERSONA, useActivity } from "@/lib/activity"
import { mentions, useComments } from "@/lib/comments"
import { useConfig } from "@/lib/config"
import { useData } from "@/lib/data"
import { cn } from "@/lib/utils"

const hue = (n: string) => 1 + ([...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 6)
export const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span aria-hidden title={name} className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold text-foreground", className)}
    style={{ background: `color-mix(in oklab, var(--chart-${hue(name)}) 30%, transparent)` }}>
    {name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
  </span>
)

const useEmployees = () => { const r = useData((s) => s.rows.employees); return useMemo(() => (r ?? []).map((e) => String(e.name)), [r]) }

/** Collapsible record section: a full-width tap target with a count; content stays mounted (a half-typed comment survives a collapse). */
export function Disclose({ title, count, open: init = true, children }: { title: string; count?: number; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(init)
  return (
    <section aria-label={title} className="flex flex-col">
      <h3 className="text-xs font-medium text-muted-foreground">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-9 w-full items-center gap-1.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
          {title}{count ? <span className="num rounded-full bg-muted px-1.5 py-px text-foreground">{count}</span> : null}
          <ChevronDown aria-hidden className={cn("ml-auto size-4 transition-transform", open && "rotate-180")} />
        </button>
      </h3>
      <div hidden={!open} className="mt-1 flex flex-col gap-3">{children}</div>
    </section>
  )
}

/** Text with @Name tokens rendered as chips. */
function Rich({ text, names, me }: { text: string; names: string[]; me: string }) {
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))`)
  return <>{text.split(re).map((p, i) => p.startsWith("@") && names.includes(p.slice(1))
    ? <span key={i} className={cn("rounded-full px-1.5 py-px text-[0.75rem] font-medium", p.slice(1) === me ? "bg-volt text-volt-ink" : "bg-muted")}>{p}</span> : p)}</>
}

export function LastEdited({ table, label }: { table: string; label: string }) {
  const e = useActivity((s) => s.events.find((x) => x.table === table && x.rowLabel === label && !x.verb.startsWith("commented")))
  return e ? <p className="text-xs text-muted-foreground">Last edited by {e.actor}, {ago(e.at)}</p> : null
}

export function History({ table, label }: { table: string; label: string }) {
  const all = useActivity((s) => s.events)
  const phone = usePhone()
  const hits = all.filter((x) => x.table === table && x.rowLabel === label), ev = hits.slice(0, 8)
  if (!ev.length) return null
  return (
    <Disclose title="History" count={hits.length} open={!phone}>
      <ol className="flex flex-col gap-2">
        {ev.map((e) => (
          <li key={e.id} className="flex items-center gap-2.5 text-[0.8125rem]">
            <Avatar name={e.actor} className="size-6 text-[0.625rem]" />
            <span className="min-w-0 flex-1"><span className="font-medium">{e.actor}</span> {e.verb}</span>
            <time dateTime={e.at} className="shrink-0 text-xs text-muted-foreground">{ago(e.at)}</time>
          </li>
        ))}
      </ol>
    </Disclose>
  )
}

export function Comments({ table, label }: { table: string; label: string }) {
  const role = useConfig((s) => s.role), me = PERSONA[role]
  const names = useEmployees()
  const { list, post, markRead } = useComments()
  const thread = list.filter((c) => c.table === table && c.rowLabel === label)
  const [text, setText] = useState(""), [caret, setCaret] = useState(0), [dismissed, setDismissed] = useState(false), [active, setActive] = useState(0)
  const ta = useRef<HTMLTextAreaElement>(null)
  const phone = usePhone()
  const unread = thread.filter((c) => mentions(c, me) && c.author !== me).map((c) => c.id)
  useEffect(() => { if (unread.length) markRead(unread) }, [unread.join(), markRead]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = /@([\p{L}']*(?: [\p{L}']*)?)$/u.exec(text.slice(0, caret))
  const opts = q && !dismissed ? names.filter((n) => n.toLowerCase().split(" ").some((w) => w.startsWith(q[1].toLowerCase())) || n.toLowerCase().startsWith(q[1].toLowerCase())).slice(0, 5) : []
  const pick = (n: string) => {
    const start = caret - q![0].length, ins = `@${n} `
    setText(text.slice(0, start) + ins + text.slice(caret)); setActive(0)
    requestAnimationFrame(() => { ta.current?.focus(); ta.current?.setSelectionRange(start + ins.length, start + ins.length); setCaret(start + ins.length) })
  }
  const send = () => { if (text.trim()) { post(table, label, text.trim()); setText(""); setCaret(0) } }
  const onKey = (e: React.KeyboardEvent) => {
    if (opts.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length) }
      else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(opts[Math.min(active, opts.length - 1)]) }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setDismissed(true) }
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send() }
  }
  return (
    <Disclose title="Comments" count={thread.length} open={!phone}>
      {thread.map((c) => (
        <div key={c.id} className="flex gap-2.5 text-[0.8125rem]">
          <Avatar name={c.author} />
          <div className="min-w-0 flex-1">
            <p><span className="font-medium">{c.author}</span> <time dateTime={c.at} className="text-xs text-muted-foreground">{ago(c.at)}</time></p>
            <p className="break-words whitespace-pre-wrap"><Rich text={c.text} names={names} me={me} /></p>
          </div>
        </div>
      ))}
      <div className="relative">
        <textarea ref={ta} value={text} rows={2} aria-label="Write a comment" placeholder="Write a comment, @ to mention"
          role="combobox" aria-expanded={opts.length > 0} aria-controls="mention-list" aria-autocomplete="list" aria-activedescendant={opts.length ? `mention-${active}` : undefined}
          onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart); setDismissed(false); setActive(0) }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)} onKeyDown={onKey}
          onFocus={(e) => { const t = e.currentTarget; setTimeout(() => t.scrollIntoView({ block: "center" }), 300) }} // after the on-screen keyboard has opened
          className="w-full resize-none scroll-mb-24 rounded-[12px] bg-muted px-3 py-2 text-[0.8125rem] pointer-coarse:text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
        {opts.length > 0 && (
          <ul id="mention-list" role="listbox" aria-label="Mention someone" className="absolute right-0 bottom-full left-0 z-10 mb-1 max-h-[40dvh] overflow-y-auto rounded-[12px] bg-popover p-1 text-popover-foreground shadow-lg">
            {opts.map((n, i) => (
              <li key={n} id={`mention-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(n) }}
                className={cn("flex cursor-pointer items-center gap-2 rounded-[8px] px-2 py-1.5 text-[0.8125rem] pointer-coarse:min-h-11 pointer-coarse:text-sm", i === active && "bg-muted")}>
                <Avatar name={n} className="size-5 text-[0.5625rem]" />{n}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button type="button" size="sm" className="self-end pointer-coarse:h-11" disabled={!text.trim()} onClick={send}>Comment</Button>
    </Disclose>
  )
}
