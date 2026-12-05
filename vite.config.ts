import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { siteBuild } from "./server/build.ts";
import { siteDev } from "./server/dev.ts";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss(), siteDev(here), siteBuild(here)],
  resolve: { alias: [{ find: "@/", replacement: path.join(here, "src") + "/" }] },
  server: { port: 5180, strictPort: true },
  build: { rollupOptions: { input: path.join(here, "index.html") } },
});
