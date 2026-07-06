"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const { TemplateEngine, escapeHtml } = require("../src/TemplateEngine");
const { TemplateError } = require("../src/errors");

const BASE =
  "<!doctype html><html><head><title>{{title}}</title>" +
  '<meta name="description" content="{{description}}"></head>' +
  '<body><div id="root">{{content}}</div></body></html>';

test("throws when the template lacks {{content}}", () => {
  assert.throws(() => new TemplateEngine("<html></html>"), TemplateError);
});

test("throws on an empty template", () => {
  assert.throws(() => new TemplateEngine(""), TemplateError);
});

test("injects content, title and description", () => {
  const html = new TemplateEngine(BASE).render({
    content: "<p>hi</p>",
    title: "My Page",
    description: "A page",
  });
  assert.match(html, /<title>My Page<\/title>/);
  assert.match(html, /content="A page"/);
  assert.match(html, /<div id="root"><p>hi<\/p><\/div>/);
});

test("escapes title/description but not content", () => {
  const html = new TemplateEngine(BASE).render({
    content: "<b>raw</b>",
    title: "<script>alert(1)</script>",
    description: 'x"y',
  });
  assert.ok(html.includes("<b>raw</b>"), "content is trusted markup");
  assert.ok(!html.includes("<title><script>"), "title must be escaped");
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /x&quot;y/);
});

test("injects scripts immediately before </body>", () => {
  const html = new TemplateEngine(BASE).render({
    content: "x",
    scripts: "<script>window.__DOMAINEX_PROPS__={};</script>",
  });
  assert.match(html, /<script>window\.__DOMAINEX_PROPS__=\{\};<\/script><\/body>/);
});

test("appends scripts at the end when there is no </body>", () => {
  const tpl = new TemplateEngine("<div>{{content}}</div>");
  const html = tpl.render({ content: "x", scripts: "<script>1</script>" });
  assert.match(html, /<\/div><script>1<\/script>$/);
});

test("replaces multiple {{title}} occurrences", () => {
  const tpl = new TemplateEngine(
    "<title>{{title}}</title><h1>{{title}}</h1>{{content}}"
  );
  const html = tpl.render({ title: "Repeat", content: "" });
  assert.equal((html.match(/Repeat/g) || []).length, 2);
});

test("leaves unknown placeholders untouched", () => {
  const tpl = new TemplateEngine("{{content}}{{unknown}}");
  assert.match(tpl.render({ content: "" }), /\{\{unknown\}\}/);
});

test("escapeHtml handles all sensitive characters", () => {
  assert.equal(escapeHtml(`&<>"'`), "&amp;&lt;&gt;&quot;&#039;");
});
