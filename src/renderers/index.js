"use strict";

/**
 * Renderer registry.
 *
 * Maps a detected framework name to its renderer module. Keeping this in one
 * place makes adding a new framework (e.g. Svelte) a matter of dropping in a
 * `renderers/<name>.js` that exports `{ framework, render, clientEntry }` and
 * registering it here.
 */

const react = require("./react");
const vue = require("./vue");
const vanilla = require("./vanilla");

/** @type {Record<string, { framework: string, render: Function, clientEntry: Function }>} */
const renderers = {
  react,
  vue,
  vanilla,
};

/**
 * @param {"react" | "vue" | "vanilla"} framework
 * @returns {{ framework: string, render: Function, clientEntry: Function }}
 */
function getRenderer(framework) {
  return renderers[framework] || vanilla;
}

module.exports = { renderers, getRenderer };
