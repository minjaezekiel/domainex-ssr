"use strict";

/**
 * Typed error hierarchy for DomainEx.
 *
 * Every error thrown by the engine extends {@link DomainExError}, so callers can
 * `catch (err) { if (err instanceof DomainExError) ... }` and branch on `err.code`
 * without string-matching messages. Each subclass carries structured context
 * (component name, available components, underlying cause) for actionable logs.
 */

/** Base class for all DomainEx errors. */
class DomainExError extends Error {
  /**
   * @param {string} message Human-readable description.
   * @param {object} [details] Structured context attached to the error.
   * @param {string} [details.code] Stable machine-readable error code.
   * @param {Error}  [details.cause] The underlying error, if any.
   */
  constructor(message, { code = "DOMAINEX_ERROR", cause } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    // Preserve the original error for debugging while keeping our own stack.
    if (cause) this.cause = cause;
    // Maintains a clean stack trace in V8 (Node).
    if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
  }
}

/** Thrown when a requested component is not present in the loaded dist folder. */
class ComponentNotFoundError extends DomainExError {
  /**
   * @param {string} componentName The name that was requested.
   * @param {string[]} [available] Names that *are* available (for a helpful hint).
   */
  constructor(componentName, available = []) {
    const hint = available.length
      ? ` Available components: ${available.join(", ")}.`
      : " No components were loaded — did you run the build?";
    super(`Component "${componentName}" was not found.${hint}`, {
      code: "COMPONENT_NOT_FOUND",
    });
    this.componentName = componentName;
    this.available = available;
  }
}

/** Thrown when a framework renderer fails while producing markup for a component. */
class RenderError extends DomainExError {
  /**
   * @param {string} componentName Component being rendered.
   * @param {string} framework Detected framework ("react" | "vue" | "vanilla").
   * @param {Error} cause The underlying renderer error.
   */
  constructor(componentName, framework, cause) {
    super(
      `Failed to render "${componentName}" (${framework}): ${cause?.message || cause}`,
      { code: "RENDER_ERROR", cause }
    );
    this.componentName = componentName;
    this.framework = framework;
  }
}

/** Thrown when the HTML template is missing, unreadable, or lacks required placeholders. */
class TemplateError extends DomainExError {
  constructor(message, cause) {
    super(message, { code: "TEMPLATE_ERROR", cause });
  }
}

/** Thrown when building server or client bundles fails. */
class BuildError extends DomainExError {
  /**
   * @param {string} message Description of what failed.
   * @param {object} [opts]
   * @param {string} [opts.file] Source file that failed to build.
   * @param {Error}  [opts.cause] Underlying compiler/bundler error.
   */
  constructor(message, { file, cause } = {}) {
    super(file ? `${message} (${file})` : message, {
      code: "BUILD_ERROR",
      cause,
    });
    this.file = file;
  }
}

module.exports = {
  DomainExError,
  ComponentNotFoundError,
  RenderError,
  TemplateError,
  BuildError,
};
