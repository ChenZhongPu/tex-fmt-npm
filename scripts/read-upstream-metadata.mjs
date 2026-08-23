import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolvePackageVersion } from "./package-version.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const upstreamDir = path.resolve(ROOT, process.env.UPSTREAM_DIR ?? "upstream");
const upstreamRef = (process.env.UPSTREAM_REF ?? "").trim();

if (!upstreamRef) {
  throw new Error("UPSTREAM_REF is required");
}

const cargoToml = fs.readFileSync(path.join(upstreamDir, "Cargo.toml"), "utf8");
const packageSection = cargoToml
  .split(/^\[/m)
  .find((section) => section.startsWith("package]"));
const packageVersion = packageSection?.match(/^version\s*=\s*"([^"]+)"/m)?.[1];

if (!packageVersion) {
  throw new Error("Could not read the package version from upstream Cargo.toml");
}

const lockPath = path.join(upstreamDir, "Cargo.lock");
const lockText = fs.existsSync(lockPath) ? fs.readFileSync(lockPath, "utf8") : "";
const wasmBindgenBlock = lockText
  .split(/^\[\[package\]\]\s*$/m)
  .find((block) => /^name\s*=\s*"wasm-bindgen"\s*$/m.test(block));
const wasmBindgenVersion = wasmBindgenBlock?.match(
  /^version\s*=\s*"([^"]+)"/m
)?.[1];

if (!wasmBindgenVersion) {
  throw new Error("Could not find wasm-bindgen in upstream Cargo.lock");
}

const normalizedRef = upstreamRef
  .replace(/^refs\/tags\//, "")
  .replace(/^v/, "");
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(normalizedRef)) {
  throw new Error(
    `UPSTREAM_REF must be a release tag such as v${packageVersion}; received ${upstreamRef}`
  );
}
if (normalizedRef !== packageVersion) {
  throw new Error(
    `Upstream tag ${upstreamRef} does not match Cargo package version ${packageVersion}`
  );
}

const resolvedPackageVersion = resolvePackageVersion(
  packageVersion,
  process.env.NPM_VERSION ?? ""
);

let commit = "unknown";
try {
  commit = execFileSync("git", ["-C", upstreamDir, "rev-parse", "HEAD"], {
    encoding: "utf8"
  }).trim();
} catch {
  // A source archive may not contain a .git directory. The build is still valid.
}

const values = {
  tag: upstreamRef,
  version: packageVersion,
  package_version: resolvedPackageVersion,
  wasm_bindgen_version: wasmBindgenVersion,
  commit
};

if (process.env.GITHUB_OUTPUT) {
  const output = Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `${output}\n`);
}

console.log(JSON.stringify(values, null, 2));
