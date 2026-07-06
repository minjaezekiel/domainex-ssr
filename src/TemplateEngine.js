"use strict";

const { TemplateError } = require("./errors");

/**
 * A tiny, allocation-light HTML template processor.
 *
 * The template is **compiled once** (on construction) into an array of static
 * string segments interleaved with named "slots". Rendering a page is then just
 * an array join with a handful of values plugged in — there is no per-request
 * regex or repeated `String.replace`, which keeps hot-path overhead near zero.
 *
 * Supported placeholders in the template:
 *   - `{{content}}`     — required; where server-rendered markup is injected.
 *   - `{{title}}`       — optional; HTML-escaped, may appear multiple times.
 *   - `{{description}}` — optional; HTML-escaped, may appear multiple times.
 *
 * Scripts (serialized props + the hydration bundle tag) are injected right
 * before `</body>` automatically — no placeholder needed. If the template has
 * no `</body>`, scripts are appended at the end.
 */
class TemplateEngine {
  /** Internal sentinel slot for the auto-injected scripts. */
  static SCRIPTS_SLOT = "__domainex_scripts__";

  /** The set of slot names the engine understands. */
  static KNOWN_SLOTS = new Set([
    "content",
    "title",
    "description",
    TemplateEngine.SCRIPTS_SLOT,
  ]);

  /**
   * @param {string} template Raw HTML template source.
   * @throws {TemplateError} If the template is empty or lacks `{{content}}`.
   */
  constructor(template) {
    if (typeof template !== "string" || template.trim() === "") {
      throw new TemplateError("Template is empty or not a string.");
    }
    if (!template.includes("{{content}}")) {
      throw new TemplateError(
        'Template must contain a "{{content}}" placeholder for the rendered markup.'
      );
    }

    // Compile once: produce `parts` (static text) and `slots` (names) such that
    //   output = parts[0] + value(slots[0]) + parts[1] + value(slots[1]) + ...
    const { parts, slots } = TemplateEngine._compile(template);
    this.parts = parts;
    this.slots = slots;
  }

  /**
   * Insert a scripts sentinel before `</body>` and tokenize the template into
   * alternating static/slot segments.
   * @param {string} template
   * @returns {{ parts: string[], slots: string[] }}
   */
  static _compile(template) {
    const sentinel = `{{${TemplateEngine.SCRIPTS_SLOT}}}`;

    // Place the scripts slot just before the closing body tag (case-insensitive),
    // falling back to end-of-document so hydration still works on odd templates.
    let withScripts;
    const bodyClose = template.search(/<\/body>/i);
    if (bodyClose !== -1) {
      withScripts =
        template.slice(0, bodyClose) + sentinel + template.slice(bodyClose);
    } else {
      withScripts = template + sentinel;
    }

    const parts = [];
    const slots = [];
    const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

    let lastIndex = 0;
    let match;
    while ((match = re.exec(withScripts)) !== null) {
      const name = match[1];
      // Leave unknown placeholders untouched (treated as literal text).
      if (!TemplateEngine.KNOWN_SLOTS.has(name)) continue;

      parts.push(withScripts.slice(lastIndex, match.index));
      slots.push(name);
      lastIndex = match.index + match[0].length;
    }
    parts.push(withScripts.slice(lastIndex));

    return { parts, slots };
  }

  /**
   * Render the final HTML document.
   *
   * @param {object} values
   * @param {string} values.content Server-rendered markup (raw HTML, trusted).
   * @param {string} [values.title] Page title (HTML-escaped).
   * @param {string} [values.description] Meta description (HTML-escaped).
   * @param {string} [values.scripts] Raw `<script>` markup injected before `</body>`.
   * @returns {string} The complete HTML page.
   */
  render({ content = "", title = "", description = "", scripts = "" } = {}) {
    // Precompute each slot's string value once.
    const slotValues = {
      content, // trusted markup — never escaped
      title: escapeHtml(title),
      description: escapeHtml(description),
      [TemplateEngine.SCRIPTS_SLOT]: scripts, // trusted markup — never escaped
    };

    // Interleave static parts with slot values: parts is always slots.length + 1.
    let out = this.parts[0];
    for (let i = 0; i < this.slots.length; i++) {
      out += slotValues[this.slots[i]] + this.parts[i + 1];
    }
    return out;
  }
}

/**
 * Escape a value for safe insertion into HTML text or attribute context.
 * @param {*} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

module.exports = { TemplateEngine, escapeHtml };
