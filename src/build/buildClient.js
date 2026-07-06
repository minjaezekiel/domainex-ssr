"use strict";

const fs = require("fs");
const path = require("path");

const { BuildError } = require("../errors");
const { getRenderer } = require("../renderers");
const { compileVueForBrowser } = require("./vueCompiler");

/**
 * Client-side hydration build.
 *
 * For every *hydratable* component (React/Vue), this generates a tiny entry that
 * imports the authored source and hydrates it against the server markup, then
 * bundles it with **esbuild** into `<distClientDir>/<Name>.js`. The bundle is
 * self-contained (React/Vue included) so the browser needs no import map or CDN.
 *
 * Vanilla components are skipped — there is nothing to hydrate.
 */

/** Map an authored file extension to a framework for the client build. */
const EXT_FRAMEWORK = {
  ".jsx": "react",
  ".vue": "vue",
  ".js": "vanilla", // static; no client bundle
};

/**
 * Build client hydration bundles for a set of components.
 *
 * @param {object} options
 * @param {string} options.componentsDir Directory of authored components.
 * @param {string} options.distClientDir Output directory for client bundles.
 * @param {boolean} [options.minify=true] Minify the output bundles.
 * @param {string} [options.mountSelector="#root"] Selector of the SSR container.
 * @param {boolean} [options.clean=true] Remove `distClientDir` before building.
 * @param {object} [options.logger=console] Logger.
 * @returns {Promise<string[]>} Names of components that got a client bundle.
 */
async function buildClient({
  componentsDir,
  distClientDir,
  minify = true,
  mountSelector = "#root",
  clean = true,
  logger = console,
}) {
  const esbuild = loadEsbuild();

  if (!fs.existsSync(componentsDir)) {
    throw new BuildError(`Components directory not found.`, { file: componentsDir });
  }

  if (clean && fs.existsSync(distClientDir)) {
    fs.rmSync(distClientDir, { recursive: true, force: true });
  }
  fs.mkdirSync(distClientDir, { recursive: true });

  const built = [];

  for (const file of fs.readdirSync(componentsDir)) {
    const ext = path.extname(file);
    const name = path.basename(file, ext);
    const framework = EXT_FRAMEWORK[ext];

    // Only React/Vue hydrate; skip unknown extensions and vanilla files.
    if (!framework || framework === "vanilla") continue;

    const renderer = getRenderer(framework);
    const entrySource = renderer.clientEntry(`./${file}`, mountSelector);
    if (!entrySource) continue;

    try {
      await esbuild.build({
        stdin: {
          contents: entrySource,
          resolveDir: componentsDir,
          sourcefile: `${name}.hydrate.js`,
          loader: "js",
        },
        bundle: true,
        format: "iife",
        platform: "browser",
        target: "es2018",
        minify,
        outfile: path.join(distClientDir, `${name}.js`),
        jsx: "automatic",
        loader: { ".js": "jsx", ".jsx": "jsx" },
        plugins: [vueLoaderPlugin(esbuild)],
        // Compile frameworks in production mode + silence Vue feature-flag warnings.
        define: {
          "process.env.NODE_ENV": '"production"',
          __VUE_OPTIONS_API__: "true",
          __VUE_PROD_DEVTOOLS__: "false",
          __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
        },
        logLevel: "silent",
      });
    } catch (cause) {
      throw new BuildError(`Failed to bundle client hydration script.`, {
        file,
        cause,
      });
    }

    logger?.log?.(`[DomainEx] Built client bundle -> ${name}.js (${framework})`);
    built.push(name);
  }

  return built;
}

/**
 * An esbuild plugin that compiles `.vue` SFCs to browser ESM on the fly, so
 * `import Component from "./Foo.vue"` just works inside the client bundle.
 * @param {import("esbuild")} esbuild
 */
function vueLoaderPlugin(esbuild) {
  return {
    name: "domainex-vue",
    setup(build) {
      build.onLoad({ filter: /\.vue$/ }, (args) => {
        const source = fs.readFileSync(args.path, "utf8");
        const contents = compileVueForBrowser(source, path.basename(args.path));
        return {
          contents,
          loader: "js",
          resolveDir: path.dirname(args.path),
        };
      });
    },
  };
}

/** Load esbuild, turning a missing dependency into a clear {@link BuildError}. */
function loadEsbuild() {
  try {
    return require("esbuild");
  } catch (cause) {
    throw new BuildError(
      "Client hydration build requires 'esbuild'. Run `npm install esbuild`.",
      { cause }
    );
  }
}

module.exports = { buildClient };
