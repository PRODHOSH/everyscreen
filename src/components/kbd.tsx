import { cn } from "@/lib/utils";

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-current/20 px-1 font-mono text-[10px] font-medium leading-none opacity-80",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
