# Changelog

All notable changes to DomainEx are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] — 2026-07-05

The release that completes the CSR → SSR round-trip: components are now **hydrated**
in the browser, not just server-rendered to static HTML.

### Added
- **Client-side hydration.** React components hydrate via `hydrateRoot`; Vue
  components via `createSSRApp().mount()`, reading the props the server serialized
  into `window.__DOMAINEX_PROPS__`. Static SSR output becomes a live app.
- **esbuild client build** (`buildClient`, `build`). Each hydratable component is
  bundled into a self-contained browser script at `dist/client/<Name>.js` — no CDN,
  import map, or bundler config required by the user. Includes an on-the-fly Vue
  SFC loader for esbuild.
- **Asset serving.** `dx.assets()` Express middleware and automatic handling in the
  standalone server, both serving client bundles under a configurable `assetPrefix`
  (default `/domainex/client`), with path-traversal protection and cache headers.
- **`TemplateEngine`** — the template is compiled **once** into static segments so
  rendering is an array join with escaped values, eliminating per-request regex work.
- **Typed error hierarchy** (`DomainExError` + `ComponentNotFoundError`,
  `RenderError`, `TemplateError`, `BuildError`), each with a stable `.code` and
  structured context.
- **Installable package.** Root `package.json` with `"main": "src/index.js"`, so
  `require("domainex")` works. Public API also exposes `build`, `buildServer`,
  `buildClient`, `TemplateEngine`, `detectFramework`, and `errors`.
- **Tests** via Node's built-in `node:test` (`npm test`): unit coverage for framework
  detection, the template engine, cache keys, and renderers, plus an end-to-end suite
  that builds fixtures and asserts SSR markup + hydration script injection.
- **Docs:** rewritten README with a hydration walkthrough, this changelog, and a
  `ROADMAP.md`.

### Changed
- **Restructured** the engine out of `examples/` into a modular `src/` tree
  (`DomainEx`, `renderers/`, `build/`, `TemplateEngine`, `detectFramework`, `assets`,
  `errors`). `examples/` is now a runnable demo that consumes the package and shows
  real interactivity (counter buttons that only work once hydrated).
- **Framework libraries are resolved from the component's `distPath`**, so the engine
  always uses the same React/Vue instance as the built components (fixes the
  "two copies of React" null-hooks failure).
- **Vue server compilation** now emits ESM and transforms it to CommonJS with esbuild,
  correctly handling user `import`s inside `<script setup>` instead of fragile regex
  rewrites.
- Standalone-server error pages hide stack traces unless `dev: true`.

### Removed
- The stale root `build.js` and the duplicated `examples/domainex.js` /
  `examples/build.js` (their logic now lives in `src/`).

## [1.0.2] — 2026-02-16
- Functional proof of concept: framework-agnostic **SSR** (React / Vue / vanilla) with
  auto-detection, in-memory caching, Express middleware, and a standalone server.
  Output was static HTML only — no client hydration.

## [1.0.0] — 2026-02-11
- Initial non-functional proof of concept and project scaffolding.
