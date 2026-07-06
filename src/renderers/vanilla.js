"use strict";

/**
 * Vanilla renderer.
 *
 * A "vanilla" component is just a function that returns an HTML string. There is
 * nothing stateful to rehydrate, so it renders to static markup and produces no
 * client bundle (`clientEntry` returns `null`). This is intentional: such pages
 * are already fully crawlable and can be progressively enhanced by the author's
 * own scripts if desired.
 */

const framework = "vanilla";

/**
 * Render a vanilla component (a function returning HTML) to a string.
 * @param {Function} fn The (unwrapped) component function.
 * @param {object} props Props passed to the function.
 * @returns {Promise<string>} HTML string.
 * @throws {TypeError} If the export is not a function or does not return a string.
 */
async function render(fn, props) {
  if (typeof fn !== "function") {
    throw new TypeError("Vanilla component must export a function.");
  }
  const html = await fn(props);
  if (typeof html !== "string") {
    throw new TypeError("Vanilla component must return a string of HTML.");
  }
  return html;
}

/**
 * Vanilla components are static — no hydration bundle is generated.
 * @returns {null}
 */
function clientEntry() {
  return null;
}

module.exports = { framework, render, clientEntry };
