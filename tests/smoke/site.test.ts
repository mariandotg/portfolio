import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { backdropThemeCss } from "../../src/lib/effects/backdrop/theme";

// Reads the pages `pnpm run build` wrote. Each ticket adds the assertions for its own screen here.
const DIST = new URL("../../dist/client/", import.meta.url);

function page(route: string): string {
  const file = new URL(`.${route}index.html`, DIST);
  assert.ok(existsSync(file), `no built page for ${route}: run pnpm run build first`);
  return readFileSync(file, "utf8");
}

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

for (const [route, lang] of [["/", "en"], ["/es/", "es"], ["/notes/", "en"]] as const) {
  test(`${route} renders with one nav and one footer`, () => {
    const html = page(route);
    assert.match(html, new RegExp(`<html lang="${lang}"`), `${route}: wrong or missing lang`);
    assert.equal(count(html, /<nav[\s>]/g), 1, `${route}: nav count`);
    assert.equal(count(html, /<footer[\s>]/g), 1, `${route}: footer count`);
  });
}

test("/ shows the owner's name as its heading", () => {
  assert.match(page("/"), /<h1[^>]*>\s*Mariano Guillaume/);
});

function builtHtmlFiles(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const child = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
    if (entry.isDirectory()) return builtHtmlFiles(child);
    return entry.name.endsWith(".html") ? [child] : [];
  });
}

test("no built page links to the old X account", () => {
  const files = builtHtmlFiles(DIST);
  assert.ok(files.length > 0, "no built HTML under dist/client: run pnpm run build first");
  const stale = files.filter((file) => readFileSync(file, "utf8").includes("mguillaume06"));
  assert.deepEqual(
    stale.map((file) => file.pathname),
    [],
    "built pages still contain mguillaume06",
  );
});

test("/notes/ footer links to the owner's X account", () => {
  const footer = page("/notes/").match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.ok(footer, "/notes/: no footer found");
  assert.match(footer, /href="https:\/\/x\.com\/mariandotg"/);
});

test("/notes/ sets twitter:site and twitter:creator to the owner's X handle", () => {
  const html = page("/notes/");
  assert.match(html, /<meta name="twitter:site" content="@mariandotg"/);
  assert.match(html, /<meta name="twitter:creator" content="@mariandotg"/);
});

test("/notes/ lists at least one note", () => {
  const links = page("/notes/").match(/href="\/notes\/(?!archive|series)[^"/]+"/g) ?? [];
  assert.ok(links.length > 0, "/notes/: no link to a note");
});

/** Inline and linked CSS of a built page. */
function styles(html: string): string {
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  const linked = [...html.matchAll(/<link rel="stylesheet" href="\/([^"]+\.css)"/g)].map((m) =>
    readFileSync(new URL(m[1], DIST), "utf8")
  );
  return [...inline, ...linked].join("\n");
}

test("/ publishes the backdrop theme and .backdrop consumes it without a mask", () => {
  const html = page("/");
  assert.ok(html.includes(`<style>${backdropThemeCss()}</style>`), "theme variables not published");

  const rules = styles(html).match(/[^{}]*\.backdrop(?!\w)[^{}]*\{[^{}]*\}/g) ?? [];
  const has = (selector: RegExp, declaration: RegExp) =>
    rules.some((r) => selector.test(r.split("{")[0]) && declaration.test(r.split("{")[1]));
  assert.ok(has(/::?after/, /background:var\(--backdrop-veil\)/), ".backdrop::after lost the veil");
  assert.ok(has(/data-painted/, /opacity:var\(--backdrop-alpha\)/), "canvas lost the alpha");
  assert.ok(!rules.some((r) => /mask(-image)?:/.test(r)), "a mask breaks iOS Safari");
});
