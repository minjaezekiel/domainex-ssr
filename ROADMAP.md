# Roadmap

DomainEx aims to be the *smallest* way to add SSR **and** hydration to an existing
component — no framework migration, no meta-framework. Today (v2.0) it server-renders
and hydrates React, Vue, and vanilla components. Here's where it's headed.

Status legend: ✅ done · 🚧 in progress · 🔭 planned · 💡 idea

## Shipped (v2.0)
- ✅ React + Vue client hydration (`hydrateRoot` / `createSSRApp`)
- ✅ esbuild client bundling (self-contained, no CDN/import maps)
- ✅ Compile-once template engine
- ✅ Typed error hierarchy + detailed diagnostics
- ✅ Installable package, modular `src/`, unit + e2e tests

## Near term
- 🔭 **Partial / islands hydration.** Hydrate only interactive regions and leave the
  rest as static HTML, shrinking client JS. Opt-in per component.
- 🔭 **Streaming SSR.** Swap `renderToString` for `renderToPipeableStream` (React) and
  Vue's `renderToNodeStream` to cut time-to-first-byte on large pages.
- 🔭 **Per-route code splitting.** One shared runtime chunk + small per-component
  bundles instead of a full framework copy per page.
- 🔭 **TypeScript types.** Ship `.d.ts` for the public API and component contracts.
- 🔭 **CLI** (`domainex build` / `domainex dev`) to remove the small amount of
  boilerplate build/serve code.

## Medium term
- 🔭 **More framework adapters** — Svelte and Solid via the same
  `renderers/<name>.js` `{ render, clientEntry }` contract.
- 🔭 **Asset hashing + long-term caching** for client bundles (`<Name>.<hash>.js`).
- 🔭 **Pluggable cache backends** (Redis / Memcached) behind the current in-memory cache.
- 🔭 **Data-fetching hook** — a documented `getServerProps(req)` convention so props can
  be fetched server-side and reused for hydration.

## Exploratory
- 💡 Static-site export (`domainex export`) for pages that don't need a live server.
- 💡 Build-time critical-CSS extraction from component `<style>` blocks.
- 💡 Optional per-request performance metrics (render time, cache hit rate).
- 💡 GraphQL/REST data-loader integration for SSR.

## Design principles (won't change)
- **Bring your own components.** No custom component model or router required.
- **Small surface area.** Few options, sensible defaults, minimal dependencies.
- **Framework-agnostic core.** Frameworks are adapters, never hard dependencies.

Have a use case or want to contribute an adapter? Open an issue — the renderer
contract is intentionally tiny.
