import assert from "node:assert/strict";
import { test } from "node:test";
import { readBackdropColors } from "./color";
import { backdropThemeCss } from "./theme";

function stubTheme(dark: boolean) {
  Object.assign(globalThis, {
    document: { documentElement: { classList: { contains: () => dark } } },
    getComputedStyle: () => ({ getPropertyValue: () => "247 76% 61%" }),
  });
}

const stop = (alpha: number, at: string) => `hsl(var(--background) / ${alpha}) ${at}`;
const gradient = (stops: string[]) => `linear-gradient(to right, ${stops.join(", ")})`;

test("dark: front color is deep violet", () => {
  stubTheme(true);
  assert.equal(readBackdropColors().colorFront, "#291c69");
});

// Both inks in the same colour erase the dither pattern.
test("dark: back ink is transparent, so the pattern stays visible", () => {
  stubTheme(true);
  assert.equal(readBackdropColors().colorBack, "rgba(0, 0, 0, 0)");
});

test("light: colors do not change", () => {
  stubTheme(false);
  assert.deepEqual(readBackdropColors(), {
    colorBack: "hsla(32, 72%, 80%, 0.9)",
    colorFront: "hsl(247, 76%, 61%)",
  });
});

test("dark: alpha 0.55 and the 13-stop veil", () => {
  const veil = gradient([
    stop(0, "calc(50% - 760px)"),
    stop(0.08, "calc(50% - 660px)"),
    stop(0.24, "calc(50% - 560px)"),
    stop(0.44, "calc(50% - 470px)"),
    stop(0.6, "calc(50% - 390px)"),
    stop(0.7, "calc(50% - 300px)"),
    stop(0.74, "50%"),
    stop(0.7, "calc(50% + 300px)"),
    stop(0.6, "calc(50% + 390px)"),
    stop(0.44, "calc(50% + 470px)"),
    stop(0.24, "calc(50% + 560px)"),
    stop(0.08, "calc(50% + 660px)"),
    stop(0, "calc(50% + 760px)"),
  ]);
  assert.ok(
    backdropThemeCss().includes(`.dark .backdrop{--backdrop-alpha:0.55;--backdrop-veil:${veil}}`),
    backdropThemeCss()
  );
});

test("light: alpha 0.3 and the 5-stop veil", () => {
  const veil = gradient([
    stop(0.3, "0%"),
    stop(0.6, "18%"),
    stop(0.87, "50%"),
    stop(0.6, "82%"),
    stop(0.3, "100%"),
  ]);
  assert.ok(
    backdropThemeCss().startsWith(`.backdrop{--backdrop-alpha:0.3;--backdrop-veil:${veil}}`),
    backdropThemeCss()
  );
});
