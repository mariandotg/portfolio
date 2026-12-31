import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { woffToSfnt } from "./woff";

const W = 1200;
const H = 630;
const CELL = 2;
const ON = [0x29, 0x1c, 0x69];
const OFF = [0x0a, 0x0a, 0x0a];
const TEXT = "#f2f2f2";
const WOFF_FILE = fileURLToPath(new URL("../../../public/fonts/ibmplexsans.woff", import.meta.url));
let fontFile: string | undefined;
function getFontFile(): string {
  if (!fontFile) {
    fontFile = join(mkdtempSync(join(tmpdir(), "og-font-")), "ibmplexsans.ttf");
    writeFileSync(fontFile, woffToSfnt(readFileSync(WOFF_FILE)));
  }
  return fontFile;
}
const MARGIN = 72;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function ditherBackground(seed: string): Buffer {
  const rand = rng(hash(seed));
  const waves = Array.from({ length: 4 }, () => ({
    fx: (0.4 + rand() * 2.2) * ((rand() < 0.5 ? -1 : 1) * 2 * Math.PI) / W,
    fy: (0.4 + rand() * 2.2) * ((rand() < 0.5 ? -1 : 1) * 2 * Math.PI) / H,
    phase: rand() * 2 * Math.PI,
  }));
  const gridW = W / CELL;
  const gridH = H / CELL;
  const px = Buffer.alloc(W * H * 3);
  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const x = gx * CELL;
      const y = gy * CELL;
      let v = 0;
      for (const w of waves) v += Math.sin(x * w.fx + y * w.fy + w.phase);
      const level = 0.5 + v / 8; // 0..1
      const threshold = (BAYER4[gy % 4][gx % 4] + 0.5) / 16;
      const color = level > threshold ? ON : OFF;
      for (let dy = 0; dy < CELL; dy++) {
        for (let dx = 0; dx < CELL; dx++) {
          const i = ((y + dy) * W + x + dx) * 3;
          px[i] = color[0];
          px[i + 1] = color[1];
          px[i + 2] = color[2];
        }
      }
    }
  }
  return px;
}

const escapeMarkup = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function textImage(text: string, size: number, opts: { width: number; height?: number }) {
  return sharp({
    text: {
      text: `<span foreground="${TEXT}" size="${size * 1024}">${escapeMarkup(text)}</span>`,
      fontfile: getFontFile(),
      font: "IBM Plex Sans",
      rgba: true,
      width: opts.width,
      height: opts.height,
      ...(opts.height ? {} : { dpi: 72 }),
    },
  })
    .png()
    .toBuffer();
}

export async function renderOgImage(opts: { seed: string; title: string; brand: string }): Promise<Buffer> {
  const bg = sharp(ditherBackground(opts.seed), { raw: { width: W, height: H, channels: 3 } });
  const panelW = W - MARGIN * 2;
  const panel = await sharp({
    create: { width: panelW, height: H - MARGIN * 2, channels: 3, background: { r: OFF[0], g: OFF[1], b: OFF[2] } },
  })
    .png()
    .toBuffer();
  const title = await textImage(opts.title, 64, { width: panelW - 96, height: 330 });
  const brand = await textImage(opts.brand, 30, { width: panelW - 96 });
  return bg
    .composite([
      { input: panel, left: MARGIN, top: MARGIN },
      { input: title, left: MARGIN + 48, top: MARGIN + 48 },
      { input: brand, left: MARGIN + 48, top: H - MARGIN - 48 - 40 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}
