"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const { createRequire } = require("module");

const { TemplateEngine } = require("./TemplateEngine");
const { getRenderer } = require("./renderers");
const { detectFramework, unwrapDefault, isHydratable } = require("./detectFramework");
const { createAssetMiddleware, handleAssetRequest } = require("./assets");
const {
  DomainExError,
  ComponentNotFoundError,
  RenderError,
} = require("./errors");

/**
 * DomainEx — a framework-agnostic SSR + hydration engine.
 *
 * Lifecycle:
 *   1. `initialize()` loads the HTML template (compiled once) and `require()`s
 *      every built server module from `distPath`, detecting each one's framework.
 *   2. `render(name, props)` server-renders a component, injects serialized props
 *      + a hydration `<script>` (for React/Vue), and returns a full HTML page.
 *   3. The matching client bundle from `<distPath>/client` rehydrates the markup
 *      in the browser, turning static SSR output into a live app.
 *
 * Responsibilities are delegated to focused modules (TemplateEngine, renderers,
 * detectFramework, assets, errors); this class is a thin orchestrator over them.
 */
class DomainEx {
  /**
   * @param {object} [options]
   * @param {string} [options.distPath] Dir of built server modules. Default `<cwd>/dist`.
   * @param {string} [options.clientDistPath] Dir of client bundles. Default `<distPath>/client`.
   * @param {string} [options.templatePath] HTML template path. Default `<cwd>/template.html`.
   * @param {boolean} [options.hydrate=true] Inject client hydration scripts.
   * @param {string} [options.assetPrefix="/domainex/client"] URL prefix for client bundles.
   * @param {boolean} [options.cache=true] Cache rendered pages in memory.
   * @param {number} [options.cacheMaxAge=300000] Cache TTL in ms (default 5 min).
   * @param {boolean} [options.dev=false] Dev mode (verbose error pages).
   * @param {boolean} [options.hotReload=dev] Reload server modules each request.
   * @param {object} [options.logger=console] Logger with `.log`/`.warn`/`.error`.
   */
  constructor(options = {}) {
    const cwd = process.cwd();
    const distPath = options.distPath || path.join(cwd, "dist");

    this.options = {
      distPath,
      clientDistPath: options.clientDistPath || path.join(distPath, "client"),
      templatePath: options.templatePath || path.join(cwd, "template.html"),

      hydrate: options.hydrate ?? true,
      assetPrefix: options.assetPrefix || "/domainex/client",

      cache: options.cache ?? true,
      cacheMaxAge: options.cacheMaxAge ?? 1000 * 60 * 5,

      dev: options.dev ?? false,
      logger: options.logger ?? console,
      hotReload: options.hotReload ?? (options.dev ?? false),
    };

    /** @type {TemplateEngine | null} */
    this.templateEngine = null;
    this.isInitialized = false;

    // Resolve framework libraries (react, vue, ...) from the *component* folder
    // rather than from DomainEx's own location, so renderers share the exact
    // React/Vue instance the built components use. The base filename need not
    // exist — createRequire only uses its directory for resolution.
    this._componentRequire = createRequire(path.join(distPath, "__domainex_resolver__.js"));

    /** @type {Map<string, { html: string, ts: number }>} */
    this.cache = new Map();
    /** @type {Map<string, { module: *, framework: string }>} */
    this.componentMap = new Map();
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Load the template and all server modules. Idempotent; called lazily by
   * {@link render} on first use, but can be awaited eagerly for fail-fast setup.
   */
  async initialize() {
    if (this.isInitialized) return;
    await this._loadTemplate();
    await this._loadComponents();
    this.isInitialized = true;
    this.options.logger?.log?.("[DomainEx] Initialized.");
  }

  /**
   * Server-render a component to a full HTML page.
   * @param {string} componentName Name of a built component (file basename).
   * @param {object} [props={}] Props passed to the component and serialized for the client.
   * @returns {Promise<string>} Complete HTML document.
   * @throws {ComponentNotFoundError} If the component was not loaded.
   * @throws {RenderError} If the framework renderer throws.
   */
  async render(componentName, props = {}) {
    if (!this.isInitialized) await this.initialize();
    if (this.options.hotReload) await this._loadComponents();

    const cacheKey = this._cacheKey(componentName, props);
    if (this.options.cache) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.ts < this.options.cacheMaxAge) {
        return cached.html;
      }
    }

    const entry = this.componentMap.get(componentName);
    if (!entry) {
      throw new ComponentNotFoundError(componentName, [...this.componentMap.keys()]);
    }

    const { module: component, framework } = entry;
    const renderer = getRenderer(framework);

    let content;
    try {
      content = await renderer.render(component, props, {
        require: this._componentRequire,
      });
    } catch (cause) {
      throw new RenderError(componentName, framework, cause);
    }

    const html = this.templateEngine.render({
      content,
      title: props.title || "DomainEx SSR",
      description: props.description || "Server-side rendered with DomainEx",
      scripts: this._buildScripts(componentName, props, framework),
    });

    if (this.options.cache) {
      this.cache.set(cacheKey, { html, ts: Date.now() });
    }
    return html;
  }

  /**
   * Create an Express handler that renders `componentName` on each request.
   * @param {string} componentName Component to render.
   * @param {(req: object) => (object | Promise<object>)} [propsExtractor] Derives props from the request.
   * @returns {(req: object, res: object, next: Function) => Promise<void>}
   */
  createMiddleware(componentName, propsExtractor = () => ({})) {
    return async (req, res, next) => {
      try {
        const props = await propsExtractor(req);
        const html = await this.render(componentName, props);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(html);
      } catch (err) {
        this.options.logger?.error?.(err);
        next(err);
      }
    };
  }

  /**
   * Express middleware that serves the built client hydration bundles.
   * Mount it before your routes: `app.use(dx.assets())`.
   * @param {object} [opts]
   * @param {number} [opts.maxAge=3600] Cache-Control max-age (seconds).
   * @returns {(req: object, res: object, next: Function) => void}
   */
  assets({ maxAge = 3600 } = {}) {
    return createAssetMiddleware({
      dir: this.options.clientDistPath,
      prefix: this.options.assetPrefix,
      maxAge,
    });
  }

  /**
   * Start a dependency-free standalone HTTP server. Client bundles are served
   * automatically under `assetPrefix`; everything else is matched against `routes`.
   *
   * @param {number} port Port to listen on.
   * @param {Record<string, { component: string, props?: object | ((req) => object) }>} [routes]
   * @returns {Promise<import("http").Server>}
   */
  async createServer(port, routes = {}) {
    if (!this.isInitialized) await this.initialize();

    const server = http.createServer(async (req, res) => {
      try {
        const pathname = new URL(req.url, "http://localhost").pathname;

        // 1) Serve client hydration bundles.
        const served = handleAssetRequest({
          dir: this.options.clientDistPath,
          prefix: this.options.assetPrefix,
          pathname,
          res,
        });
        if (served) return;

        // 2) Match an SSR route.
        const route = routes[pathname];
        if (!route) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end("404 Not Found");
          return;
        }

        const props =
          typeof route.props === "function"
            ? await route.props(req)
            : route.props || {};
        const html = await this.render(route.component, props);

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
      } catch (err) {
        this.options.logger?.error?.(err);
        res.statusCode = 500;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(this._errorPage(err));
      }
    });

    return new Promise((resolve) => {
      server.listen(port, () => {
        this.options.logger?.log?.(
          `[DomainEx] Standalone server running on http://localhost:${port}`
        );
        resolve(server);
      });
    });
  }

  /** Empty the in-memory render cache. */
  clearCache() {
    this.cache.clear();
  }

  // ---------------------------------------------------------------------------
  // Internal
  // ---------------------------------------------------------------------------

  /** Read + compile the HTML template once. */
  async _loadTemplate() {
    const p = this.options.templatePath;
    let raw;
    try {
      raw = await fs.promises.readFile(p, "utf8");
    } catch (cause) {
      throw new DomainExError(`Could not read template at "${p}".`, {
        code: "TEMPLATE_ERROR",
        cause,
      });
    }
    this.templateEngine = new TemplateEngine(raw);
  }

  /** Require + classify every server module in `distPath`. */
  async _loadComponents() {
    const distPath = this.options.distPath;
    if (!fs.existsSync(distPath)) {
      throw new DomainExError(`distPath does not exist: ${distPath}`, {
        code: "DIST_NOT_FOUND",
      });
    }

    const files = (await fs.promises.readdir(distPath)).filter((f) =>
      f.endsWith(".js")
    );

    // The build writes an authoritative name → framework map. Prefer it over the
    // runtime heuristic, which cannot distinguish a PascalCase vanilla function
    // from a React component.
    const manifest = this._loadManifest(distPath);

    const nextMap = new Map();
    for (const file of files) {
      const filePath = path.join(distPath, file);
      const name = path.basename(file, ".js");

      // Support hot reload by dropping the cached module first.
      delete require.cache[require.resolve(filePath)];
      const mod = unwrapDefault(require(filePath));
      const framework = manifest[name] || detectFramework(mod);

      nextMap.set(name, { module: mod, framework });
      this.options.logger?.log?.(`[DomainEx] Loaded ${name} (${framework})`);
    }
    this.componentMap = nextMap;
  }

  /**
   * Read the build's `name → framework` manifest, if present. Missing/invalid
   * manifests are non-fatal (the heuristic detector is used as a fallback).
   * @param {string} distPath
   * @returns {Record<string, string>}
   */
  _loadManifest(distPath) {
    const manifestPath = path.join(distPath, ".domainex-manifest.json");
    try {
      if (fs.existsSync(manifestPath)) {
        return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      }
    } catch (err) {
      this.options.logger?.warn?.(
        `[DomainEx] Could not read build manifest; falling back to framework auto-detection. ${err.message}`
      );
    }
    return {};
  }

  /**
   * Build the `<script>` block injected before `</body>`: serialized props plus,
   * for hydratable components with a built bundle, the hydration script tag.
   * @param {string} componentName
   * @param {object} props
   * @param {string} framework
   * @returns {string}
   */
  _buildScripts(componentName, props, framework) {
    // Serialize props for the client; escape `<` to avoid breaking out of <script>.
    const safeProps = JSON.stringify(props ?? {}).replace(/</g, "\\u003c");
    let scripts = `<script>window.__DOMAINEX_PROPS__=${safeProps};</script>`;

    if (this.options.hydrate && isHydratable(framework)) {
      const bundlePath = path.join(this.options.clientDistPath, `${componentName}.js`);
      if (fs.existsSync(bundlePath)) {
        const src = `${this.options.assetPrefix}/${componentName}.js`;
        scripts += `\n<script src="${src}" defer></script>`;
      } else {
        this.options.logger?.warn?.(
          `[DomainEx] No client bundle for "${componentName}" — page will be static. Did you run the client build?`
        );
      }
    }
    return scripts;
  }

  /** SHA-1 cache key over the component name + a stable stringification of props. */
  _cacheKey(componentName, props) {
    const raw = `${componentName}|${this._stableStringify(props)}`;
    return crypto.createHash("sha1").update(raw).digest("hex");
  }

  /** Stringify with sorted keys so prop order never changes the cache key. */
  _stableStringify(obj) {
    if (!obj || typeof obj !== "object") return JSON.stringify(obj);
    const out = {};
    for (const k of Object.keys(obj).sort()) out[k] = obj[k];
    return JSON.stringify(out);
  }

  /** Minimal styled error page for the standalone server. */
  _errorPage(err) {
    const detail = this.options.dev
      ? err?.stack || err?.message || String(err)
      : "An internal error occurred.";
    const msg = String(detail)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return `<!doctype html><html><head><meta charset="utf-8" /><title>DomainEx Error</title>
<style>body{background:#0b0f17;color:#e7eefc;font-family:system-ui;padding:18px}
pre{background:rgba(255,255,255,.06);padding:14px;border-radius:12px;overflow:auto}</style>
</head><body><h1>SSR Error</h1><pre>${msg}</pre></body></html>`;
  }
}

module.exports = DomainEx;
