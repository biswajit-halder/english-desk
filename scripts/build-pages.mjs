/**
 * Builds the Cloudflare Pages deployment output.
 *
 * Pages advanced mode reads a single `_worker.js` from the build output
 * directory. esbuild inlines the markdown chapters as text so the Function is
 * self-contained, with no runtime asset fetch.
 */
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [join(root, "src", "index.ts")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  loader: { ".md": "text" },
  outfile: join(outDir, "_worker.js"),
  logLevel: "warning",
});

console.log("built dist/_worker.js for Cloudflare Pages");
