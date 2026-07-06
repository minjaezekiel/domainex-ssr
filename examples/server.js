"use strict";

/**
 * Example server for DomainEx, in two flavours:
 *   - `node server.js express`     Express integration (middleware + assets)
 *   - `node server.js standalone`  Dependency-free built-in HTTP server
 *
 * Both serve the same three demo routes (React / Vue / vanilla). React and Vue
 * pages hydrate into live apps; the vanilla page is static by design.
 */

const path = require("path");
const express = require("express");

// In a real project: const DomainEx = require("domainex");
const DomainEx = require("../src");

/** Shared engine configuration for both server modes. */
function createEngine() {
  return new DomainEx({
    distPath: path.join(__dirname, "dist"),
    templatePath: path.join(__dirname, "template.html"),
    cache: true,
    cacheMaxAge: 1000 * 20,
    dev: true,
    logger: console,
  });
}

function getQueryParams(reqUrl) {
  const url = new URL(reqUrl, "http://localhost");
  return Object.fromEntries(url.searchParams.entries());
}

async function startExpress() {
  const app = express();
  const dx = createEngine();

  // Serve the built client hydration bundles under /domainex/client/*.
  app.use(dx.assets());

  app.get("/", (req, res) => res.redirect("/react"));

  app.get(
    "/react",
    dx.createMiddleware("App", (req) => ({
      title: "React SSR",
      user: req.query.user || "Guest",
      description: "React rendered + hydrated using DomainEx",
    }))
  );

  app.get(
    "/vue",
    dx.createMiddleware("Landing", (req) => ({
      title: "Vue SSR",
      user: req.query.user || "Guest",
      description: "Vue rendered + hydrated using DomainEx",
    }))
  );

  app.get(
    "/vanilla",
    dx.createMiddleware("Home", (req) => ({
      title: "Vanilla SSR",
      user: req.query.user || "Guest",
      description: "Vanilla rendered using DomainEx",
    }))
  );

  app.use((err, req, res, next) => {
    res.status(500).send(`<pre>${err.stack || err.message}</pre>`);
  });

  const port = 3000;
  app.listen(port, () => {
    console.log(`Express server running on http://localhost:${port}`);
  });
}

async function startStandalone() {
  const dx = createEngine();
  const port = 3000;

  // The standalone server serves client bundles automatically under assetPrefix.
  await dx.createServer(port, {
    "/": { component: "App", props: () => ({ title: "React SSR (Standalone)", user: "Guest" }) },
    "/react": {
      component: "App",
      props: (req) => ({
        title: "React SSR (Standalone)",
        user: getQueryParams(req.url).user || "Guest",
      }),
    },
    "/vue": {
      component: "Landing",
      props: (req) => ({
        title: "Vue SSR (Standalone)",
        user: getQueryParams(req.url).user || "Guest",
      }),
    },
    "/vanilla": {
      component: "Home",
      props: (req) => ({
        title: "Vanilla SSR (Standalone)",
        user: getQueryParams(req.url).user || "Guest",
      }),
    },
  });
}

const mode = process.argv[2] || "express";
if (mode === "standalone") {
  startStandalone().catch(console.error);
} else {
  startExpress().catch(console.error);
}
