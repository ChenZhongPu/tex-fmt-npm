import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadConfig, validateConfig } from "./read-config.mjs";
import { resolvePackageVersion } from "./package-version.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const upstreamDir = path.resolve(ROOT, process.env.UPSTREAM_DIR ?? "upstream");
const distDir = path.resolve(ROOT, process.env.DIST_DIR ?? "dist");
const upstreamRef = (process.env.UPSTREAM_REF ?? "").trim();
const upstreamVersion = (process.env.UPSTREAM_VERSION ?? "").trim();
const upstreamCommit = (process.env.UPSTREAM_COMMIT ?? "").trim();

if (!upstreamRef || !upstreamVersion) {
  throw new Error("UPSTREAM_REF and UPSTREAM_VERSION are required");
}

const config = loadConfig();
validateConfig(config, { strict: true });
const packageVersion = resolvePackageVersion(
  upstreamVersion,
  process.env.PACKAGE_VERSION ?? process.env.NPM_VERSION ?? ""
);

const generatedFiles = fs.existsSync(distDir) ? fs.readdirSync(distDir) : [];
for (const required of ["tex_fmt.js", "tex_fmt_bg.wasm", "tex_fmt.d.ts"]) {
  if (!generatedFiles.includes(required)) {
    throw new Error(`WASM output is missing ${required}`);
  }
}

const template = JSON.parse(
  fs.readFileSync(path.join(ROOT, "package.template.json"), "utf8")
);
template.name = config.packageName;
template.version = packageVersion;
template.repository = {
  type: "git",
  url: config.repositoryUrl
};
template.homepage = `https://github.com/${config.upstreamRepository}`;
template.bugs = {
  url: `${config.repositoryUrl.replace(/\/$/, "")}/issues`
};
template["x-upstream"] = {
  repository: `https://github.com/${config.upstreamRepository}`,
  ref: upstreamRef,
  version: upstreamVersion,
  packageVersion,
  commit: upstreamCommit || "unknown"
};

const packageReadme = fs
  .readFileSync(path.join(ROOT, "PACKAGE_README.md"), "utf8")
  .replaceAll("@your-npm-scope/tex-fmt", config.packageName);
fs.writeFileSync(path.join(distDir, "README.md"), packageReadme);

const generatedTypes = fs.readFileSync(
  path.join(distDir, "tex_fmt.d.ts"),
  "utf8"
);
const hasUpstreamVersion = /^export\s+function\s+version\s*\(/m.test(
  generatedTypes
);

const indexSource =
  config.wasmTarget === "bundler"
    ? hasUpstreamVersion
      ? 'export { main, version } from "./tex_fmt.js";\n'
      : `export { main } from "./tex_fmt.js";\nexport const version = () => "v${upstreamVersion}";\n`
    : hasUpstreamVersion
      ? 'export { default, main, version } from "./tex_fmt.js";\n'
      : `export { default } from "./tex_fmt.js";\nexport { main } from "./tex_fmt.js";\nexport const version = () => "v${upstreamVersion}";\n`;
const indexTypes =
  config.wasmTarget === "bundler"
    ? "export function main(text: string, config: string): any;\nexport function version(): string;\n"
    : "export default function init(moduleOrPath?: unknown): Promise<unknown>;\nexport function main(text: string, config: string): any;\nexport function version(): string;\n";
fs.writeFileSync(path.join(distDir, "index.js"), indexSource);
fs.writeFileSync(path.join(distDir, "index.d.ts"), indexTypes);

const licenseCandidates = ["LICENSE", "LICENSE.txt", "COPYING"];
const licenseName = licenseCandidates.find((candidate) =>
  fs.existsSync(path.join(upstreamDir, candidate))
);
if (!licenseName) {
  throw new Error("Could not find an upstream license file");
}
fs.copyFileSync(
  path.join(upstreamDir, licenseName),
  path.join(distDir, "LICENSE")
);

const commit = upstreamCommit || (() => {
  try {
    return execFileSync("git", ["-C", upstreamDir, "rev-parse", "HEAD"], {
      encoding: "utf8"
    }).trim();
  } catch {
    return "unknown";
  }
})();

const upstreamUrl = `https://github.com/${config.upstreamRepository}/tree/${encodeURIComponent(upstreamRef)}`;
const upstreamText = `# Upstream source\n\n- Repository: https://github.com/${config.upstreamRepository}\n- Release tag: ${upstreamRef}\n- Upstream version: ${upstreamVersion}\n- npm package version: ${packageVersion}\n- Commit: ${commit}\n- Source: ${upstreamUrl}\n`;
fs.writeFileSync(path.join(distDir, "UPSTREAM.md"), upstreamText);
fs.writeFileSync(
  path.join(distDir, "package.json"),
  `${JSON.stringify(template, null, 2)}\n`
);

console.log(`Prepared ${config.packageName}@${packageVersion} from upstream ${upstreamVersion} in ${distDir}`);
