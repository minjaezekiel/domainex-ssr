"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const DomainEx = require("../src/DomainEx");
const { build } = require("../src/build");
const { ComponentNotFoundError } = require("../src/errors");

const COMPONENTS = path.join(__dirname, "fixtures", "components");
const TEMPLATE = path.join(__dirname, "fixtures", "template.html");

let distDir;
let dx;

// Building runs Babel + esbuild + the Vue compiler, so give setup extra time.
before(async () => {
  // Build inside the project tree so the transpiled components can resolve the
  // repo's node_modules (react/jsx-runtime, vue, ...) at require() time.
  distDir = fs.mkdtempSync(path.join(__dirname, ".e2e-"));
  await build({ componentsDir: COMPONENTS, distDir, logger: silentLogger() });

  dx = new DomainEx({
    distPath: distDir,
    templatePath: TEMPLATE,
    logger: silentLogger(),
  });
  await dx.initialize();
}, { timeout: 60000 });

after(() => {
  if (distDir) fs.rmSync(distDir, { recursive: true, force: true });
});

test("build emits server modules for every component", () => {
  for (const name of ["App", "Landing", "Home"]) {
    assert.ok(
      fs.existsSync(path.join(distDir, `${name}.js`)),
      `expected server module ${name}.js`
    );
  }
});

test("build emits client bundles only for hydratable components", () => {
  const clientDir = path.join(distDir, "client");
  assert.ok(fs.existsSync(path.join(clientDir, "App.js")), "React bundle");
  assert.ok(fs.existsSync(path.join(clientDir, "Landing.js")), "Vue bundle");
  assert.ok(
    !fs.existsSync(path.join(clientDir, "Home.js")),
    "vanilla must not get a client bundle"
  );
});

test("renders React SSR markup with props, serialized props and hydration script", async () => {
  const html = await dx.render("App", { user: "Ada", title: "Hi Page" });
  // React inserts hydration comment markers between static text and interpolations.
  assert.match(html, /Hello (<!-- -->)?Ada/);
  assert.match(html, /<title>Hi Page<\/title>/);
  assert.match(html, /window\.__DOMAINEX_PROPS__=\{/);
  assert.match(html, /<script src="\/domainex\/client\/App\.js" defer><\/script>/);
});

test("renders Vue SSR markup and injects its hydration script", async () => {
  const html = await dx.render("Landing", { user: "Bob" });
  assert.match(html, /Hi Bob/);
  assert.match(html, /<script src="\/domainex\/client\/Landing\.js" defer><\/script>/);
});

test("vanilla components are detected as vanilla (not misread as React)", () => {
  // The fixture exports a PascalCase `Home` function — the manifest must win so
  // it renders as raw HTML instead of being escaped by the React renderer.
  assert.equal(dx.componentMap.get("Home").framework, "vanilla");
});

test("renders vanilla components as raw, static HTML (no escaping, no hydration script)", async () => {
  const html = await dx.render("Home", { user: "Cy" });
  assert.match(html, /Yo Cy/);
  assert.ok(
    html.includes('<div class="home">'),
    "vanilla HTML must be injected raw, not escaped"
  );
  assert.ok(
    !html.includes("&lt;div class=&quot;home&quot;&gt;"),
    "vanilla HTML must not be HTML-escaped"
  );
  assert.ok(
    !html.includes("/domainex/client/Home.js"),
    "vanilla pages must not reference a client bundle"
  );
});

test("client bundle contains the hydration call", () => {
  const bundle = fs.readFileSync(path.join(distDir, "client", "App.js"), "utf8");
  assert.match(bundle, /hydrateRoot/);
});

test("unknown components throw ComponentNotFoundError", async () => {
  await assert.rejects(
    () => dx.render("DoesNotExist", {}),
    (err) => {
      assert.ok(err instanceof ComponentNotFoundError);
      assert.match(err.message, /Available components/);
      return true;
    }
  );
});

test("identical renders are served from the cache", async () => {
  const a = await dx.render("App", { user: "Cache" });
  const b = await dx.render("App", { user: "Cache" });
  assert.equal(a, b);
  assert.ok(dx.cache.size > 0, "cache should be populated");
});

function silentLogger() {
  const noop = () => {};
  return { log: noop, warn: noop, error: noop };
}
