import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PAGES } from "./router";
import type { SiteClub } from "./types";

export type Sort = "name" | "country" | "shuffle";
export const FACETS = ["country", "city", "type"] as const;
export type Facet = (typeof FACETS)[number];

export interface Filters {
  q: string;
  sort: Sort;
  /** Picks the order when sort is "shuffle", so a shuffled list can be shared as a link. */
  seed: number;
  facets: Record<Facet, string[]>;
}

export const SORTS: Array<{ value: Sort; label: string }> = [
  { value: "name", label: "Name, A to Z" },
  { value: "country", label: "Country, then city" },
  { value: "shuffle", label: "Shuffled" },
];

/** A new seed for a shuffle: a short positive number, so the link stays short. */
export const newSeed = () => 1 + Math.floor(Math.random() * 999_999);

/** A stable pseudo-random number for a club and seed (FNV-1a), so the same seed gives the same order. */
function shuffleKey(slug: string, seed: number) {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < slug.length; i++) h = Math.imul(h ^ slug.charCodeAt(i), 0x01000193);
  return Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
}

export function valuesOf(c: SiteClub, f: Facet): string[] {
  if (f === "country") return [c.country];
  if (f === "city") return c.location ? [c.location] : [];
  return c.category ? [c.category] : [];
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/['’]/g, "").toLowerCase();

const haystacks = new WeakMap<SiteClub, string>();
function haystack(c: SiteClub) {
  let h = haystacks.get(c);
  if (h === undefined) {
    h = fold([c.name, ...c.aliases, c.location, c.country].join(" \n "));
    haystacks.set(c, h);
  }
  return h;
}

/** Search and filters. `skip` leaves one filter out, so its menu can show useful counts. */
export function applyFilters(clubs: SiteClub[], f: Filters, skip?: Facet): SiteClub[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  const active = FACETS.filter((k) => k !== skip && f.facets[k].length > 0);
  return clubs.filter((c) => {
    for (const k of active) if (!f.facets[k].some((v) => valuesOf(c, k).includes(v))) return false;
    return words.every((w) => haystack(c).includes(w));
  });
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Sorts, then puts name matches first so "tacoma" finds Tacoma Rowing before clubs in Tacoma. */
export function order(clubs: SiteClub[], sort: Sort, q: string, seed = 0): SiteClub[] {
  const name = (a: SiteClub, b: SiteClub) => collator.compare(a.name, b.name);
  const by = sort === "country"
    ? (a: SiteClub, b: SiteClub) => collator.compare(a.country, b.country) || Number(!a.location) - Number(!b.location) || collator.compare(a.location, b.location) || name(a, b)
    : name;
  const sorted = sort === "shuffle"
    ? clubs.map((c) => ({ c, k: shuffleKey(c.slug, seed) })).sort((a, b) => a.k - b.k || name(a.c, b.c)).map((x) => x.c)
    : [...clubs].sort(by);
  const needle = fold(q.trim());
  if (!needle) return sorted;
  const rank = (c: SiteClub) => {
    const n = fold(c.name);
    return n.startsWith(needle) ? 0 : n.includes(needle) ? 1 : 2;
  };
  return sorted.map((c) => ({ c, r: rank(c) })).sort((a, b) => a.r - b.r).map((x) => x.c);
}

const EMPTY = () => Object.fromEntries(FACETS.map((k) => [k, []])) as unknown as Filters["facets"];
export const DEFAULTS = (): Filters => ({ q: "", sort: "name", seed: 0, facets: EMPTY() });

/** A club's own address is /<slug>. Slugs are lowercase words joined by hyphens. */
const SLUG_PATH = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

function read(): { filters: Filters; open: string | null } {
  const p = new URLSearchParams(location.search);
  const f = DEFAULTS();
  f.q = p.get("q") ?? "";
  f.sort = SORTS.find((s) => s.value === p.get("sort"))?.value ?? "name";
  if (f.sort === "shuffle") f.seed = Number(p.get("seed")) || newSeed();
  for (const k of FACETS) f.facets[k] = p.getAll(k);
  // /<slug> opens a club. ?club=<slug> still works for older links, and is rewritten to /<slug>.
  const slug = location.pathname.match(SLUG_PATH)?.[1];
  const page = slug && (PAGES as readonly string[]).includes(slug);
  return { filters: f, open: page ? null : (slug ?? p.get("club")) };
}

/** The address for a view: /<slug> when a club is open, then any search and filters. */
export function urlFor(filters: Filters, open: string | null) {
  const p = new URLSearchParams();
  if (filters.q) p.set("q", filters.q);
  if (filters.sort !== "name") p.set("sort", filters.sort);
  if (filters.sort === "shuffle") p.set("seed", String(filters.seed));
  for (const k of FACETS) for (const v of filters.facets[k]) p.append(k, v);
  const qs = p.toString();
  return `/${open ?? ""}${qs ? `?${qs}` : ""}`;
}

/**
 * Filters and the open club, kept in the URL so a search or a club can be shared as a link.
 * Opening a club or shuffling adds a history entry, so the phone's Back button closes the club
 * or returns to the previous order.
 */
export function useUrlState() {
  const [state, setState] = useState(read);
  const { filters, open } = state;
  const was = useRef(open);
  const wasSeed = useRef(filters.sort === "shuffle" ? filters.seed : 0);

  useEffect(() => {
    const url = urlFor(filters, open);
    const opened = open !== null && was.current === null;
    was.current = open;
    const seed = filters.sort === "shuffle" ? filters.seed : 0;
    const shuffled = seed !== 0 && seed !== wasSeed.current;
    wasSeed.current = seed;
    if (location.pathname + location.search === url) return; // Back, Forward or first load: already there
    if (opened) history.pushState({ sheet: true }, "", url);
    // Each shuffle gets its own entry, so Back returns to the order before it.
    else if (shuffled) history.pushState(null, "", url);
    else history.replaceState(history.state, "", url);
  }, [filters, open]);

  useEffect(() => {
    const on = () => setState(read());
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);

  const update = useCallback((patch: Partial<Filters>) => setState((s) => ({ ...s, filters: { ...s.filters, ...patch } })), []);
  const setFacet = useCallback(
    (k: Facet, v: string[]) => setState((s) => ({ ...s, filters: { ...s.filters, facets: { ...s.filters.facets, [k]: v } } })),
    [],
  );
  const clear = useCallback(() => setState((s) => ({ ...s, filters: { ...DEFAULTS(), sort: s.filters.sort, seed: s.filters.seed } })), []);
  const setOpen = useCallback((slug: string | null) => {
    // Closing a club we opened here goes back, so Back doesn't reopen it afterwards.
    if (slug === null && history.state?.sheet) history.back();
    else setState((s) => ({ ...s, open: slug }));
  }, []);
  const activeCount = useMemo(() => FACETS.reduce((n, k) => n + filters.facets[k].length, 0), [filters.facets]);
  return { filters, open, update, setFacet, clear, setOpen, activeCount };
}
