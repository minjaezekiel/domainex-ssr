"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  detectFramework,
  unwrapDefault,
  isHydratable,
} = require("../src/detectFramework");

test("detects React from a PascalCase function", () => {
  function App() {}
  assert.equal(detectFramework(App), "react");
});

test("detects React via displayName", () => {
  const fn = () => {};
  fn.displayName = "MyWidget";
  assert.equal(detectFramework(fn), "react");
});

test("detects vanilla from a lowercase function", () => {
  function home() {}
  assert.equal(detectFramework(home), "vanilla");
});

test("detects Vue from an object with a render function", () => {
  assert.equal(detectFramework({ render() {} }), "vue");
});

test("honours the explicit __domainexFramework tag first", () => {
  const mod = function lowercase() {};
  mod.__domainexFramework = "vue";
  assert.equal(detectFramework(mod), "vue");
});

test("classifies unknown shapes as vanilla", () => {
  assert.equal(detectFramework(42), "vanilla");
  assert.equal(detectFramework(null), "vanilla");
  assert.equal(detectFramework({}), "vanilla");
});

test("unwrapDefault collapses __esModule interop", () => {
  const target = () => {};
  assert.equal(unwrapDefault({ __esModule: true, default: target }), target);
});

test("unwrapDefault collapses a bare default export", () => {
  const target = { render() {} };
  assert.equal(unwrapDefault({ default: target }), target);
});

test("unwrapDefault leaves plain values untouched", () => {
  const fn = () => {};
  assert.equal(unwrapDefault(fn), fn);
});

test("isHydratable is true for react/vue and false for vanilla", () => {
  assert.equal(isHydratable("react"), true);
  assert.equal(isHydratable("vue"), true);
  assert.equal(isHydratable("vanilla"), false);
});
