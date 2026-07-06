"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const react = require("../src/renderers/react");
const vue = require("../src/renderers/vue");
const vanilla = require("../src/renderers/vanilla");

test("react client entry hydrates the imported component", () => {
  const src = react.clientEntry("./App.jsx");
  assert.match(src, /hydrateRoot/);
  assert.match(src, /from "react-dom\/client"/);
  assert.match(src, /import Component from "\.\/App\.jsx"/);
  assert.match(src, /window\.__DOMAINEX_PROPS__/);
});

test("react client entry honours a custom mount selector", () => {
  const src = react.clientEntry("./App.jsx", "#app");
  assert.match(src, /querySelector\("#app"\)/);
});

test("vue client entry mounts a createSSRApp for hydration", () => {
  const src = vue.clientEntry("./Landing.vue");
  assert.match(src, /createSSRApp/);
  assert.match(src, /\.mount\("#root"\)/);
  assert.match(src, /import Component from "\.\/Landing\.vue"/);
  assert.match(src, /window\.__DOMAINEX_PROPS__/);
});

test("vanilla components produce no client entry", () => {
  assert.equal(vanilla.clientEntry(), null);
});
