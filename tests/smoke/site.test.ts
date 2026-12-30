import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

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

test("/notes/ lists at least one note", () => {
  const links = page("/notes/").match(/href="\/notes\/(?!archive|series)[^"/]+"/g) ?? [];
  assert.ok(links.length > 0, "/notes/: no link to a note");
});

// The brand mark: the pixel `m` plus a name whose two words are joined by a violet square.
const block = (html: string, tag: string) => html.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`))?.[0] ?? "";
// The classes are what paint the mark: without them the square has no size or color and the dot is not violet.
const brandText = (first: string, last: string) =>
  new RegExp(`>${first}<span(?=[^>]*data-brand-dot)(?=[^>]*size-\\[0\\.3em\\])(?=[^>]*bg-primary)[^>]*></span>${last}<`);
const BRAND_SVG = new RegExp(
  '<svg(?=[^>]*viewBox="0 0 9 9")[^>]*>\\s*' +
    '<path(?=[^>]*class="fill-current")(?=[^>]*d="M1 3h5v4H5V4H4v3H3V4H2v3H1z")[^>]*>(?:</path>)?\\s*' +
    '<rect(?=[^>]*class="fill-primary")(?=[^>]*x="7")(?=[^>]*y="6")(?=[^>]*width="1")(?=[^>]*height="1")[^>]*>(?:</rect>)?\\s*</svg>',
);

for (const [route, home] of [["/", "/"], ["/es/", "/es/?"], ["/notes/", "/"]] as const) {
  test(`${route} nav links home with the brand mark`, () => {
    const link =
      block(page(route), "nav").match(/<a\s[^>]*aria-label="Mariano Guillaume"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    assert.match(link, new RegExp(`^<a\\s[^>]*href="${home}"`), `${route}: no home link named after the owner`);
    assert.match(link, BRAND_SVG, `${route}: no mark in the nav link`);
    assert.match(link, brandText("marian", "g"), `${route}: nav brand text`);
  });

  test(`${route} footer shows the brand mark and the copyright`, () => {
    const footer = block(page(route), "footer");
    assert.match(footer, BRAND_SVG, `${route}: no mark in the footer`);
    assert.match(footer, brandText("mariano", "guillaume"), `${route}: footer brand text`);
    assert.match(footer, /©\s*\d{4}\s*Mariano Guillaume\./, `${route}: copyright line`);
  });
}

test("the favicon is the brand mark in its three colors", () => {
  const svg = readFileSync(new URL("../../public/favicon.svg", import.meta.url), "utf8");
  assert.match(svg, /viewBox="0 0 9 9"/);
  for (const color of ["#0a0a0a", "#f2f2f2", "#7666ea"]) {
    assert.ok(svg.includes(`fill="${color}"`), `favicon: missing ${color}`);
  }
});
