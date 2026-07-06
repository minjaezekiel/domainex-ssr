"use strict";

const fs = require("fs");
const path = require("path");

const { BuildError } = require("../errors");
const { compileVueForServer } = require("./vueCompiler");

/**
 * Server-side component build.
 *
 * Transpiles authored components into CommonJS modules that Node can `require()`
 * for SSR:
 *   - `.jsx` → Babel (`preset-env` for current Node + `preset-react` automatic)
 *   - `.vue` → `@vue/compiler-sfc` (see {@link compileVueForServer})
 *   - `.js`  → copied verbatim (already Node-compatible)
 *
 * Output goes to `<distDir>/<Name>.js`. Returns a manifest describing what was
 * built so the client build can mirror it. A `<distDir>/.domainex-manifest.json`
 * is also written mapping each component to its framework — this is the
 * authoritative source the engine trusts at runtime, avoiding heuristic
 * misdetection (e.g. a PascalCase vanilla function that *looks* like React).
 */

/** Authoritative framework per source extension. */
const EXT_FRAMEWORK = {
  ".jsx": "react",
  ".vue": "vue",
  ".js": "vanilla",
};

/** Filename of the build manifest written into the dist folder. */
const MANIFEST_FILE = ".domainex-manifest.json";

/**
 * @typedef {object} BuiltComponent
 * @property {string} name    Component name (file basename without extension).
 * @property {string} source  Absolute path to the authored source file.
 * @property {string} ext     Source extension (".jsx" | ".vue" | ".js").
 * @property {string} output  Absolute path to the emitted server module.
 */

/**
 * Build all components in a directory for server-side rendering.
 *
 * @param {object} options
 * @param {string} options.componentsDir Directory of authored components.
 * @param {string} options.distDir Output directory for server modules.
 * @param {boolean} [options.clean=true] Remove `distDir` before building.
 * @param {object} [options.logger=console] Logger with `.log`/`.warn`/`.error`.
 * @returns {BuiltComponent[]} Manifest of built components.
 */
function buildServer({ componentsDir, distDir, clean = true, logger = console }) {
  if (!fs.existsSync(componentsDir)) {
    throw new BuildError(`Components directory not found.`, { file: componentsDir });
  }

  if (clean && fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true, force: true });
  }
  fs.mkdirSync(distDir, { recursive: true });

  const manifest = [];

  for (const file of fs.readdirSync(componentsDir)) {
    const ext = path.extname(file);
    const name = path.basename(file, ext);
    const source = path.join(componentsDir, file);

    // Skip directories and unsupported extensions gracefully.
    if (!fs.statSync(source).isFile()) continue;

    let code;
    try {
      if (ext === ".jsx") {
        code = buildReactJSX(source);
      } else if (ext === ".vue") {
        code = compileVueForServer(fs.readFileSync(source, "utf8"), file);
      } else if (ext === ".js") {
        code = fs.readFileSync(source, "utf8");
      } else {
        logger?.warn?.(`[DomainEx] Skipping unsupported file: ${file}`);
        continue;
      }
    } catch (err) {
      // Re-wrap non-DomainEx errors with build context, keep our own as-is.
      throw err instanceof BuildError
        ? err
        : new BuildError(`Failed to build component.`, { file, cause: err });
    }

    const output = path.join(distDir, `${name}.js`);
    fs.writeFileSync(output, code, "utf8");
    logger?.log?.(`[DomainEx] Built server module -> ${name}.js`);

    manifest.push({ name, source, ext, output, framework: EXT_FRAMEWORK[ext] });
  }

  // Persist the name → framework map the engine reads at load time.
  const frameworks = Object.fromEntries(manifest.map((m) => [m.name, m.framework]));
  fs.writeFileSync(
    path.join(distDir, MANIFEST_FILE),
    JSON.stringify(frameworks, null, 2),
    "utf8"
  );

  return manifest;
}

/**
 * Transpile a `.jsx` file to a CommonJS module via Babel.
 * @param {string} filePath Absolute path to the `.jsx` source.
 * @returns {string} Transpiled CommonJS code.
 */
function buildReactJSX(filePath) {
  let babel;
  try {
    babel = require("@babel/core");
  } catch (cause) {
    throw new BuildError(
      "React (.jsx) support requires '@babel/core' with preset-env and preset-react.",
      { file: filePath, cause }
    );
  }

  const result = babel.transformFileSync(filePath, {
    presets: [
      ["@babel/preset-env", { targets: { node: "current" } }],
      ["@babel/preset-react", { runtime: "automatic" }],
    ],
    sourceMaps: false,
    babelrc: false,
    configFile: false,
  });

  return result.code;
}

module.exports = { buildServer, MANIFEST_FILE, EXT_FRAMEWORK };
