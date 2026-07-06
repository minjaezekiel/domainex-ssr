"use strict";

/**
 * React renderer.
 *
 * Server: renders a component to an HTML string with `renderToString`.
 * Client: emits the hydration entry source that `hydrateRoot`s the same tree
 * against the server markup, using the props the server serialized into
 * `window.__DOMAINEX_PROPS__`.
 */

const framework = "react";

/**
 * Server-render a React component to markup.
 * @param {Function} Component The (unwrapped) React component.
 * @param {object} props Props passed to the component.
 * @param {object} [ctx] Render context.
 * @param {Function} [ctx.require] Resolver used to load `react`/`react-dom`. The
 *   engine passes one scoped to the component's folder so the renderer uses the
 *   *same* React instance as the component (avoids the "two copies of React"
 *   null-dispatcher bug with hooks).
 * @returns {string} HTML string.
 */
function render(Component, props, ctx = {}) {
  const req = ctx.require || require;
  // Required lazily so apps that never render React don't need react installed.
  const React = req("react");
  const ReactDOMServer = req("react-dom/server");
  return ReactDOMServer.renderToString(React.createElement(Component, props));
}

/**
 * Client hydration entry source.
 *
 * Mirrors {@link render}: `createElement(Component, props)` hydrated into `#root`,
 * exactly matching what the server produced so React attaches without re-rendering.
 *
 * @param {string} importSpecifier How the entry should import the component
 *   (e.g. `"./App.jsx"`), resolved by the bundler relative to the components dir.
 * @param {string} mountSelector CSS selector of the SSR container.
 * @returns {string} JavaScript source for the client bundle entry.
 */
function clientEntry(importSpecifier, mountSelector = "#root") {
  return `import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import Component from ${JSON.stringify(importSpecifier)};

const props = (typeof window !== "undefined" && window.__DOMAINEX_PROPS__) || {};
const container = document.querySelector(${JSON.stringify(mountSelector)});
if (container) {
  hydrateRoot(container, createElement(Component, props));
}
`;
}

module.exports = { framework, render, clientEntry };
