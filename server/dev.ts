import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { SITE_DATA_URL } from "../src/site/types.ts";
import { buildSiteData } from "./site.ts";

/** Dev server: serves the page's data and the SVGs, and reloads when either changes. */
export function siteDev(root: string): Plugin {
  const svgDir = path.join(root, "svgs") + path.sep;
  return {
    name: "oars-site-dev",
    apply: "serve",
    configureServer(server) {
      let cache: string | null = null;
      let timer: NodeJS.Timeout | undefined;
      const changed = () => {
        cache = null;
        clearTimeout(timer);
        timer = setTimeout(() => server.ws.send("oars:data"), 400);
      };
      const watchers = [fs.watch(root, (_e, f) => f === "database.csv" && changed())];
      if (fs.existsSync(svgDir)) watchers.push(fs.watch(svgDir, changed));
      server.httpServer?.once("close", () => watchers.forEach((w) => w.close()));

      const url = (rel: string) => {
        const st = fs.statSync(path.join(root, rel), { throwIfNoEntry: false });
        return st ? `/${rel}?v=${Math.round(st.mtimeMs)}` : null;
      };
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url ?? "/", "http://localhost");
        if (pathname === SITE_DATA_URL) {
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-store");
          try {
            res.end((cache ??= JSON.stringify(buildSiteData(root, url))));
          } catch (e) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
          }
          return;
        }
        if (!pathname.startsWith("/svgs/")) return next();
        const file = path.resolve(root, decodeURIComponent(pathname.slice(1)));
        if (!file.startsWith(svgDir) || !file.endsWith(".svg") || !fs.existsSync(file)) {
          res.statusCode = 404;
          return res.end("Not found");
        }
        res.setHeader("content-type", "image/svg+xml");
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}
