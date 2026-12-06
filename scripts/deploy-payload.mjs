/**
 * Builds the request payloads used to publish this Worker to Cloudflare.
 *
 * The usual path is `npx wrangler deploy`. That path is tied to whichever
 * account the Wrangler CLI is logged into. This script produces the same
 * thing as raw API payloads, so the Worker can be published to any account
 * whose credentials you hold — including one reached through a Cloudflare
 * API token or an MCP connector session.
 *
 * Steps:
 *   1. npx wrangler deploy --dry-run --outdir dist   (bundle only)
 *   2. node scripts/deploy-payload.mjs                 (this script)
 *   3. PUT  the script, POST the subdomain, POST the deployment
 *
 * Outputs .deploy/args-upload.json, args-subdomain.json, args-deployment.json
 * and args-subdomain-check.json, each ready to hand to an API client.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".deploy");
const bundlePath = join(root, "dist", "worker.js");

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "3a1bde4dfab895fc44962d7370de6efc";
const WORKER_NAME = process.env.WORKER_NAME || "english-desk-ssc";
const KV_NAMESPACE_ID = process.env.KV_NAMESPACE_ID || "8d7c412931ca4274874d0ac6b8cfee10";
const COMPATIBILITY_DATE = process.env.COMPATIBILITY_DATE || "2026-12-03";

// A single self-contained module. Wrangler's own output splits the markdown
// into separate text modules, which only works when every part is uploaded
// together; inlining them keeps the upload to one part.
if (process.env.SKIP_BUILD !== "1") {
  await esbuild.build({
    entryPoints: [join(root, "src", "index.ts")],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    loader: { ".md": "text" },
    outfile: bundlePath,
    logLevel: "warning",
  });
}

if (!existsSync(bundlePath)) {
  throw new Error(`bundle not found at ${bundlePath}`);
}

const bundle = readFileSync(bundlePath, "utf8");
mkdirSync(outDir, { recursive: true });

const write = (name, value) => {
  const file = join(outDir, name);
  writeFileSync(file, JSON.stringify(value), "utf8");
  console.log(`wrote ${file}`);
};

const metadata = {
  main_module: "index.js",
  bindings: [
    { type: "kv_namespace", name: "PROGRESS", namespace_id: KV_NAMESPACE_ID },
    { type: "plain_text", name: "ENVIRONMENT", text: "production" },
  ],
  compatibility_date: COMPATIBILITY_DATE,
  observability: { enabled: true },
};

// The bundle is embedded as a JSON string literal, so the receiving runtime
// can rebuild it byte-for-byte before uploading.
write("args-upload.json", {
  code: `async () => {
  const bundle = ${JSON.stringify(bundle)};
  const metadata = ${JSON.stringify(metadata)};
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("index.js", new Blob([bundle], { type: "application/javascript+module" }), "index.js");
  const r = await cloudflare.request({ method: "PUT", path: "/accounts/" + accountId + "/workers/scripts/" + ${JSON.stringify(WORKER_NAME)}, body: form });
  return { success: r.success, errors: r.errors, id: r.result && r.result.id, etag: r.result && r.result.etag, created_on: r.result && r.result.created_on };
}`,
});

write("args-subdomain.json", {
  code: `async () => {
  const r = await cloudflare.request({ method: "POST", path: "/accounts/" + accountId + "/workers/scripts/" + ${JSON.stringify(WORKER_NAME)} + "/subdomain", body: { enabled: true, previews_enabled: false } });
  return { success: r.success, errors: r.errors, result: r.result };
}`,
});

write("args-deployment.json", {
  code: `async () => {
  const versions = await cloudflare.request({ method: "GET", path: "/accounts/" + accountId + "/workers/scripts/" + ${JSON.stringify(WORKER_NAME)} + "/versions" });
  const items = (versions.result && versions.result.items) || [];
  if (!items.length) return { error: "no uploaded version to deploy" };
  const latest = items[0];
  const r = await cloudflare.request({ method: "POST", path: "/accounts/" + accountId + "/workers/scripts/" + ${JSON.stringify(WORKER_NAME)} + "/deployments", body: { versions: [{ version_id: latest.id, percentage: 100 }] } });
  return { success: r.success, errors: r.errors, version: latest.id, deployments: r.result && r.result.deployments };
}`,
});

write("args-subdomain-check.json", {
  code: `async () => {
  const r = await cloudflare.request({ method: "GET", path: "/accounts/" + accountId + "/workers/subdomain" });
  return { subdomain: r.result && r.result.subdomain };
}`,
});

console.log(`bundle: ${bundle.length} bytes -> ${bundlePath}`);
console.log(`worker: ${WORKER_NAME}  account: ${ACCOUNT_ID}  kv: ${KV_NAMESPACE_ID}`);

// Cloudflare caps a Worker script at 1 MiB on the Free plan. Fail loudly here
// rather than letting the upload die with an opaque API error.
const LIMIT = 1024 * 1024;
if (bundle.length > LIMIT) {
  console.error(
    `\nERROR: bundle is ${bundle.length} bytes, over the ${LIMIT}-byte Worker script limit.`,
  );
  process.exit(1);
}
if (bundle.length > LIMIT * 0.85) {
  console.warn(
    `\nWARNING: bundle is ${bundle.length} bytes, within 15% of the ${LIMIT}-byte limit.`,
  );
}
