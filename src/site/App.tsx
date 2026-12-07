import { useVirtualizer } from "@tanstack/react-virtual";
import { SearchX } from "lucide-react";
import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Blade } from "@/components/Blade";
import { Place } from "@/site/components/Place";
import { Providers } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";
import { useData } from "@/lib/data";
import { cn } from "@/lib/utils";
import { ClubSheet } from "./components/ClubSheet";
import { SiteShell } from "./components/SiteShell";
import { SiteToolbar } from "./components/SiteToolbar";
import { applyFilters, order, useUrlState } from "./filters";
import { About } from "./pages/About";
import { Contact } from "./pages/Contact";
import { usePage } from "./router";
import { SITE_DATA_URL, type SiteClub, type SiteData } from "./types";

const NONE: SiteClub[] = [];

/** Columns for the width of the list: two on phones, up to five on wide screens. */
const columnsFor = (w: number) => (w >= 1200 ? 5 : w >= 900 ? 4 : w >= 600 ? 3 : 2);

const Card = memo(function Card({ club, onOpen }: { club: SiteClub; onOpen: (slug: string) => void }) {
  return (
    <button
      type="button"
      data-card
      onClick={() => onOpen(club.slug)}
      className="group/card flex min-w-0 cursor-pointer flex-col rounded-card text-left outline-offset-2"
    >
      <span
        className={cn(
          "relative block rounded-card border p-2.5 transition-[border-color,box-shadow] sm:p-3",
          club.svg ? "border-border bg-sunken group-hover/card:border-border-strong group-hover/card:shadow-input" : "border-dashed border-border group-hover/card:border-border-strong",
        )}
      >
        <Blade img={club.svg} />
        {!club.svg && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">No design yet</span>
          </span>
        )}
      </span>
      <span className="mt-2 break-words px-0.5 text-[13.5px] font-semibold leading-[18px] tracking-tight text-fg">{club.name}</span>
      <span className="mt-0.5 px-0.5 text-[12px] text-muted"><Place club={club} wrap /></span>
    </button>
  );
});

function Browse({ data, error }: { data: SiteData | null; error: string | null }) {
  const { filters, open, update, setFacet, clear, setOpen, activeCount } = useUrlState();
  const clubs = data?.clubs ?? NONE;
  const search = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [cols, setCols] = useState(2);

  const deferred = useDeferredValue(filters);
  const list = useMemo(() => order(applyFilters(clubs, deferred), deferred.sort, deferred.q, deferred.seed), [clubs, deferred]);
  const opened = useMemo(() => clubs.find((c) => c.slug === open) ?? null, [clubs, open]);
  const rows = useMemo(() => {
    const out: SiteClub[][] = [];
    for (let i = 0; i < list.length; i += cols) out.push(list.slice(i, i + cols));
    return out;
  }, [list, cols]);

  // The intro and toolbar sit above the list and can wrap, so measure where the list starts and how wide it is.
  useLayoutEffect(() => {
    const el = listTop.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const measure = () => {
      setOffset(el.offsetTop);
      setCols(columnsFor(el.clientWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const child of box.children) ro.observe(child);
    return () => ro.disconnect();
  }, [data]);

  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => 160,
    overscan: 3,
    scrollMargin: offset,
  });

  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else scroller.current?.scrollTo({ top: 0 });
  }, [deferred]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(e.target.tagName));
      const slash = e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey;
      const cmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if ((!slash && !cmdK) || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      search.current?.focus();
      search.current?.select();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const onOpen = useCallback((slug: string | null) => setOpen(slug), [setOpen]);

  // An address for a club we don't have, such as /not-a-club, falls back to the list.
  useEffect(() => {
    if (data && open && !opened) setOpen(null);
  }, [data, open, opened, setOpen]);

  return (
    <>
      <SiteShell ref={scroller} page="browse">
        {!data ? (
          <Empty>{error ? `Could not load the clubs: ${error}` : "Loading"}</Empty>
        ) : (
          <div className="mx-auto w-full max-w-[1480px]">
            <div className="dotted-b sticky top-0 z-20 bg-surface/95 px-4 py-3 backdrop-blur md:px-6">
              <SiteToolbar ref={search} clubs={clubs} filters={filters} shown={list.length} activeCount={activeCount} update={update} setFacet={setFacet} clear={clear} />
            </div>
            <div ref={listTop} className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] md:px-6">
              {list.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-20 text-center">
                  <SearchX className="size-6 text-subtle" strokeWidth={1.5} />
                  <div>
                    <div className="text-[14px] font-medium">No clubs match</div>
                    <div className="mt-0.5 text-[13px] text-muted">Try another spelling, or remove a filter.</div>
                  </div>
                  <Button onClick={clear}>Clear filters</Button>
                </div>
              ) : (
                <div className="relative" style={{ height: virtual.getTotalSize() }}>
                  {virtual.getVirtualItems().map((v) => (
                    <div
                      key={v.key}
                      ref={virtual.measureElement}
                      data-index={v.index}
                      className="absolute inset-x-0 top-0 grid gap-x-3 pt-4 sm:gap-x-4"
                      style={{ transform: `translateY(${v.start - offset}px)`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                    >
                      {rows[v.index]!.map((c) => <Card key={c.slug} club={c} onOpen={onOpen} />)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SiteShell>
      <ClubSheet club={opened} list={list} onOpen={onOpen} />
    </>
  );
}

/** The list at /, a club at /<slug>, and the About and Contact pages. */
function Site() {
  const page = usePage();
  const { data, error } = useData<SiteData>(SITE_DATA_URL);
  useEffect(() => {
    document.title = page === "about" ? "About · EngineRoom Oars" : page === "contact" ? "Contact · EngineRoom Oars" : "EngineRoom Oars";
  }, [page]);
  if (page === "about") return <SiteShell page="about"><About /></SiteShell>;
  // The form waits for the data, so a link from a club can fill in what we know about it.
  if (page === "contact") return <SiteShell page="contact">{data ? <Contact clubs={data.clubs} /> : <Empty>{error ?? "Loading"}</Empty>}</SiteShell>;
  return <Browse data={data} error={error} />;
}

export function App() {
  return (
    <Providers>
      <Site />
    </Providers>
  );
}
