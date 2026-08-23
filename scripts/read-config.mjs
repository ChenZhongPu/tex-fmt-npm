import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = path.join(ROOT, "release.config.json");
const VALID_WASM_TARGETS = new Set(["bundler", "web"]);

export function loadConfig() {
  let config;
  try {
    config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read ${CONFIG_PATH}: ${error.message}`);
  }
  return config;
}

export function validateConfig(config, { strict = false } = {}) {
  const required = [
    "packageName",
    "repositoryUrl",
    "upstreamRepository",
    "wasmTarget"
  ];
  for (const key of required) {
    if (typeof config[key] !== "string" || config[key].length === 0) {
      throw new Error(`release.config.json must define a non-empty ${key}`);
    }
  }

  if (!/^(?:@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/.test(config.packageName)) {
    throw new Error(`Invalid npm package name: ${config.packageName}`);
  }

  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(config.repositoryUrl)) {
    throw new Error(
      "repositoryUrl must be an https://github.com/OWNER/REPOSITORY URL"
    );
  }

  if (!/^[^/]+\/[^/]+$/.test(config.upstreamRepository)) {
    throw new Error(
      "upstreamRepository must have the OWNER/REPOSITORY form"
    );
  }

  if (!VALID_WASM_TARGETS.has(config.wasmTarget)) {
    throw new Error(
      `wasmTarget must be one of: ${[...VALID_WASM_TARGETS].join(", ")}`
    );
  }

  if (strict) {
    const serialized = JSON.stringify(config);
    if (/your-npm-scope|YOUR_GITHUB_USER|replace-me|example\.com/i.test(serialized)) {
      throw new Error(
        "Replace the placeholder npm scope and GitHub repository in release.config.json before publishing"
      );
    }
  }
}

function writeGitHubOutput(config) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) {
    throw new Error("GITHUB_OUTPUT is not available");
  }

  const values = {
    package_name: config.packageName,
    repository_url: config.repositoryUrl,
    upstream_repository: config.upstreamRepository,
    wasm_target: config.wasmTarget
  };
  const content = Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  fs.appendFileSync(outputPath, `${content}\n`);
}

function main() {
  const mode = process.argv[2] ?? "--check";
  const config = loadConfig();
  validateConfig(config, { strict: mode === "github-output" || mode === "--publish" });

  if (mode === "github-output") {
    writeGitHubOutput(config);
  } else if (mode !== "--check" && mode !== "--publish") {
    throw new Error(`Unknown mode: ${mode}`);
  }

  console.log(`Configuration OK: ${config.packageName}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
