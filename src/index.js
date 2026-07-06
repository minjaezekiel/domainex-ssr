"use strict";

/**
 * DomainEx public entry point.
 *
 * @example
 *   const DomainEx = require("domainex");
 *   const dx = new DomainEx({ distPath: "./dist", templatePath: "./template.html" });
 *   const html = await dx.render("App", { user: "Ada" });
 *
 * Named helpers (build pipeline, template engine, framework detection, typed
 * errors) are also exposed for advanced/programmatic use.
 */

const DomainEx = require("./DomainEx");
const { build, buildServer, buildClient } = require("./build");
const { TemplateEngine, escapeHtml } = require("./TemplateEngine");
const { detectFramework, isHydratable } = require("./detectFramework");
const errors = require("./errors");

// Default export: the engine class (so `require("domainex")` is the class).
module.exports = DomainEx;

// Named helpers hung off the default export.
module.exports.DomainEx = DomainEx;
module.exports.build = build;
module.exports.buildServer = buildServer;
module.exports.buildClient = buildClient;
module.exports.TemplateEngine = TemplateEngine;
module.exports.escapeHtml = escapeHtml;
module.exports.detectFramework = detectFramework;
module.exports.isHydratable = isHydratable;
module.exports.errors = errors;
