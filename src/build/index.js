"use strict";

const path = require("path");

const { buildServer } = require("./buildServer");
const { buildClient } = require("./buildClient");

/**
 * One-call build: produce both the server modules and the client hydration
 * bundles from a single directory of authored components.
 *
 * Layout produced:
 *   <distDir>/<Name>.js          ← server module (SSR)
 *   <distDir>/client/<Name>.js   ← client hydration bundle (React/Vue only)
 *
 * @param {object} options
 * @param {string} options.componentsDir Directory of authored components.
 * @param {string} options.distDir Output directory (default `<cwd>/dist`).
 * @param {string} [options.clientSubdir="client"] Subfolder for client bundles.
 * @param {boolean} [options.minify=true] Minify client bundles.
 * @param {string} [options.mountSelector="#root"] SSR container selector.
 * @param {object} [options.logger=console] Logger.
 * @returns {Promise<{ server: object[], client: string[], distClientDir: string }>}
 */
async function build({
  componentsDir,
  distDir = path.join(process.cwd(), "dist"),
  clientSubdir = "client",
  minify = true,
  mountSelector = "#root",
  logger = console,
}) {
  const server = buildServer({ componentsDir, distDir, logger });

  const distClientDir = path.join(distDir, clientSubdir);
  const client = await buildClient({
    componentsDir,
    distClientDir,
    minify,
    mountSelector,
    logger,
  });

  logger?.log?.(
    `[DomainEx] Build complete: ${server.length} server module(s), ${client.length} client bundle(s).`
  );

  return { server, client, distClientDir };
}

module.exports = { build, buildServer, buildClient };
