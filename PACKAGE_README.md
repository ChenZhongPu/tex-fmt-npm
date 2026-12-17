# tex-fmt WASM

[![npm version](https://img.shields.io/npm/v/tex-fmt.svg)](https://www.npmjs.com/package/tex-fmt)

This is an unofficial npm distribution of the WebAssembly build of
[`WGUNDERWOOD/tex-fmt`](https://github.com/WGUNDERWOOD/tex-fmt), a fast LaTeX
formatter written in Rust.

The package is generated from an upstream release tag by this repository's
GitHub Actions workflow. See `UPSTREAM.md` in the published package for the
exact source tag and commit.

## Usage

```js
import { main, version } from "@your-npm-scope/tex-fmt";

const result = main(sourceText, `
  wrap = true
  wraplen = 80
`);

console.log(version());
console.log(result.output);
console.log(result.logs);
```

`main` accepts LaTeX text and a TOML configuration string. It returns an
object with `output` and `logs` fields. The default `bundler` WebAssembly
target initializes automatically when the package is imported and is
suitable for Vite, Webpack, and similar tools.

When `wasmTarget` is set to `web`, use the generated initializer before
calling `main` or `version`:

```js
import init, { main, version } from "@your-npm-scope/tex-fmt";

await init();
const result = main(sourceText, "");
console.log(version());
```

## License

The upstream project is distributed under the MIT license. The upstream
license is included in the package as `LICENSE`.
