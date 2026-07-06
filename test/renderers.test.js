"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const react = require("../src/renderers/react");
const vue = require("../src/renderers/vue");
const vanilla = require("../src/renderers/vanilla");

test("react renderer produces markup from a component", () => {
  const React = require("react");
  const Comp = (props) => React.createElement("h1", null, `Hi ${props.user}`);
  const html = react.render(Comp, { user: "Ada" });
  assert.match(html, /<h1[^>]*>Hi Ada<\/h1>/);
});

test("vue renderer produces markup from a component", async () => {
  const { h } = require("vue");
  const Comp = {
    props: ["user"],
    render() {
      return h("h1", `Hi ${this.user}`);
    },
  };
  const html = await vue.render(Comp, { user: "Ada" });
  assert.match(html, /<h1[^>]*>Hi Ada<\/h1>/);
});

test("vanilla renderer returns the component's string", async () => {
  const Comp = (props) => `<p>${props.user}</p>`;
  assert.equal(await vanilla.render(Comp, { user: "Ada" }), "<p>Ada</p>");
});

test("vanilla renderer rejects non-function exports", async () => {
  await assert.rejects(() => vanilla.render({}, {}), /must export a function/);
});

test("vanilla renderer rejects non-string return values", async () => {
  await assert.rejects(() => vanilla.render(() => 42, {}), /must return a string/);
});
