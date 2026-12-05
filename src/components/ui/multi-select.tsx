import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export interface Choice {
  value: string;
  label: string;
  count: number;
  /** Small element before the label, such as a flag. */
  icon?: React.ReactNode;
  help?: string;
}

const LIMIT = 80;
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Filter button that opens a searchable checklist. Keyboard support comes from Radix and cmdk. */
export function MultiSelect({
  label,
  value,
  onChange,
  choices,
  searchable,
  className,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  choices: Choice[];
  searchable?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // Choices picked before opening go first. The order stays put while the menu is open.
  const [pinned, setPinned] = useState<string[]>([]);

  const matches = useMemo(() => {
    const needle = fold(q.trim());
    const hits = needle ? choices.filter((c) => fold(c.label).includes(needle)) : choices;
    return [...hits].sort((a, b) => Number(pinned.includes(b.value)) - Number(pinned.includes(a.value)));
  }, [choices, q, pinned]);
  const shown = matches.slice(0, LIMIT);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const summary = value.length === 1 ? (choices.find((c) => c.value === value[0])?.label ?? value[0]) : String(value.length);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setQ("");
        if (o) setPinned(value);
      }}
    >
      <Popover.Trigger
        aria-label={value.length ? `${label}: ${summary}` : label}
        className={cn(
          "inline-flex min-h-8 max-w-full shrink-0 cursor-pointer items-center gap-1.5 rounded-field py-1 text-left border border-border bg-surface pl-2.5 pr-2 text-[13px] font-medium text-fg shadow-input outline-none transition-[background-color,border-color,box-shadow] hover:bg-hover focus-visible:border-accent focus-visible:ring-[3px] focus-visible:ring-accent/15 data-[state=open]:border-accent data-[state=open]:ring-[3px] data-[state=open]:ring-accent/15",
          value.length > 0 && "border-border-strong bg-sunken hover:bg-hover",
          className,
        )}
      >
        <span className={cn("shrink-0", value.length && "text-muted")}>{label}</span>
        {/* Long values wrap rather than being cut off. */}
        {value.length > 0 && <span className="num min-w-0 break-words text-accent">{summary}</span>}
        <ChevronDown className="size-3.5 shrink-0 text-subtle" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={5}
          collisionPadding={12}
          className="pop-in z-50 w-72 max-w-[calc(100vw-24px)] overflow-hidden rounded-card border border-border bg-surface shadow-pop outline-none"
        >
          <Command shouldFilter={false} loop label={label} className="outline-none" tabIndex={-1}>
            <div className={cn("dotted-b flex items-center gap-2 px-3", !searchable && "sr-only")}>
              <Search className="size-3.5 shrink-0 text-subtle" />
              <Command.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                placeholder={`Find ${label.toLowerCase()}`}
                className="h-10 min-w-0 flex-1 bg-transparent text-[16px] text-fg sm:text-[13px] outline-none placeholder:text-subtle"
              />
            </div>
            <Command.List className="max-h-[min(320px,50dvh)] overflow-y-auto overscroll-contain p-1">
              {shown.length === 0 && <div className="py-7 text-center text-[13px] text-subtle">No matches</div>}
              {shown.map((c) => {
                const on = value.includes(c.value);
                return (
                  <Command.Item
                    key={c.value}
                    value={c.value}
                    onSelect={() => toggle(c.value)}
                    aria-checked={on}
                    className="flex cursor-pointer select-none items-center gap-2.5 rounded-[7px] px-2 py-1.5 text-[13px] text-fg data-[selected=true]:bg-hover"
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded-[5px] border border-border-strong bg-surface text-primary-fg shadow-input",
                        on && "border-primary bg-primary",
                      )}
                    >
                      {on && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    {c.icon}
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{c.label}</span>
                      {c.help && <span className="block text-[11.5px] leading-4 text-subtle">{c.help}</span>}
                    </span>
                    <span className="num shrink-0 text-[11px] text-subtle">{c.count.toLocaleString()}</span>
                  </Command.Item>
                );
              })}
              {matches.length > LIMIT && (
                <div className="px-2 py-2 text-[12px] text-subtle">{(matches.length - LIMIT).toLocaleString()} more. Type to narrow the list.</div>
              )}
            </Command.List>
          </Command>
          {value.length > 0 && (
            <div className="dotted-t p-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="h-8 w-full cursor-pointer rounded-[7px] text-[13px] font-medium text-muted hover:bg-hover hover:text-fg"
              >
                Clear {value.length === 1 ? "selection" : `${value.length} selections`}
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
