import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.resolve(ROOT, process.env.DIST_DIR ?? "dist");
const requireDist = process.argv.includes("--require-dist");
const nodeSmokeIndex = process.argv.indexOf("--node-smoke-dir");
const nodeSmokeDir =
  nodeSmokeIndex === -1
    ? null
    : path.resolve(ROOT, process.argv[nodeSmokeIndex + 1]);

if (!fs.existsSync(distDir)) {
  if (requireDist) {
    throw new Error(`Generated package directory does not exist: ${distDir}`);
  }
  console.log("Smoke test skipped: no generated package directory");
  process.exit(0);
}

const packagePath = path.join(distDir, "package.json");
const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
for (const required of [
  "index.js",
  "index.d.ts",
  "tex_fmt.js",
  "tex_fmt_bg.wasm",
  "tex_fmt.d.ts",
  "README.md",
  "LICENSE",
  "UPSTREAM.md"
]) {
  const filePath = path.join(distDir, required);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
    throw new Error(`Published package is missing a non-empty ${required}`);
  }
}

if (!packageJson.name || !packageJson.version || !packageJson.repository?.url) {
  throw new Error("Generated package.json is missing name, version, or repository");
}

if (
  !Array.isArray(packageJson.sideEffects) ||
  !packageJson.sideEffects.includes("./tex_fmt.js")
) {
  throw new Error("Generated package.json must preserve tex_fmt.js side effects");
}

const indexSource = fs.readFileSync(path.join(distDir, "index.js"), "utf8");
const reexportsVersion =
  /\bexport\s*\{[^}]*\bversion\b[^}]*\}\s*from\s*["']\.\/tex_fmt\.js["']/.test(
    indexSource
  );
const definesFallbackVersion = /\bexport\s+const\s+version\b/.test(indexSource);
if (!reexportsVersion && !definesFallbackVersion) {
  throw new Error("Generated package adapter does not expose version()");
}

if (nodeSmokeDir) {
  const nodeEntry = path.join(nodeSmokeDir, "tex_fmt.js");
  if (!fs.existsSync(nodeEntry)) {
    throw new Error(`Node smoke-test output is missing: ${nodeEntry}`);
  }

  const nodePackageJson = path.join(nodeSmokeDir, "package.json");
  if (!fs.existsSync(nodePackageJson)) {
    fs.writeFileSync(nodePackageJson, '{"type":"commonjs"}\n');
  }

  const require = createRequire(import.meta.url);
  const api = require(nodeEntry);
  if (typeof api.default === "function") {
    await api.default();
  }
  if (typeof api.main !== "function") {
    throw new Error("Generated WASM bindings do not export main");
  }
  if (reexportsVersion && typeof api.version !== "function") {
    throw new Error("Generated WASM bindings do not export version");
  }
  if (typeof api.version === "function") {
    const wasmVersion = api.version();
    const expectedVersion = packageJson["x-upstream"]?.version
      ? `v${packageJson["x-upstream"].version}`
      : null;
    if (
      typeof wasmVersion !== "string" ||
      (expectedVersion && wasmVersion !== expectedVersion)
    ) {
      throw new Error(
        `tex-fmt WASM version() returned unexpected value: ${wasmVersion}`
      );
    }
  }

  const input =
    "\\begin{document}\n\\begin{itemize}\n\\item hello\n\\end{itemize}\n\\end{document}\n";
  const result = api.main(input, "");
  if (!result || typeof result.output !== "string") {
    throw new Error("tex-fmt WASM main() did not return an output string");
  }
  if (!result.output.includes("  \\item hello")) {
    throw new Error("tex-fmt WASM smoke test produced unexpected formatting");
  }
}

console.log(`Smoke test passed for ${packageJson.name}@${packageJson.version}`);
