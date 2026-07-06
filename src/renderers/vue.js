"use strict";

/**
 * Vue 3 renderer.
 *
 * Server: renders via `@vue/server-renderer`'s `renderToString`, wrapping the
 * component so props flow through a single root render function.
 * Client: emits an entry that mounts a `createSSRApp` with the identical wrapper.
 * Because the container already holds server markup, Vue performs hydration
 * (not a fresh mount), matching node-for-node.
 */

const framework = "vue";

/**
 * Server-render a Vue component to markup.
 * @param {object} Component The (unwrapped) Vue component object.
 * @param {object} props Props passed to the component.
 * @param {object} [ctx] Render context.
 * @param {Function} [ctx.require] Resolver used to load `vue`/`@vue/server-renderer`,
 *   scoped by the engine to the component's folder so a single Vue instance is used.
 * @returns {Promise<string>} HTML string.
 */
async function render(Component, props, ctx = {}) {
  const req = ctx.require || require;
  const { createSSRApp, h } = req("vue");
  const { renderToString } = req("@vue/server-renderer");

  const app = createSSRApp({ render: () => h(Component, props) });
  return await renderToString(app);
}

/**
 * Client hydration entry source. The wrapper here (`{ render: () => h(...) }`)
 * must mirror {@link render} so the DOM Vue expects matches the SSR output.
 *
 * @param {string} importSpecifier How to import the component (e.g. `"./Landing.vue"`).
 * @param {string} mountSelector CSS selector of the SSR container.
 * @returns {string} JavaScript source for the client bundle entry.
 */
function clientEntry(importSpecifier, mountSelector = "#root") {
  return `import { createSSRApp, h } from "vue";
import Component from ${JSON.stringify(importSpecifier)};

const props = (typeof window !== "undefined" && window.__DOMAINEX_PROPS__) || {};
const app = createSSRApp({ render: () => h(Component, props) });
app.mount(${JSON.stringify(mountSelector)});
`;
}

module.exports = { framework, render, clientEntry };
