// one-picture-20261205 — a deterministic news poster for Saturday 5 December 2026.
//
// Draws a 1024x1024 newspaper-style poster: date line, headline, a simplified
// world map with five numbered story markers, a five-story legend, and an
// "ALSO" strip. Node builtins only (fs, path, zlib). No network, no clock,
// no randomness — the same bytes come out every run.
//
// Usage:  MAKEFUN_OUTPUT_DIR=out node main.ts   (writes out/entry.png)
//         node main.ts                          (writes ./entry.png)

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------------------
// Tiny 5x7 bitmap font, drawn from scratch. Each glyph is 7 rows of 5 cells.
// ---------------------------------------------------------------------------

const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "%": ["#...#", "#..#.", "...#.", "..#..", ".#...", "#..#.", "#...#"],
  $: ["..#..", ".####", "#.#.#", ".###.", "..#.#", "####.", "..#.."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "\u00b7": [".....", ".....", ".##..", ".##..", ".....", ".....", "....."],
  "\u2014": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
};

const BLANK = [".....", ".....", ".....", ".....", ".....", ".....", "....."];

// ---------------------------------------------------------------------------
// Canvas: an RGB pixel buffer with simple drawing primitives.
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

const W = 1024;
const H = 1024;

class Canvas {
  data = new Uint8Array(W * H * 3);

  fill(color: RGB): void {
    for (let i = 0; i < W * H; i++) {
      this.data[i * 3] = color[0];
      this.data[i * 3 + 1] = color[1];
      this.data[i * 3 + 2] = color[2];
    }
  }

  set(x: number, y: number, color: RGB): void {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const i = (y * W + x) * 3;
    this.data[i] = color[0];
    this.data[i + 1] = color[1];
    this.data[i + 2] = color[2];
  }

  rect(x: number, y: number, w: number, h: number, color: RGB): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, color);
    }
  }

  // Bresenham line, 1px.
  line(x0: number, y0: number, x1: number, y1: number, color: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, color);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  thickLine(x0: number, y0: number, x1: number, y1: number, color: RGB): void {
    this.line(x0, y0, x1, y1, color);
    this.line(x0 + 1, y0, x1 + 1, y1, color);
    this.line(x0, y0 + 1, x1, y1 + 1, color);
  }

  disc(cx: number, cy: number, r: number, color: RGB): void {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy));
      for (let xx = cx - dx; xx <= cx + dx; xx++) this.set(xx, cy + dy, color);
    }
  }

  ring(cx: number, cy: number, r: number, color: RGB): void {
    // A 2px ring: draw discs of r and r-2 in background-agnostic way by
    // stamping the ring colour on the circle outline via midpoint steps.
    for (let a = 0; a < 360; a += 1) {
      const rad = (a * Math.PI) / 180;
      const x = Math.round(cx + r * Math.cos(rad));
      const y = Math.round(cy + r * Math.sin(rad));
      this.set(x, y, color);
      this.set(x, y + 1, color);
    }
  }

  // Even-odd scanline fill for a simple polygon.
  poly(points: Array<[number, number]>, color: RGB): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    for (let y = Math.max(0, Math.ceil(minY)); y <= Math.min(H - 1, Math.floor(maxY)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k]));
        const xb = Math.min(W - 1, Math.floor(xs[k + 1]));
        for (let x = xa; x <= xb; x++) this.set(x, y, color);
      }
    }
  }

  polyOutline(points: Array<[number, number]>, color: RGB): void {
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[(i + 1) % points.length];
      this.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), color);
    }
  }
}

// ---------------------------------------------------------------------------
// Text: measure, draw (all-caps poster style), and word-wrap.
// ---------------------------------------------------------------------------

function glyphRows(ch: string): string[] {
  return GLYPHS[ch] ?? BLANK;
}

function textWidth(text: string, scale: number): number {
  if (text.length === 0) return 0;
  return text.length * 6 * scale - scale;
}

function drawText(cv: Canvas, text: string, x: number, y: number, scale: number, color: RGB): void {
  const upper = text.toUpperCase();
  let cx = x;
  for (const ch of upper) {
    const rows = glyphRows(ch);
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] === "#") {
          cv.rect(cx + c * scale, y + r * scale, scale, scale, color);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(cv: Canvas, text: string, y: number, scale: number, color: RGB): void {
  const x = Math.round((W - textWidth(text, scale)) / 2);
  drawText(cv, text, x, y, scale, color);
}

function wrapLines(text: string, scale: number, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const trial = cur === "" ? word : cur + " " + word;
    if (textWidth(trial, scale) <= maxWidth || cur === "") {
      cur = trial;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// PNG encoding (truecolour, Sub filter, zlib level 9). Fully deterministic.
// ---------------------------------------------------------------------------

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(cv: Canvas): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = truecolour RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Scanlines with Sub filter (type 1): each byte minus the byte 3 back.
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    const rowStart = y * (1 + W * 3);
    raw[rowStart] = 1;
    const srcRow = y * W * 3;
    for (let i = 0; i < W * 3; i++) {
      const left = i >= 3 ? cv.data[srcRow + i - 3] : 0;
      raw[rowStart + 1 + i] = (cv.data[srcRow + i] - left) & 0xff;
    }
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const PAPER: RGB = [245, 240, 230];
const INK: RGB = [28, 26, 23];
const MUTED: RGB = [74, 68, 60];
const RED: RGB = [179, 38, 30];
const RED_SOFT: RGB = [240, 107, 94];
const OCEAN: RGB = [214, 228, 232];
const GRID: RGB = [192, 210, 215];
const LAND: RGB = [220, 205, 166];
const LAND_EDGE: RGB = [122, 106, 72];
const NAVY: RGB = [20, 38, 61];
const WHITE: RGB = [248, 247, 244];
const AMBER: RGB = [240, 163, 94];

// ---------------------------------------------------------------------------
// Simplified world map (lon/lat polygons, hand-drawn outlines).
// ---------------------------------------------------------------------------

type LonLat = [number, number];

const CONTINENTS: LonLat[][] = [
  // North America
  [[-168, 66], [-140, 70], [-125, 72], [-110, 68], [-95, 69], [-85, 66], [-80, 73], [-70, 62], [-60, 55], [-55, 47], [-65, 44], [-70, 42], [-75, 35], [-80, 32], [-81, 26], [-84, 30], [-90, 21], [-95, 19], [-97, 16], [-92, 15], [-86, 12], [-83, 9], [-79, 9], [-83, 13], [-90, 14], [-95, 16], [-105, 20], [-110, 23], [-114, 28], [-120, 34], [-125, 40], [-125, 49], [-130, 55], [-140, 60], [-155, 58], [-165, 60]],
  // Greenland
  [[-58, 64], [-45, 60], [-40, 64], [-30, 68], [-25, 70], [-35, 76], [-55, 76], [-60, 74]],
  // South America
  [[-79, 9], [-75, 10], [-72, 12], [-64, 10], [-60, 8], [-52, 5], [-50, 0], [-44, -3], [-35, -6], [-38, -13], [-40, -20], [-48, -27], [-55, -34], [-58, -38], [-65, -41], [-68, -50], [-70, -54], [-73, -50], [-73, -40], [-73, -30], [-70, -20], [-75, -15], [-80, -6], [-81, 0]],
  // Africa
  [[-17, 15], [-15, 27], [-10, 31], [-5, 35], [10, 37], [20, 32], [30, 31], [32, 31], [35, 28], [38, 22], [40, 15], [43, 11], [48, 11], [51, 12], [44, 5], [40, 0], [40, -5], [36, -12], [32, -18], [28, -26], [20, -35], [16, -30], [12, -18], [9, -1], [9, 4], [-8, 4], [-13, 8]],
  // Europe
  [[-10, 36], [-9, 43], [-2, 48], [-4, 49], [0, 50], [2, 51], [5, 53], [8, 57], [10, 59], [5, 60], [5, 62], [12, 65], [18, 69], [25, 71], [30, 70], [35, 68], [40, 68], [45, 67], [40, 66], [35, 66], [30, 65], [30, 60], [32, 55], [35, 50], [38, 48], [35, 46], [30, 45], [28, 44], [23, 40], [22, 37], [19, 40], [15, 44], [12, 44], [8, 44], [3, 43], [0, 39], [-2, 37], [-6, 36], [-9, 37]],
  // Asia
  [[28, 41], [30, 36], [36, 36], [36, 30], [39, 21], [43, 12], [48, 14], [55, 17], [58, 22], [57, 25], [61, 25], [66, 25], [68, 23], [72, 20], [75, 15], [77, 8], [80, 13], [80, 16], [85, 19], [88, 22], [92, 21], [95, 16], [97, 10], [100, 7], [103, 5], [105, 9], [108, 11], [109, 18], [110, 20], [114, 22], [118, 25], [120, 28], [122, 32], [121, 38], [126, 39], [130, 42], [132, 43], [135, 44], [138, 46], [141, 50], [142, 55], [142, 59], [150, 60], [156, 52], [158, 53], [162, 60], [170, 66], [178, 65], [178, 68], [170, 70], [160, 70], [150, 71], [140, 72], [130, 72], [120, 73], [110, 74], [100, 77], [90, 76], [80, 73], [70, 72], [68, 69], [65, 68], [60, 68], [55, 68], [50, 68], [45, 67], [40, 66], [35, 66], [30, 65], [30, 60], [32, 55], [35, 50], [38, 48], [35, 46], [30, 45]],
  // United Kingdom
  [[-5, 50], [-3, 53], [-5, 56], [-3, 58], [-1, 57], [0, 53], [1, 51], [-3, 50]],
  // Australia
  [[113, -22], [114, -30], [115, -33], [118, -35], [124, -33], [129, -32], [132, -32], [135, -35], [137, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27], [150, -23], [146, -19], [142, -11], [140, -17], [136, -15], [135, -12], [132, -11], [130, -13], [126, -14], [122, -17], [118, -20]],
  // New Guinea
  [[131, -1], [136, -2], [141, -3], [146, -6], [150, -9], [147, -9], [143, -8], [140, -8], [136, -6], [132, -4]],
  // Indonesia arc
  [[95, 5], [100, 0], [105, -3], [110, -6], [115, -8], [120, -9], [125, -9], [130, -5], [128, -2], [124, 1], [120, 1], [116, 1], [112, 0], [108, -1], [104, 1], [100, 2]],
  // Japan
  [[130, 31], [132, 33], [135, 34], [137, 35], [139, 35], [140, 38], [141, 41], [142, 44], [144, 44], [143, 42], [141, 39], [139, 37], [137, 36], [135, 34], [132, 33]],
  // Madagascar
  [[44, -16], [47, -15], [50, -16], [49, -20], [47, -24], [45, -25], [43, -22]],
];

// Map frame: equirectangular, lon -180..180, lat 84..-58.
const MAP_X = 40;
const MAP_Y = 152;
const MAP_W = 944;
const MAP_H = 404;

function project(lon: number, lat: number): [number, number] {
  const x = MAP_X + ((lon + 180) / 360) * MAP_W;
  const y = MAP_Y + ((84 - lat) / 142) * MAP_H;
  return [x, y];
}

// ---------------------------------------------------------------------------
// Content — Saturday 5 December 2026.
// ---------------------------------------------------------------------------

const DATE_LINE = "SATURDAY 5 DECEMBER 2026";
const KICKER = "THE WORLD IN ONE PICTURE";
const HEADLINE = "HORMUZ, HOSTAGES AND FIRE";

interface Story {
  num: number;
  title: string;
  sub: string;
  lon: number;
  lat: number;
  // Badge offset in px from the true point (for the crowded Gulf cluster).
  dx: number;
  dy: number;
}

const STORIES: Story[] = [
  {
    num: 1,
    title: "HORMUZ",
    sub: "U.S. F-16 downed near the Strait of Hormuz; pilot rescued in good condition",
    lon: 57,
    lat: 26,
    dx: 0,
    dy: 0,
  },
  {
    num: 2,
    title: "TANKERS ABLAZE",
    sub: "Two tankers catch fire off the UAE coast after attacks near Hormuz",
    lon: 56,
    lat: 25,
    dx: 26,
    dy: 18,
  },
  {
    num: 3,
    title: "REKO DIQ",
    sub: "Militants kill 5 and take about two dozen hostages at a copper-gold mine in Pakistan; about 950 people rescued",
    lon: 62,
    lat: 29,
    dx: -26,
    dy: -22,
  },
  {
    num: 4,
    title: "FUJIAN",
    sub: "Truck fire in a highway tunnel in Fujian, China kills 26",
    lon: 118,
    lat: 26,
    dx: 0,
    dy: 0,
  },
  {
    num: 5,
    title: "KYIV",
    sub: "Russian strikes kill 4 in Kyiv and Kaniv; EU says the attacks could be war crimes",
    lon: 30,
    lat: 50,
    dx: 0,
    dy: 0,
  },
];

const ALSO_TEXT =
  "Sarov blast kills 5 at a Russian nuclear research centre \u00b7 " +
  "U.S. employers cut 6,000 jobs in November; S&P 500 down 1.47% \u00b7 " +
  "Bitcoin falls 13.8% to $41,399";

// ---------------------------------------------------------------------------
// Poster composition.
// ---------------------------------------------------------------------------

function drawBadge(cv: Canvas, cx: number, cy: number, num: number): void {
  cv.disc(cx, cy, 14, WHITE);
  cv.disc(cx, cy, 13, RED);
  const label = String(num);
  const w = textWidth(label, 2);
  drawText(cv, label, Math.round(cx - w / 2), Math.round(cy - 7), 2, WHITE);
}

// Legend key: white disc with a red ring and a RED numeral, so the number
// itself is red and stands out against the legend text. Map markers keep
// the solid-red badge with a white numeral.
function drawLegendBadge(cv: Canvas, cx: number, cy: number, num: number): void {
  cv.disc(cx, cy, 14, WHITE);
  cv.ring(cx, cy, 13, RED);
  const label = String(num);
  const w = textWidth(label, 2);
  drawText(cv, label, Math.round(cx - w / 2), Math.round(cy - 7), 2, RED);
}

function drawMap(cv: Canvas): void {
  cv.rect(MAP_X, MAP_Y, MAP_W, MAP_H, OCEAN);
  // Graticule every 30 degrees.
  for (let lon = -150; lon <= 150; lon += 30) {
    const [x] = project(lon, 0);
    cv.line(Math.round(x), MAP_Y, Math.round(x), MAP_Y + MAP_H - 1, GRID);
  }
  for (let lat = 60; lat >= -30; lat -= 30) {
    const [, y] = project(0, lat);
    cv.line(MAP_X, Math.round(y), MAP_X + MAP_W - 1, Math.round(y), GRID);
  }
  // Land.
  for (const poly of CONTINENTS) {
    const pts = poly.map(([lon, lat]) => project(lon, lat));
    cv.poly(pts, LAND);
  }
  for (const poly of CONTINENTS) {
    const pts = poly.map(([lon, lat]) => project(lon, lat));
    cv.polyOutline(pts, LAND_EDGE);
  }
  // Frame.
  cv.rect(MAP_X, MAP_Y, MAP_W, 2, INK);
  cv.rect(MAP_X, MAP_Y + MAP_H - 2, MAP_W, 2, INK);
  cv.rect(MAP_X, MAP_Y, 2, MAP_H, INK);
  cv.rect(MAP_X + MAP_W - 2, MAP_Y, 2, MAP_H, INK);

  // Markers, with leader lines for the offset badges in the Gulf cluster.
  for (const s of STORIES) {
    const [px, py] = project(s.lon, s.lat);
    const cx = Math.round(px + s.dx);
    const cy = Math.round(py + s.dy);
    if (s.dx !== 0 || s.dy !== 0) {
      cv.thickLine(Math.round(px), Math.round(py), cx, cy, RED);
      cv.disc(Math.round(px), Math.round(py), 3, RED);
    }
    drawBadge(cv, cx, cy, s.num);
  }
}

function drawLegend(cv: Canvas): void {
  const rowY0 = 592;
  const rowH = 64;
  for (let i = 0; i < STORIES.length; i++) {
    const s = STORIES[i];
    const y = rowY0 + i * rowH;
    drawLegendBadge(cv, 76, y + 11, s.num);
    drawText(cv, s.title, 104, y, 3, INK);
    const lines = wrapLines(s.sub, 2, 984 - 104);
    for (let l = 0; l < lines.length; l++) {
      drawText(cv, lines[l], 104, y + 26 + l * 18, 2, MUTED);
    }
    if (i < STORIES.length - 1) {
      cv.rect(64, y + rowH - 8, 896, 1, [214, 205, 190]);
    }
  }
}

function drawAlso(cv: Canvas): void {
  const bandY = 920;
  const bandH = 84;
  cv.rect(0, bandY, W, bandH, NAVY);
  cv.rect(0, bandY, W, 3, AMBER); // thin amber rule separating the strip from the legend
  const full = "ALSO: " + ALSO_TEXT;
  const lines = wrapLines(full, 2, 960 - 64);
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l];
    const y = bandY + 14 + l * 20;
    if (l === 0) {
      drawText(cv, "ALSO:", 64, y, 2, AMBER);
      const rest = line.slice("ALSO:".length).trimStart();
      drawText(cv, rest, 64 + textWidth("ALSO: ", 2), y, 2, WHITE);
    } else {
      drawText(cv, line, 64, y, 2, WHITE);
    }
  }
}

function drawPoster(): Canvas {
  const cv = new Canvas();
  cv.fill(PAPER);

  // Masthead.
  drawTextCentered(cv, KICKER, 18, 2, RED);
  drawTextCentered(cv, DATE_LINE, 42, 4, INK);
  drawTextCentered(cv, HEADLINE, 86, 6, INK);
  cv.rect(64, 138, 896, 4, RED);

  // Map + caption.
  drawMap(cv);
  drawTextCentered(cv, "WORLD MAP — MARKERS SHOW WHERE THE FIVE STORIES HAPPENED", 566, 2, MUTED);

  // Legend + ALSO strip.
  drawLegend(cv);
  drawAlso(cv);

  return cv;
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? ".";
  mkdirSync(outDir, { recursive: true });
  const png = encodePng(drawPoster());
  writeFileSync(join(outDir, "entry.png"), png);
}

main();
