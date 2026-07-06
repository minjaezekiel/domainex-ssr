"use strict";

/**
 * Framework auto-detection and export normalization.
 *
 * DomainEx is framework-agnostic: it inspects a loaded module and decides how to
 * render it. This module isolates that heuristic so it can be unit-tested in
 * isolation and reused by both the server renderers and the client build.
 */

/**
 * Unwrap common ESM/CJS interop shapes down to the "real" export.
 *
 * Babel/esbuild emit `{ __esModule: true, default: X }`; some builds emit
 * `{ default: X }`. We collapse those to `X` so downstream code never has to
 * care how the module was transpiled.
 *
 * @param {*} mod The raw value returned by `require()`.
 * @returns {*} The unwrapped default export (or the module itself).
 */
function unwrapDefault(mod) {
  if (mod && typeof mod === "object" && mod.__esModule && mod.default) {
    return mod.default;
  }
  if (mod && typeof mod === "object" && mod.default) {
    return mod.default;
  }
  return mod;
}

/**
 * Classify a (already unwrapped) module as a supported framework.
 *
 * Heuristics, in priority order:
 *  1. **Vue** — Vue SFC builds export an object with a `render` function. The
 *     build step also tags them with `__domainexFramework = "vue"`, which we
 *     trust first as an explicit signal.
 *  2. **React** — a function whose name/displayName is PascalCase. (We cannot
 *     call it to inspect its return value, so we rely on the JSX convention that
 *     components are capitalized.)
 *  3. **Vanilla** — any other function (returns an HTML string).
 *
 * @param {*} mod A module value, ideally already passed through {@link unwrapDefault}.
 * @returns {"react" | "vue" | "vanilla"} The detected framework.
 */
function detectFramework(mod) {
  // Explicit tag set by the Vue build wins — no guessing needed.
  if (mod && mod.__domainexFramework) {
    return mod.__domainexFramework;
  }

  // Vue SFC compiled output is an object exposing a render function.
  if (mod && typeof mod === "object" && typeof mod.render === "function") {
    return "vue";
  }

  // Functions are either React components or vanilla HTML factories.
  // We use the PascalCase convention to disambiguate (can't run the function).
  if (typeof mod === "function") {
    return isPascalCase(mod) ? "react" : "vanilla";
  }

  // Object exporting a PascalCase function under `default` (rare interop shape).
  if (mod && typeof mod === "object" && typeof mod.default === "function") {
    return isPascalCase(mod.default) ? "react" : "vanilla";
  }

  return "vanilla";
}

/**
 * @param {Function} fn
 * @returns {boolean} Whether the function's name/displayName looks like a React component.
 */
function isPascalCase(fn) {
  return /^[A-Z]/.test(fn.name || "") || /^[A-Z]/.test(fn.displayName || "");
}

/** Frameworks whose components can be rehydrated in the browser. Vanilla is static. */
const HYDRATABLE = new Set(["react", "vue"]);

/**
 * @param {"react" | "vue" | "vanilla"} framework
 * @returns {boolean} Whether a client hydration bundle should be produced/injected.
 */
function isHydratable(framework) {
  return HYDRATABLE.has(framework);
}

module.exports = { detectFramework, unwrapDefault, isHydratable };
