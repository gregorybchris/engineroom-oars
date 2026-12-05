// Builds the page's data from database.csv. Nothing is written.
import fs from "node:fs";
import path from "node:path";
import type { SiteClub, SiteData } from "../src/site/types.ts";
import { parseCsv } from "./csv.ts";

const httpUrl = (u: string | undefined): string | null => (u && /^https?:\/\//i.test(u) ? u : null);

/**
 * `svgUrl` turns a path such as `svgs/foo.svg` into the URL the page should load, or null if the
 * file is missing. The dev server and the static build serve SVGs from different places.
 */
export function buildSiteData(root: string, svgUrl: (rel: string) => string | null): SiteData {
  const rows = parseCsv(fs.readFileSync(path.join(root, "database.csv"), "utf8"));
  const clubs = rows.map((r): SiteClub => {
    const rel = r.svg ?? "";
    // Only files inside svgs/ are ever shown.
    const ok = /^svgs\/[^/]+\.svg$/.test(rel);
    return {
      slug: r.slug!,
      name: r.name || r.slug!,
      aliases: [],
      country: r.country || "Unknown",
      location: (r.location ?? "").trim(),
      category: r.category ?? "",
      website: httpUrl(r.website),
      svg: ok ? svgUrl(rel) : null,
    };
  });
  return { clubs };
}
