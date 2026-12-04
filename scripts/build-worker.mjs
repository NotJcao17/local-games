import { build } from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { mime } from "../server/node-adapter.mjs";

const root = "dist/client";
const manifestPath = ".openai/hosting.json";
const entries = readdirSync(root, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile());
const assets = {};
for (const entry of entries) {
  const path = join(entry.parentPath, entry.name);
  const route = "/" + path.replaceAll("\\", "/").slice(root.length + 1);
  assets[route] = [mime[extname(path)] ?? "application/octet-stream", readFileSync(path).toString("base64")];
}
await build({
  entryPoints: ["server/worker.mjs"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  plugins: [{
    name: "ronda-assets",
    setup(plugin) {
      plugin.onResolve({ filter: /^ronda:assets$/ }, args => ({ path: args.path, namespace: "ronda-assets" }));
      plugin.onLoad({ filter: /.*/, namespace: "ronda-assets" }, () => ({ contents: "export const assets = " + JSON.stringify(assets) }));
    },
  }],
});
if (existsSync(manifestPath)) {
  mkdirSync("dist/.openai", { recursive: true });
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.d1 = "DB";
  manifest.r2 = null;
  writeFileSync("dist/.openai/hosting.json", JSON.stringify(manifest, null, 2) + "\n");
  cpSync("drizzle", "dist/.openai/drizzle", { recursive: true });
}
