import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SHORTCUTS, type Shortcut } from "./shortcuts";

function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-border bg-muted px-2 font-sans text-[13px] font-semibold text-foreground shadow-[0_1.5px_0_var(--border)]">
      {children}
    </kbd>
  );
}

export function ShortcutList({ columns = 2 }: { columns?: 1 | 2 }) {
  const groups = Array.from(new Set(SHORTCUTS.map((s) => s.group)));
  return (
    <div className={columns === 2 ? "grid gap-x-10 gap-y-6 sm:grid-cols-2" : "grid gap-6"}>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-primary uppercase">{g}</h3>
          <ul>
            {SHORTCUTS.filter((s) => s.group === g).map((s: Shortcut) => (
              <li key={s.label} className="flex items-center justify-between gap-4 border-b border-border py-2.5 text-[14px] last:border-0">
                <span>{s.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {s.keys.map((k) => (
                    <Key key={k}>{k}</Key>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Keyboard shortcuts</DialogTitle>
          <DialogDescription>Click the grey area around the device first. While you're typing inside a page, keys go to the page.</DialogDescription>
        </DialogHeader>
        <ShortcutList />
      </DialogContent>
    </Dialog>
  );
}
