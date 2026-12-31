import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

function pngSize(file: URL): { width: number; height: number } {
  const buf = readFileSync(file);
  assert.equal(buf.subarray(1, 4).toString("ascii"), "PNG", `${file.pathname} is not a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function firstNotePath(): string {
  const slug = page("/notes/").match(/href="\/notes\/(?!archive|series)([^"/]+)"/)?.[1];
  assert.ok(slug, "/notes/: no link to a note");
  return slug;
}

test("the note PNG and the default PNG are 1200x630", () => {
  const slug = firstNotePath();
  for (const path of [`og/${slug}.png`, "og-default.png"]) {
    const file = new URL(path, DIST);
    assert.ok(existsSync(file), `${path} was not built`);
    assert.deepEqual(pngSize(file), { width: 1200, height: 630 }, path);
  }
});

test("a note's og:image and twitter:image point to a built file", () => {
  const html = page(`/notes/${firstNotePath()}/`);
  for (const meta of [/property="og:image" content="([^"]+)"/, /name="twitter:image" content="([^"]+)"/]) {
    const url = html.match(meta)?.[1];
    assert.ok(url, `missing ${meta}`);
    assert.match(url, /^https:\/\/[^/]+\/og\/[^/]+\.png$/);
    assert.ok(existsSync(new URL(`.${new URL(url).pathname}`, DIST)), `${url} is not in dist/client`);
  }
});
