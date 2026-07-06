# DomainEx

**Domain Expansion** — a small, framework-agnostic **SSR + hydration** engine for
React, Vue, and vanilla JavaScript. Turn any client-rendered component into fast,
SEO-friendly HTML on the server, then let DomainEx **rehydrate** it into a live,
interactive app in the browser. No Next.js, no Nuxt, no framework lock-in.

> Write a normal component → DomainEx renders it on the server (great for crawlers
> and first paint) → the same component wakes up in the browser (state, events,
> reactivity all work). That round-trip is the whole point.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## Why?

Client-Side Rendering (CSR) ships an empty `<div id="root">` and builds the page
in JavaScript. Crawlers and slow devices see nothing until the JS runs — bad for
SEO and time-to-content. Server-Side Rendering (SSR) fixes that by sending real
HTML, but on its own the page is *dead* until it's **hydrated**.

DomainEx does **both halves**:

| Concern | DomainEx |
|---|---|
| SEO / crawlers | ✅ Full HTML on first response |
| Fast first paint | ✅ Server-rendered markup |
| Interactivity | ✅ Client hydration (React `hydrateRoot`, Vue `createSSRApp`) |
| Framework choice | ✅ React, Vue, or vanilla — auto-detected |
| Setup cost | ✅ One build call + a few lines of server code |

---

## How it works

```
components/App.jsx ─┐                            ┌─ dist/App.js          (server module, SSR)
components/Home.js ─┤──►  domainex build  ──────►┤
components/Foo.vue ─┘                            └─ dist/client/App.js   (browser bundle, hydration)

                         ┌───────────────────────────────────────────────┐
   Request ──►  DomainEx │ 1. renderToString(App, props)  → <div id=root> │ ──► HTML to browser
                         │ 2. inject window.__DOMAINEX_PROPS__            │
                         │ 3. inject <script src="/domainex/client/App.js">│
                         └───────────────────────────────────────────────┘
                                                   │
   Browser loads App.js ──► hydrateRoot(#root, App, __DOMAINEX_PROPS__) ──► live app 🎉
```

Every component is built **twice** from one source: a CommonJS module for Node SSR,
and an [esbuild](https://esbuild.github.io/)-bundled browser script that hydrates
the server markup using the exact props the server serialized.

---

## Installation

```bash
npm install domainex
```

DomainEx keeps frameworks as **optional peer dependencies** — install only what
you use:

```bash
# React
npm install react react-dom @babel/core @babel/preset-env @babel/preset-react
# Vue
npm install vue @vue/server-renderer @vue/compiler-sfc
```

Vanilla components need nothing extra.

---

## Quick start

### 1. Write a component

```jsx
// components/App.jsx
import { useState } from "react";

export default function App({ user = "Guest" }) {
  const [count, setCount] = useState(0);
  return (
    <div>
      <h1>Hello {user}</h1>
      <button onClick={() => setCount((c) => c + 1)}>Clicked {count}</button>
    </div>
  );
}
```

### 2. Create a template

The only requirement is a `{{content}}` placeholder inside your mount container
(default `#root`). `{{title}}` and `{{description}}` are optional and auto-escaped.

```html
<!-- template.html -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>{{title}}</title>
    <meta name="description" content="{{description}}" />
  </head>
  <body>
    <div id="root">{{content}}</div>
    <!-- DomainEx injects the props + hydration script right before </body> -->
  </body>
</html>
```

### 3. Build (server + client bundles)

```js
// build.js
const { build } = require("domainex");

build({
  componentsDir: __dirname + "/components",
  distDir: __dirname + "/dist",
});
```

```bash
node build.js
# → dist/App.js  and  dist/client/App.js
```

### 4. Serve it (Express)

```js
const express = require("express");
const DomainEx = require("domainex");

const app = express();
const dx = new DomainEx({
  distPath: __dirname + "/dist",
  templatePath: __dirname + "/template.html",
});

app.use(dx.assets()); // serve /domainex/client/*.js

app.get("/", dx.createMiddleware("App", (req) => ({
  title: "Home",
  user: req.query.user || "Guest",
})));

app.listen(3000, () => console.log("http://localhost:3000"));
```

Open the page: the `<h1>` is server-rendered (view source to confirm), and the
counter button works — because DomainEx hydrated it. ✨

### …or with zero dependencies (standalone server)

```js
const DomainEx = require("domainex");
const dx = new DomainEx({ distPath: "./dist", templatePath: "./template.html" });

dx.createServer(3000, {
  "/": { component: "App", props: { user: "Ada" } },
});
// Client bundles are served automatically under /domainex/client/*.
```

---

## Framework support

| Source file | Framework | Server render | Client hydration |
|---|---|---|---|
| `*.jsx` | React | `renderToString` | `hydrateRoot` |
| `*.vue` | Vue 3 (SFC) | `@vue/server-renderer` | `createSSRApp().mount()` |
| `*.js`  | Vanilla (fn → HTML string) | direct call | — (static by design) |

Vanilla components have no client-side state to restore, so they render to static
HTML and ship **no** JavaScript. They're already fully crawlable; enhance them with
your own scripts if you like.

---

## API

### `new DomainEx(options)`

| Option | Default | Description |
|---|---|---|
| `distPath` | `<cwd>/dist` | Directory of built **server** modules. |
| `clientDistPath` | `<distPath>/client` | Directory of built **client** bundles. |
| `templatePath` | `<cwd>/template.html` | HTML template with `{{content}}`. |
| `hydrate` | `true` | Inject client hydration scripts. |
| `assetPrefix` | `/domainex/client` | URL prefix client bundles are served under. |
| `cache` | `true` | Cache rendered pages in memory. |
| `cacheMaxAge` | `300000` (5 min) | Cache TTL in ms. |
| `dev` | `false` | Verbose error pages in the standalone server. |
| `hotReload` | `= dev` | Re-`require` server modules on each request. |
| `logger` | `console` | Any object with `.log` / `.warn` / `.error`. |

### Methods

- `await dx.initialize()` — load template + components (lazy; called on first render).
- `await dx.render(name, props?)` → full HTML string.
- `dx.createMiddleware(name, propsExtractor?)` → Express handler.
- `dx.assets({ maxAge? })` → Express middleware serving client bundles.
- `await dx.createServer(port, routes)` → dependency-free HTTP server.
- `dx.clearCache()`.

### Build helpers

```js
const { build, buildServer, buildClient } = require("domainex");

await build({ componentsDir, distDir });           // both, in one call
const manifest = buildServer({ componentsDir, distDir }); // server only
await buildClient({ componentsDir, distClientDir });      // client only
```

### Typed errors

All engine errors extend `DomainExError` and carry a `.code`:

```js
const { errors } = require("domainex");
try {
  await dx.render("Nope");
} catch (e) {
  if (e instanceof errors.ComponentNotFoundError) {
    console.log(e.available); // ["App", "Home", ...]
  }
}
```

`ComponentNotFoundError`, `RenderError`, `TemplateError`, `BuildError`.

---

## Run the example

```bash
git clone <this repo> && cd domainex-ssr
npm install
cd examples && npm install
npm run dev:express      # or: npm run dev:standalone
# open http://localhost:3000/react  ·  /vue  ·  /vanilla
```

`/react` and `/vue` are server-rendered **and** interactive (click the counter);
`/vanilla` is static. View source on any route to confirm the HTML is complete
before any JavaScript runs — that's your SEO win.

---

## Testing

```bash
npm test        # node --test  (unit + e2e, zero extra deps)
```

---

## Troubleshooting

- **"No client bundle for X — page will be static."** You rendered a hydratable
  component but didn't run the **client** build. Run `build()` (not just
  `buildServer`) and mount `dx.assets()`.
- **Hydration mismatch warnings.** The server and client must produce identical
  markup. Keep rendering deterministic — no `Date.now()`, `Math.random()`, or
  browser-only APIs during render.
- **"Cannot use import statement outside a module" from a built module.** Re-run
  the build; DomainEx transpiles components to CommonJS for the server.
- **Two copies of React / null hooks.** DomainEx resolves `react`/`vue` from your
  `distPath`, so keep a single framework version in your project.

---

## License

MIT — see [LICENSE](LICENSE). See [ROADMAP.md](ROADMAP.md) for what's next and
[CHANGELOG.md](CHANGELOG.md) for release history.
