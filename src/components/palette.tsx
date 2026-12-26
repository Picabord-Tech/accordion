import { useState } from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { Kanban, Keyboard, Lifebuoy, Moon, Path, Receipt, Sparkle, Swap, Trash, Export } from "@phosphor-icons/react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { useTour } from "@/components/tour"
import { enabledModules, useConfig } from "@/lib/config"
import { ROLES, visibleModules, type Role } from "@/lib/roles"
import { SHORTCUTS, gotoHint, resetDemo } from "@/lib/shortcuts"
import { useRecent, useUi } from "@/lib/ui-bus"
import { useT } from "@/lib/use-t"
import { EXTRA_NAV } from "@/modules/extras"
import { useModules } from "@/modules/registry"

type Icon = React.ElementType
interface Item { id: string; label: string; icon?: Icon; hint?: string[]; sub?: string; run: () => void }

/** Ctrl+K: screens plus actions, the five most recent picks first, shortcut hints on the right. */
export function Palette({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const cfg = useConfig()
  const modules = visibleModules(cfg.modules, cfg.role)
  const all = useModules()
  const owner = cfg.role === "owner"
  const t = useT()
  const nav = useNavigate()
  const recent = useRecent((s) => s.ids)
  const [q, setQ] = useState("")
  const [confirmReset, setConfirmReset] = useState(false)
  const go = (path: string) => () => nav(path)
  const create = (table: string, path: string) => () => { nav(path); useUi.getState().requestCreate(table) }
  const dark = document.documentElement.classList.contains("dark")
  const actions: Item[] = [
    ...([["invoices", "/finance/invoices", "Create invoice", "finance", Receipt], ["deals", "/crm/deals", "Create deal", "crm", Kanban], ["tickets", "/support/tickets", "Create ticket", "support", Lifebuoy]] as const)
      .filter(([, , , m]) => modules.includes(m)).map(([tb, p, l, , I]) => ({ id: `cmd:create-${tb}`, label: l, icon: I as Icon, hint: ["C"], sub: "Action", run: create(tb, p) })),
    ...(Object.keys(ROLES) as Role[]).filter((r) => r !== cfg.role).map((r) => ({ id: `cmd:role-${r}`, label: `Switch role: ${ROLES[r].name}`, icon: Swap, sub: "Action", run: () => { cfg.patch({ role: r }); toast(`Viewing as ${ROLES[r].name}`) } })),
    { id: "cmd:theme", label: "Toggle theme", icon: Moon, sub: "Action", run: () => cfg.patch({ theme: dark ? "light" : "dark" }) },
    { id: "cmd:tour", label: "Start tour", icon: Path, sub: "Action", run: () => setTimeout(() => useTour.getState().start(), 150) },
    { id: "cmd:export", label: "Export current view", icon: Export, sub: "Action", run: () => { if (document.querySelector('main input[aria-label="Search"]')) useUi.getState().requestExport(); else toast("Open a list screen to export its view") } },
    { id: "cmd:help", label: "Show keyboard shortcuts", icon: Keyboard, hint: ["?"], sub: "Action", run: () => setTimeout(() => useUi.getState().setHelp(true), 150) },
    { id: "cmd:reset", label: "Reset demo", icon: Trash, sub: "Action", run: () => setConfirmReset(true) },
  ]
  const screens: Item[] = [
    { id: "nav:/", label: "Dashboard", hint: gotoHint("/"), run: go("/") },
    { id: "nav:/ask", label: "Ask: build a screen from a question", icon: Sparkle, run: go("/ask") },
    ...EXTRA_NAV.filter((x) => (!x.module || modules.includes(x.module)) && (!x.owner || owner)).map((x) => ({ id: `nav:${x.to}`, label: x.label, icon: x.icon as Icon, hint: gotoHint(x.to), run: go(x.to) })),
    ...enabledModules(modules, all).flatMap((m) => m.screens.map((s) => ({ id: `nav:${s.path}`, label: t(s.label), icon: s.icon as Icon, hint: gotoHint(s.path), sub: m.name, run: go(s.path) }))),
  ]
  const every = [...actions, ...screens]
  const recents = recent.map((id) => every.find((x) => x.id === id)).filter((x): x is Item => !!x)
  const row = (x: Item, tag = "") => (
    <CommandItem key={tag + x.id} value={`${tag}${x.label} ${x.sub ?? ""}`} onSelect={() => { useRecent.getState().push(x.id); setOpen(false); x.run() }}>
      {x.icon && <x.icon />}{x.label}
      {x.hint ? <CommandShortcut className="flex gap-1">{x.hint.map((k) => <Kbd key={k}>{k}</Kbd>)}</CommandShortcut> : x.sub && <span className="ml-auto text-xs text-muted-foreground">{x.sub}</span>}
    </CommandItem>)
  return (
    <>
      <CommandDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ("") }}>
        <Command>
          <CommandInput placeholder="Jump to a screen or run an action" value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {!q && recents.length > 0 && <CommandGroup heading="Recent">{recents.map((x) => row(x, "recent "))}</CommandGroup>}
            <CommandGroup heading="Actions">{actions.map((x) => row(x))}</CommandGroup>
            <CommandGroup heading="Go to">{screens.map((x) => row(x))}</CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Reset the demo?</AlertDialogTitle><AlertDialogDescription>This clears every change you made in this browser and runs setup again.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={resetDemo}>Reset demo</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/** "?" overlay: every shortcut, filterable. */
export function ShortcutHelp() {
  const open = useUi((s) => s.help), setHelp = useUi((s) => s.setHelp)
  const [q, setQ] = useState("")
  const list = SHORTCUTS.filter((s) => `${s.label} ${s.keys.join(" ")} ${s.group}`.toLowerCase().includes(q.toLowerCase()))
  const groups = [...new Set(list.map((s) => s.group))]
  return (
    <Dialog open={open} onOpenChange={(o) => { setHelp(o); if (!o) setQ("") }}>
      <DialogContent className="max-w-md">
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription className="sr-only">Searchable list of keyboard shortcuts</DialogDescription>
        <Input aria-label="Search shortcuts" placeholder="Search shortcuts" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="max-h-80 overflow-y-auto pr-1">
          {groups.map((g) => (
            <section key={g} className="mb-3"><h3 className="label-caps mb-1">{g}</h3>
              {list.filter((s) => s.group === g).map((s) => (
                <p key={s.label} className="flex items-center justify-between gap-3 py-1 text-[0.8125rem]">{s.label}<span className="flex shrink-0 gap-1">{s.keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span></p>))}
            </section>))}
          {!groups.length && <p className="py-6 text-center text-sm text-muted-foreground">No shortcut matches.</p>}
        </div>
        <p className="text-xs text-muted-foreground">Single keys stay quiet while you type in a field.</p>
      </DialogContent>
    </Dialog>
  )
}
