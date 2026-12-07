import { ArrowUpDown, Search, Shuffle, X } from "lucide-react";
import { forwardRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Input } from "@/components/ui/misc";
import { MultiSelect, type Choice } from "@/components/ui/multi-select";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { flag } from "@/lib/flag";
import { applyFilters, FACETS, newSeed, SORTS, valuesOf, type Facet, type Filters, type Sort } from "../filters";
import type { SiteClub } from "../types";

const LABEL: Record<Facet, string> = { country: "Country", city: "City", type: "Club type" };

/** Choices for each filter. Counts reflect the search and every other filter. */
function useChoices(clubs: SiteClub[], filters: Filters) {
  return useMemo(() => {
    const out = {} as Record<Facet, Choice[]>;
    for (const f of FACETS) {
      const counts = new Map<string, number>(filters.facets[f].map((v) => [v, 0]));
      for (const c of applyFilters(clubs, filters, f)) for (const v of valuesOf(c, f)) counts.set(v, (counts.get(v) ?? 0) + 1);
      out[f] = [...counts]
        .map(([value, count]) => ({ value, count, label: value, icon: f === "country" ? <span aria-hidden>{flag(value)}</span> : undefined }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    }
    return out;
  }, [clubs, filters]);
}

export const SiteToolbar = forwardRef<
  HTMLInputElement,
  {
    clubs: SiteClub[];
    filters: Filters;
    shown: number;
    activeCount: number;
    update: (p: Partial<Filters>) => void;
    setFacet: (f: Facet, v: string[]) => void;
    clear: () => void;
  }
>(function SiteToolbar({ clubs, filters, shown, activeCount, update, setFacet, clear }, searchRef) {
  const choices = useChoices(clubs, filters);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        {/* 16px text on phones, so iOS doesn't zoom in when the field gets focus. */}
        <Input
          ref={searchRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search clubs"
          placeholder="Search clubs or places"
          value={filters.q}
          onChange={(e) => update({ q: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key !== "Escape") return;
            if (filters.q) update({ q: "" });
            else e.currentTarget.blur();
          }}
          className="h-11 pl-9 pr-11 text-[16px] sm:h-10 sm:text-[14px]"
        />
        {filters.q ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => update({ q: "" })}
            className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 sm:right-1.5 sm:size-8 cursor-pointer items-center justify-center rounded-[6px] text-subtle hover:bg-hover hover:text-fg"
          >
            <X className="size-4" />
          </button>
        ) : (
          <Kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>
        )}
      </div>

      {/* Every control stays on screen: rows wrap, nothing scrolls sideways or gets cut off.
          Phones get the filters on one line and the count and sort on the next, with 40px touch targets.
          scripts/site-shots.ts checks this at every common phone width. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {FACETS.map((f) => (
            <MultiSelect
              key={f}
              label={LABEL[f]}
              value={filters.facets[f]}
              onChange={(v) => setFacet(f, v)}
              choices={choices[f]}
              searchable
              className="min-h-10 sm:min-h-8"
            />
          ))}
          {(activeCount > 0 || filters.q) && (
            <Button variant="ghost" onClick={clear} className="h-10 px-2 sm:h-8">
              <X /> Clear
            </Button>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3 sm:ml-auto sm:justify-end">
          <span className="num whitespace-nowrap text-[12px] text-muted" aria-live="polite">
            {shown.toLocaleString()} {shown === 1 ? "club" : "clubs"}
          </span>
          <div className="flex min-w-0 items-center gap-1.5">
            <ArrowUpDown className="size-3.5 shrink-0 text-subtle" aria-hidden />
            <Select
              aria-label="Sort by"
              value={filters.sort}
              onChange={(v) => update(v === "shuffle" ? { sort: "shuffle", seed: newSeed() } : { sort: v as Sort })}
              options={SORTS}
              className="h-10 w-auto sm:h-8"
            />
            {/* Each press gives a new order. The seed is in the URL, so a shuffled list can be shared. */}
            <Tip label="Shuffle">
              <Button
                size="icon"
                aria-label="Shuffle clubs"
                aria-pressed={filters.sort === "shuffle"}
                onClick={() => update({ sort: "shuffle", seed: newSeed() })}
                className="size-10 sm:size-8 aria-pressed:text-fg"
              >
                <Shuffle />
              </Button>
            </Tip>
          </div>
        </div>
      </div>
    </div>
  );
});
