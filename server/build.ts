import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { SITE_DATA_URL } from "../src/site/types.ts";
import { buildSiteData } from "./site.ts";

/**
 * `vite build` makes the site: index.html, site-data.json and the SVGs it shows.
 */
export function siteBuild(root: string): Plugin {
  return {
    name: "oars-site-build",
    apply: "build",
    generateBundle() {
      const svgs: string[] = [];
      const data = buildSiteData(root, (rel) => {
        if (!fs.existsSync(path.join(root, rel))) return null;
        svgs.push(rel);
        return `/${rel}`;
      });
      this.emitFile({ type: "asset", fileName: SITE_DATA_URL.slice(1), source: JSON.stringify(data) });
      for (const rel of svgs) this.emitFile({ type: "asset", fileName: rel, source: fs.readFileSync(path.join(root, rel)) });
    },
  };
}
