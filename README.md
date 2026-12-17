# tex-fmt-npm

[![npm version](https://img.shields.io/npm/v/tex-fmt.svg)](https://www.npmjs.com/package/tex-fmt)

This repository exists to publish the WebAssembly build of the upstream
[`WGUNDERWOOD/tex-fmt`](https://github.com/WGUNDERWOOD/tex-fmt) project to npm
as [`tex-fmt`](https://www.npmjs.com/package/tex-fmt).

It is an unofficial downstream packaging repository. It does not modify the
upstream source repository and does not require any release code to be added
to upstream. GitHub Actions checks out an upstream release tag, builds the
Rust/WASM library, generates JavaScript and TypeScript bindings, and publishes
the generated package.

## Configuration

Release metadata is kept in [`release.config.json`](./release.config.json):

```json
{
  "packageName": "tex-fmt",
  "repositoryUrl": "https://github.com/ChenZhongPu/tex-fmt-npm",
  "upstreamRepository": "WGUNDERWOOD/tex-fmt",
  "wasmTarget": "bundler"
}
```

`wasmTarget` supports:

- `bundler` for Vite, Webpack, Rollup, and similar bundlers;
- `web` for browser applications using native ES modules.

## First publish

The workflow is intentionally manual. Before the first publish:

1. Create an npm granular access token with publish permission for `tex-fmt`.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions**.
3. Add the token as an Actions secret named `NPM_TOKEN`.
4. Open **Actions → Publish tex-fmt WASM package → Run workflow**.
5. Enter an upstream release tag, for example `v0.5.8`.
6. Keep `auth_mode` set to `token`.

The token is used only by the publish step and is never committed to this
repository.

After the first successful publish, configure npm Trusted Publishing for this
GitHub repository and `.github/workflows/publish.yml`. Then select
`auth_mode: oidc` for later releases. Once OIDC publishing has been verified,
the `NPM_TOKEN` secret can be removed.

See npm's documentation for [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
and [granular access tokens](https://docs.npmjs.com/about-access-tokens/).

## Manual release

1. Open the **Actions** tab.
2. Select **Publish tex-fmt WASM package**.
3. Click **Run workflow**.
4. Set `upstream_ref` to an upstream release tag, such as `v0.5.8`.
5. Leave `npm_version` empty to use the matching upstream version, or enter a
   downstream version such as `0.5.8-npm.1` when republishing the same
   upstream source with packaging fixes.
6. Select `token` or `oidc` according to the configured npm authentication.

The workflow only accepts release tags. It also verifies that the tag version
matches the version in the upstream `Cargo.toml`.

By default, the npm version is the upstream version without the leading `v`:
upstream tag `v0.5.8` produces npm version `0.5.8`. To republish that same
upstream source with a downstream packaging fix, set `npm_version` to a valid
SemVer prerelease such as `0.5.8-npm.1`. The override must retain the upstream
version as its base. The workflow publishes prereleases under the `latest`
dist-tag, so `npm install tex-fmt` resolves them; version ranges such as
`^0.5.8` do not include prerelease versions. An npm version cannot be
overwritten, so the same downstream version must not be published twice.

## What the workflow does

The workflow in [`.github/workflows/publish.yml`](./.github/workflows/publish.yml):

1. Checks out this downstream packaging repository.
2. Checks out the selected release of `WGUNDERWOOD/tex-fmt`.
3. Validates the upstream tag, package version, and `wasm-bindgen` version.
4. Runs the upstream Rust test suite.
5. Builds the upstream `wasm` feature for `wasm32-unknown-unknown`.
6. Generates the configured npm-target bindings and a Node.js smoke-test build.
7. Creates npm metadata, a README, the upstream license, and `UPSTREAM.md`.
8. Runs package smoke tests and `npm pack --dry-run`.
9. Publishes the generated package to npm.

The package metadata marks `./tex_fmt.js` as side-effectful because importing
that generated module initializes the WASM runtime. This prevents bundlers
from removing the initialization when an application only imports `main` or
`version`.

## Usage

For bundlers:

```js
import { main, version } from "tex-fmt";

const result = main(sourceText, "wrap = true\nwraplen = 80\n");

console.log(version());
console.log(result.output);
console.log(result.logs);
```

`main(text, configToml)` is the upstream formatter entry point. It returns an
object containing `output` and `logs`. `version()` returns the upstream release
version (re-exported from the upstream WASM bindings when available, or
supplied by a fallback wrapper for older releases).

For browser projects that need explicit WASM initialization, set
`wasmTarget` to `web` before publishing:

```js
import init, { main, version } from "tex-fmt";

await init();
const result = main(sourceText, "");
console.log(version());
```

## Repository layout

- `release.config.json` — package and upstream configuration;
- `package.template.json` — metadata template for the generated package;
- `PACKAGE_README.md` — README copied into the published package;
- `scripts/` — configuration, metadata, packaging, and smoke-test scripts;
- `.github/workflows/publish.yml` — the manual GitHub Actions release workflow.

## License

The packaging scripts in this repository are released under the MIT License.
The generated npm package includes the upstream `tex-fmt` license and
attribution information.
