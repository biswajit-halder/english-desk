/**
 * Bundles the Worker into a single self-contained ESM file so the smoke test
 * can import it directly in Node (no dev server, no module resolution of the
 * markdown text modules).
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

await esbuild.build({
  entryPoints: [join(root, "src", "index.ts")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  loader: { ".md": "text" },
  outfile: join(root, "test", ".bundle.mjs"),
  logLevel: "warning",
});

console.log("bundle-test: test/.bundle.mjs");
