export interface BackdropTheme {
  /** Opacidad del canvas. */
  alpha: number;
  /** Gradiente de `--background` pintado encima del canvas. */
  veil: string;
}

type VeilStop = [alpha: number, position: string];

/** Los stops van de izquierda a derecha; el derecho es el espejo del izquierdo. */
function veil(stops: VeilStop[]): string {
  const list = stops.map(([alpha, at]) => `hsl(var(--background) / ${alpha}) ${at}`);
  return `linear-gradient(to right, ${list.join(", ")})`;
}

/** En dark el velo se mide en px desde el centro: oscurece sólo la columna de lectura. */
const DARK_VEIL_SIDE: [alpha: number, offset: number][] = [
  [0, 760],
  [0.08, 660],
  [0.24, 560],
  [0.44, 470],
  [0.6, 390],
  [0.7, 300],
];

export const BACKDROP_THEMES: Record<"light" | "dark", BackdropTheme> = {
  light: {
    alpha: 0.3,
    veil: veil([
      [0.3, "0%"],
      [0.6, "18%"],
      [0.87, "50%"],
      [0.6, "82%"],
      [0.3, "100%"],
    ]),
  },
  dark: {
    alpha: 0.55,
    veil: veil([
      ...DARK_VEIL_SIDE.map(([a, px]): VeilStop => [a, `calc(50% - ${px}px)`]),
      [0.74, "50%"],
      ...DARK_VEIL_SIDE.toReversed().map(([a, px]): VeilStop => [a, `calc(50% + ${px}px)`]),
    ]),
  },
};

/** Las variables por tema que consume `.backdrop` en `BackdropIsland.astro`. */
export function backdropThemeCss(): string {
  const rule = (selector: string, { alpha, veil }: BackdropTheme) =>
    `${selector}{--backdrop-alpha:${alpha};--backdrop-veil:${veil}}`;
  return rule(".backdrop", BACKDROP_THEMES.light) + rule(".dark .backdrop", BACKDROP_THEMES.dark);
}
