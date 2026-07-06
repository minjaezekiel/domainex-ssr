"use strict";

/**
 * Example build script.
 *
 * Compiles every component in `./components` into:
 *   - `./dist/<Name>.js`          server module (for SSR)
 *   - `./dist/client/<Name>.js`   client hydration bundle (React/Vue only)
 *
 * In a real project you'd `require("domainex")`; here we point at the local
 * source so the example always runs against the code in this repo.
 */

const path = require("path");
const { build } = require("../src");

build({
  componentsDir: path.join(__dirname, "components"),
  distDir: path.join(__dirname, "dist"),
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
