import fs from "node:fs";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";
import { POST as uploadPhoto } from "../api/upload.ts";
import { SITE_DATA_URL } from "../src/site/types.ts";
import { buildSiteData } from "./site.ts";

/** Dev server: serves the page's data and the SVGs, and reloads when either changes. */
export function siteDev(root: string): Plugin {
  const svgDir = path.join(root, "svgs") + path.sep;
  return {
    name: "oars-site-dev",
    apply: "serve",
    configureServer(server) {
      // The Blob token, from .env.local (`vercel env pull .env.local`), for the photo upload route below.
      process.env.BLOB_READ_WRITE_TOKEN ??= loadEnv(server.config.mode, root, "BLOB_").BLOB_READ_WRITE_TOKEN;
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
        if (pathname === "/api/upload" && req.method === "POST") {
          // Same function Vercel runs in production.
          const chunks: Buffer[] = [];
          req.on("data", (c: Buffer) => chunks.push(c));
          req.on("end", async () => {
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
            const r = await uploadPhoto(new Request(`http://${req.headers.host}${req.url}`, { method: "POST", headers, body: Buffer.concat(chunks) }));
            res.statusCode = r.status;
            res.setHeader("content-type", "application/json");
            res.end(await r.text());
          });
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
