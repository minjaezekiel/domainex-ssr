"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const DomainEx = require("../src/DomainEx");

// The engine's cache key must be stable regardless of prop insertion order, and
// distinct for distinct inputs. We exercise the private helpers directly since
// they are pure and central to correctness of the render cache.
const dx = new DomainEx();

test("_stableStringify is independent of key order", () => {
  assert.equal(
    dx._stableStringify({ a: 1, b: 2 }),
    dx._stableStringify({ b: 2, a: 1 })
  );
});

test("_stableStringify handles primitives and null", () => {
  assert.equal(dx._stableStringify(null), "null");
  assert.equal(dx._stableStringify(5), "5");
  assert.equal(dx._stableStringify("hi"), '"hi"');
});

test("_cacheKey is deterministic for equal props", () => {
  assert.equal(
    dx._cacheKey("App", { user: "Ada", n: 1 }),
    dx._cacheKey("App", { n: 1, user: "Ada" })
  );
});

test("_cacheKey differs by component name", () => {
  assert.notEqual(dx._cacheKey("App", {}), dx._cacheKey("Home", {}));
});

test("_cacheKey differs by props", () => {
  assert.notEqual(
    dx._cacheKey("App", { user: "Ada" }),
    dx._cacheKey("App", { user: "Bob" })
  );
});
