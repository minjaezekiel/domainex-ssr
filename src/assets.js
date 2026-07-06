"use strict";

const fs = require("fs");
const path = require("path");

/**
 * Serving of built client hydration bundles.
 *
 * The browser loads `<assetPrefix>/<Name>.js`; this module maps that URL back to
 * a file in the client dist folder and streams it, with path-traversal guards
 * and sensible caching. It provides both an Express middleware and a low-level
 * handler for the dependency-free standalone server.
 */

const JS_CONTENT_TYPE = "application/javascript; charset=utf-8";

/**
 * Safely resolve a request pathname to a file inside the client dist directory.
 * Returns `null` if the request is outside the prefix, escapes the directory,
 * or the file does not exist.
 *
 * @param {object} opts
 * @param {string} opts.dir Absolute client dist directory.
 * @param {string} opts.prefix URL prefix the bundles are served under.
 * @param {string} opts.pathname Request pathname (no query string).
 * @returns {string | null} Absolute file path, or null.
 */
function resolveAssetFile({ dir, prefix, pathname }) {
  const normalizedPrefix = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
  if (pathname !== normalizedPrefix && !pathname.startsWith(normalizedPrefix + "/")) {
    return null;
  }

  const relative = pathname.slice(normalizedPrefix.length).replace(/^\/+/, "");
  // Resolve and confirm the result stays within `dir` (block ../ traversal).
  const filePath = path.resolve(dir, relative);
  const root = path.resolve(dir);
  if (filePath !== root && !filePath.startsWith(root + path.sep)) return null;

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
  return filePath;
}

/**
 * Express middleware serving client bundles under `prefix`. Requests that don't
 * match a bundle fall through to the next handler.
 *
 * @param {object} opts
 * @param {string} opts.dir Absolute client dist directory.
 * @param {string} [opts.prefix="/domainex/client"] URL prefix.
 * @param {number} [opts.maxAge=3600] `Cache-Control: max-age` in seconds.
 * @returns {(req: object, res: object, next: Function) => void}
 */
function createAssetMiddleware({ dir, prefix = "/domainex/client", maxAge = 3600 }) {
  return (req, res, next) => {
    const pathname = req.path || new URL(req.url, "http://localhost").pathname;
    const filePath = resolveAssetFile({ dir, prefix, pathname });
    if (!filePath) return next();

    res.setHeader("Content-Type", JS_CONTENT_TYPE);
    res.setHeader("Cache-Control", `public, max-age=${maxAge}`);
    fs.createReadStream(filePath).pipe(res);
  };
}

/**
 * Low-level handler for the standalone HTTP server. If the request targets a
 * client bundle it is served and `true` is returned; otherwise `false` so the
 * caller can continue routing.
 *
 * @param {object} opts
 * @param {string} opts.dir Absolute client dist directory.
 * @param {string} opts.prefix URL prefix.
 * @param {string} opts.pathname Request pathname.
 * @param {import("http").ServerResponse} opts.res Response to write to.
 * @param {number} [opts.maxAge=3600] `Cache-Control: max-age` in seconds.
 * @returns {boolean} Whether the request was handled.
 */
function handleAssetRequest({ dir, prefix, pathname, res, maxAge = 3600 }) {
  const filePath = resolveAssetFile({ dir, prefix, pathname });
  if (!filePath) return false;

  res.statusCode = 200;
  res.setHeader("Content-Type", JS_CONTENT_TYPE);
  res.setHeader("Cache-Control", `public, max-age=${maxAge}`);
  fs.createReadStream(filePath).pipe(res);
  return true;
}

module.exports = { createAssetMiddleware, handleAssetRequest, resolveAssetFile };
