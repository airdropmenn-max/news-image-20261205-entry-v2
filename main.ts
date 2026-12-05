// news-image-20261205-entry-v2 — main.ts
//
// Draws one 1024x1024 PNG summing up Saturday 5 December 2026's world
// news: six stories, one day. Pure Node 22 standard library (fs, zlib,
// crypto). No network, no randomness, no time: two runs write identical
// bytes. The picture is drawn from scratch — a tiny 5x7 bitmap font,
// flat vector shapes, and a hand-rolled PNG encoder.
//
// Layout (1024x1024):
//   masthead  y 0..214   — kicker, huge date, subline
//   grid      y 226..970 — 2 columns x 3 rows of story cards
//   footer    y 974..1024 — source line
// Each card: a coloured scene band on top (the picture), a bold title,
// and two short body lines in large type so the card still reads at 300px.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const NAVY = [13, 27, 46, 255]; // page background
const NAVY2 = [18, 38, 62, 255]; // masthead band
const GOLD = [232, 180, 74, 255];
const PAPER = [247, 243, 232, 255]; // card background
const INK = [20, 33, 61, 255]; // card text
const MUTED = [74, 90, 112, 255];
const WHITE = [255, 255, 255, 255];
const SKY = [46, 111, 163, 255];
const SKY_D = [28, 74, 116, 255];
const SEA = [22, 58, 92, 255];
const SAND = [200, 155, 90, 255];
const SAND_D = [168, 124, 66, 255];
const LEAF = [46, 125, 79, 255];
const LEAF_D = [30, 92, 56, 255];
const FIRE = [216, 84, 32, 255];
const FIRE2 = [240, 150, 40, 255];
const SMOKE = [120, 128, 138, 255];
const SMOKE_D = [88, 96, 106, 255];
const STEEL = [90, 107, 124, 255];
const STEEL_D = [58, 72, 86, 255];
const RED = [178, 44, 36, 255];
const CREAM = [238, 228, 203, 255];

// ------------------------------------------------------- 5x7 bitmap font
// Each glyph is 7 rows of 5 bits, "#" = on. Only capitals, digits and a
// few marks are needed: the whole design is set in capitals.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  ":": ["00000", "01100", "00000", "01100", "00000", "01100", "00000"],
  ";": ["00000", "01100", "00000", "01100", "00100", "01000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
};

// Width of a string in font units (6 per glyph, minus trailing space).
function textWidth(s: string): number {
  return Math.max(0, s.length * 6 - 1);
}

// ------------------------------------------------------------------ canvas
class Canvas {
  px = new Uint8Array(W * H * 4);
  set(x: number, y: number, c: number[]): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
    this.px[i + 3] = c[3];
  }
  rect(x: number, y: number, w: number, h: number, c: number[]): void {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) this.set(i, j, c);
  }
  circle(cx: number, cy: number, r: number, c: number[]): void {
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r) this.set(x, y, c);
      }
  }
  // Filled polygon (scanline, even-odd) from [x, y] points.
  poly(pts: number[][], c: number[]): void {
    let minY = H;
    let maxY = 0;
    for (const p of pts) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          const t = (y - a[1]) / (b[1] - a[1]);
          xs.push(Math.round(a[0] + t * (b[0] - a[0])));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = xs[k]; x <= xs[k + 1]; x++) this.set(x, y, c);
    }
  }
  // Bresenham line, 1px.
  line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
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
  // Thick line drawn as a filled quad.
  thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: number[]): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (t / 2);
    const ny = (dx / len) * (t / 2);
    this.poly(
      [
        [Math.round(x0 + nx), Math.round(y0 + ny)],
        [Math.round(x1 + nx), Math.round(y1 + ny)],
        [Math.round(x1 - nx), Math.round(y1 - ny)],
        [Math.round(x0 - nx), Math.round(y0 - ny)],
      ],
      c,
    );
  }
  // Text: scale s means each font pixel is s x s. Returns drawn width.
  text(x: number, y: number, s: string, scale: number, c: number[]): number {
    let cx = x;
    for (const ch of s) {
      const g = FONT[ch] ?? FONT["?"];
      for (let r = 0; r < 7; r++)
        for (let col = 0; col < 5; col++)
          if (g[r][col] === "1")
            this.rect(cx + col * scale, y + r * scale, scale, scale, c);
      cx += 6 * scale;
    }
    return cx - x - scale;
  }
  textCenter(cx: number, y: number, s: string, scale: number, c: number[]): void {
    const w = textWidth(s) * scale;
    this.text(cx - Math.floor(w / 2), y, s, scale, c);
  }
}

// -------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePng(cv: Canvas): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    Buffer.from(cv.px.buffer, y * W * 4, W * 4).copy(
      raw,
      y * (1 + W * 4) + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- scene art
// Each scene is drawn inside a band (bx, by, bw, bh). Scenes are flat
// vector shapes with hard edges so they stay crisp when shrunk.

// 1 — F-16 fighter jet, side profile, diving over the sea.
// A real fighter silhouette, not an abstract dart: long pointed nose,
// bubble canopy, one swept main wing, tall tail fin, twin tailplanes,
// engine nozzle, and a smoke trail behind it.
function sceneJet(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, SKY);
  cv.rect(bx, by + 62, bw, 34, SKY_D); // distant haze band
  // Sea: dark water with three white wave lines.
  cv.rect(bx, by + 62, bw, bh - 62, SEA);
  cv.thickLine(bx + 8, by + 74, bx + 150, by + 70, 3, WHITE);
  cv.thickLine(bx + 260, by + 80, bx + 430, by + 76, 3, WHITE);
  cv.thickLine(bx + 60, by + 88, bx + 300, by + 85, 3, [150, 190, 220, 255]);
  // Smoke trail from the jet's tail.
  cv.thickLine(bx + 60, by + 30, bx + 150, by + 40, 5, SMOKE);
  cv.thickLine(bx + 150, by + 40, bx + 210, by + 46, 4, SMOKE_D);
  // Jet body, nose to the right, slightly nose-down. Light hull against
  // the dark sky and sea so the silhouette reads at any size.
  const jet: number[][] = [
    [bx + 205, by + 42], // tail tip top
    [bx + 248, by + 26], // tail fin leading edge up
    [bx + 260, by + 26],
    [bx + 272, by + 46], // fin trailing edge
    [bx + 330, by + 44], // spine
    [bx + 420, by + 40], // nose tip
    [bx + 330, by + 52], // belly front
    [bx + 268, by + 54], // belly
    [bx + 205, by + 52], // nozzle
  ];
  cv.poly(jet, [205, 216, 228, 255]);
  // Bubble canopy.
  cv.poly(
    [
      [bx + 316, by + 42],
      [bx + 340, by + 34],
      [bx + 360, by + 36],
      [bx + 352, by + 44],
      [bx + 322, by + 45],
    ],
    [120, 180, 215, 255],
  );
  // Swept main wing: big, pale, angled sharply back — the clearest
  // fighter cue in side profile.
  cv.poly(
    [
      [bx + 264, by + 46],
      [bx + 304, by + 46],
      [bx + 250, by + 94],
      [bx + 226, by + 94],
    ],
    [238, 244, 250, 255],
  );
  // Tailplane, pale like the wing.
  cv.poly(
    [
      [bx + 210, by + 46],
      [bx + 232, by + 46],
      [bx + 202, by + 72],
      [bx + 188, by + 72],
    ],
    [238, 244, 250, 255],
  );
  // Engine nozzle + flame flicker.
  cv.rect(bx + 196, by + 44, 10, 8, [30, 38, 50, 255]);
  cv.poly(
    [
      [bx + 196, by + 46],
      [bx + 182, by + 48],
      [bx + 196, by + 50],
    ],
    FIRE2,
  );
  // Roundel on the wing root — plain white disc (no red star: this is
  // a US jet, a red star would read as a Russian marking).
  cv.circle(bx + 286, by + 50, 5, WHITE);
  cv.circle(bx + 286, by + 50, 3, [28, 48, 96, 255]);
}

// 2 — Abu Dhabi talks: three flags (US, Russia, Ukraine) over a skyline
// of domes and towers, warm desert light.
function sceneTalks(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, SAND);
  cv.rect(bx, by + 58, bw, bh - 58, SAND_D);
  // Skyline: dome, minaret-like towers, blocks.
  cv.rect(bx + 20, by + 66, 60, 30, [120, 88, 48, 255]);
  cv.circle(bx + 50, by + 66, 16, [120, 88, 48, 255]);
  cv.rect(bx + 96, by + 56, 14, 40, [120, 88, 48, 255]);
  cv.poly([[bx + 96, by + 56], [bx + 110, by + 44], [bx + 110, by + 56]], [120, 88, 48, 255]);
  cv.rect(bx + 380, by + 60, 70, 36, [120, 88, 48, 255]);
  cv.rect(bx + 330, by + 70, 40, 26, [120, 88, 48, 255]);
  cv.circle(bx + 350, by + 70, 12, [120, 88, 48, 255]);
  // Three flag poles with waving flags.
  const flags: { x: number; stripes: number[][] }[] = [
    { x: bx + 150, stripes: [[178, 44, 36, 255], [255, 255, 255, 255], [178, 44, 36, 255], [255, 255, 255, 255], [178, 44, 36, 255]] },
    { x: bx + 235, stripes: [[255, 255, 255, 255], [28, 74, 116, 255], [178, 44, 36, 255]] },
    { x: bx + 320, stripes: [[46, 111, 163, 255], [240, 200, 40, 255]] },
  ];
  for (const f of flags) {
    cv.rect(f.x, by + 12, 3, 84, [60, 44, 28, 255]);
    const fh = Math.floor(34 / f.stripes.length);
    for (let i = 0; i < f.stripes.length; i++)
      cv.rect(f.x + 3, by + 12 + i * fh, 52, fh, f.stripes[i]);
    // Blue canton on the US flag.
    if (f.x === bx + 150) cv.rect(f.x + 3, by + 12, 20, 14, [28, 48, 96, 255]);
  }
  // A table between the flags: three chairs, one round table.
  cv.rect(bx + 196, by + 84, 76, 5, [90, 64, 36, 255]);
  cv.rect(bx + 200, by + 89, 5, 7, [90, 64, 36, 255]);
  cv.rect(bx + 263, by + 89, 5, 7, [90, 64, 36, 255]);
}

// 3 — Kyiv mall: a three-storey shopping centre with a glass front, a
// "MALL" sign, a jagged hole in the roof, fire and a smoke plume.
function sceneMall(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, [210, 196, 170, 255]);
  cv.rect(bx, by + 78, bw, bh - 78, [140, 132, 116, 255]);
  // Main block.
  cv.rect(bx + 70, by + 22, 330, 74, [245, 240, 228, 255]);
  cv.rect(bx + 70, by + 22, 330, 8, [200, 60, 44, 255]); // roof trim
  // Glass shopfront: two rows of windows.
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 8; c++)
      cv.rect(bx + 82 + c * 38, by + 38 + r * 24, 30, 18, r === 0 ? [120, 170, 205, 255] : [90, 140, 180, 255]);
  // Doors in the middle.
  cv.rect(bx + 216, by + 74, 36, 22, [60, 70, 84, 255]);
  // MALL sign letters on the roof trim.
  cv.text(bx + 210, by + 6, "MALL", 2, [120, 30, 22, 255]);
  // Jagged hole in the roof, left of centre, with fire inside.
  cv.poly(
    [
      [bx + 96, by + 22],
      [bx + 118, by + 30],
      [bx + 132, by + 22],
      [bx + 152, by + 30],
      [bx + 146, by + 38],
      [bx + 108, by + 38],
    ],
    [40, 32, 28, 255],
  );
  cv.poly(
    [
      [bx + 112, by + 30],
      [bx + 122, by + 18],
      [bx + 130, by + 30],
      [bx + 138, by + 20],
      [bx + 142, by + 32],
    ],
    FIRE2,
  );
  // Smoke plume rising from the hole.
  cv.circle(bx + 122, by + 8, 10, SMOKE);
  cv.circle(bx + 138, by + 2, 8, SMOKE_D);
  // Rubble at the base.
  cv.poly([[bx + 90, by + 96], [bx + 120, by + 88], [bx + 150, by + 96]], [90, 84, 74, 255]);
  cv.poly([[bx + 330, by + 96], [bx + 360, by + 90], [bx + 388, by + 96]], [90, 84, 74, 255]);
}

// 4 — Papua: the island of New Guinea drawn to its real outline — the
// Bird's Head peninsula in the west, the long tapering body to the east
// — on a sea, with red markers where the unrest hit hardest.
function scenePapua(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, [64, 130, 170, 255]);
  // Island outline, traced to the real shape: a wide Bird's Head lobe
  // in the west (with its deep Cenderawasih Bay notch on the north
  // coast), a narrow neck, then the long body tapering to the east,
  // with the Fly River bulge on the south coast.
  const island: number[][] = [
    [bx + 18, by + 38], // Bird's Head, north-west tip
    [bx + 34, by + 18],
    [bx + 72, by + 12], // head top
    [bx + 102, by + 18],
    [bx + 108, by + 30], // head east, into the neck
    [bx + 96, by + 44], // neck pinch (north side)
    [bx + 118, by + 52],
    [bx + 132, by + 38], // Cenderawasih Bay: deep notch
    [bx + 150, by + 52],
    [bx + 186, by + 32], // north coast resumes
    [bx + 250, by + 26],
    [bx + 330, by + 32],
    [bx + 420, by + 44], // eastern tip
    [bx + 446, by + 52],
    [bx + 420, by + 62],
    [bx + 350, by + 66], // south-east coast
    [bx + 306, by + 82], // Fly River delta bulge
    [bx + 268, by + 72],
    [bx + 210, by + 64],
    [bx + 158, by + 68], // south coast
    [bx + 122, by + 62],
    [bx + 104, by + 70], // neck pinch (south side)
    [bx + 88, by + 62],
    [bx + 58, by + 64], // Bird's Head, south-west
    [bx + 28, by + 54],
  ];
  cv.poly(island, LEAF);
  // Highlands ridge line.
  cv.thickLine(bx + 120, by + 44, bx + 400, by + 48, 3, LEAF_D);
  // Red markers: Wamena (inland, centre) and Jayapura (north coast).
  const mark = (x: number, y: number): void => {
    cv.circle(x, y, 7, RED);
    cv.circle(x, y, 3, WHITE);
    cv.poly([[x - 5, y - 12], [x + 5, y - 12], [x, y - 4]], FIRE2);
  };
  mark(bx + 250, by + 48);
  mark(bx + 330, by + 34);
  mark(bx + 90, by + 36);
  // Label inside the sea, bottom right.
  cv.text(bx + 330, by + 78, "PAPUA", 2, WHITE);
}

// 5 — Bolton: a courthouse facade — pediment, four columns, steps —
// with a judge's gavel laid across the steps.
function sceneCourt(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, [96, 112, 132, 255]);
  cv.rect(bx, by + 76, bw, bh - 76, [70, 84, 102, 255]);
  // Pediment: narrower and taller than the block, classical temple.
  cv.poly([[bx + 150, by + 8], [bx + 320, by + 8], [bx + 235, by + 34]], CREAM);
  cv.circle(bx + 235, by + 22, 6, STEEL_D);
  // Entablature + columns.
  cv.rect(bx + 130, by + 34, 210, 6, CREAM);
  for (let i = 0; i < 4; i++) cv.rect(bx + 140 + i * 52, by + 40, 12, 36, CREAM);
  cv.rect(bx + 130, by + 76, 210, 5, CREAM);
  // Door.
  cv.rect(bx + 222, by + 56, 26, 20, [40, 50, 66, 255]);
  // Steps.
  cv.rect(bx + 110, by + 81, 250, 5, [200, 192, 172, 255]);
  cv.rect(bx + 100, by + 86, 270, 5, [180, 172, 152, 255]);
  cv.rect(bx + 90, by + 91, 290, 5, [160, 152, 132, 255]);
  // Gavel: chunky head + handle, diagonal across the lower right.
  cv.thickLine(bx + 392, by + 62, bx + 438, by + 90, 7, [90, 60, 36, 255]);
  cv.rect(bx + 374, by + 54, 26, 14, [110, 74, 44, 255]);
  cv.rect(bx + 374, by + 54, 26, 4, [140, 98, 58, 255]);
}

// 6 — Sarov: a research facility — grey blocks, a chimney, a dome —
// with an orange blast starburst and a smoke column. No radiation
// symbols as fact: the blast was in a conventional-weapons shop.
function sceneSarov(cv: Canvas, bx: number, by: number, bw: number, bh: number): void {
  cv.rect(bx, by, bw, bh, [150, 140, 120, 255]);
  cv.rect(bx, by + 70, bw, bh - 70, [110, 102, 86, 255]);
  // Facility blocks.
  cv.rect(bx + 40, by + 46, 90, 50, STEEL_D);
  cv.rect(bx + 140, by + 56, 70, 40, STEEL);
  cv.rect(bx + 220, by + 62, 110, 34, STEEL_D);
  // Chimney + dome.
  cv.rect(bx + 350, by + 26, 16, 70, [70, 66, 60, 255]);
  cv.circle(bx + 400, by + 70, 24, STEEL);
  cv.rect(bx + 376, by + 70, 48, 26, STEEL);
  // Windows.
  for (let i = 0; i < 4; i++) cv.rect(bx + 52 + i * 20, by + 58, 12, 10, [240, 200, 90, 255]);
  // Blast starburst over the middle block.
  const cx = bx + 175;
  const cy = by + 44;
  const star: number[][] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r = i % 2 === 0 ? 26 : 10;
    star.push([Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]);
  }
  cv.poly(star, FIRE2);
  cv.poly(
    [
      [cx - 12, cy],
      [cx, cy - 12],
      [cx + 12, cy],
      [cx, cy + 12],
    ],
    FIRE,
  );
  // Smoke column.
  cv.circle(bx + 175, by + 14, 9, SMOKE);
  cv.circle(bx + 190, by + 6, 7, SMOKE_D);
}

// ------------------------------------------------------------ page layout
const CARDS = [
  {
    n: "1",
    title: "F-16 DOWN",
    l1: "JET DOWN IN HORMUZ;",
    l2: "PILOT RESCUED ALIVE",
    scene: sceneJet,
  },
  {
    n: "2",
    title: "TALKS END",
    l1: "US-RUSSIA-UKRAINE",
    l2: "TALKS END, NO DEAL",
    scene: sceneTalks,
  },
  {
    n: "3",
    title: "KYIV MALL HIT",
    l1: "STRIKE HITS MALL;",
    l2: "FOUR KILLED IN KYIV",
    scene: sceneMall,
  },
  {
    n: "4",
    title: "PAPUA UNREST",
    l1: "DEADLY RIOTS SPREAD",
    l2: "ACROSS PAPUA",
    scene: scenePapua,
  },
  {
    n: "5",
    title: "BOLTON SENTENCED",
    l1: "EX-ADVISER GETS",
    l2: "6 MONTHS IN PRISON",
    scene: sceneCourt,
  },
  {
    n: "6",
    title: "SAROV BLAST",
    l1: "BLAST KILLS FIVE;",
    l2: "NO RADIATION LEAK",
    scene: sceneSarov,
  },
];

function drawCard(cv: Canvas, x: number, y: number, w: number, h: number, card: (typeof CARDS)[number]): void {
  cv.rect(x, y, w, h, PAPER);
  // Scene band on top.
  card.scene(cv, x, y, w, 96);
  // Number chip overlapping the scene's top-left corner.
  cv.circle(x + 20, y + 20, 13, GOLD);
  cv.textCenter(x + 20, y + 11, card.n, 3, INK);
  // Title + two body lines, large type for the 300px read.
  cv.text(x + 14, y + 106, card.title, 5, INK);
  cv.rect(x + 14, y + 148, 64, 4, GOLD);
  cv.text(x + 14, y + 162, card.l1, 4, INK);
  cv.text(x + 14, y + 194, card.l2, 4, INK); // same dark ink: legible at 300px
}

function drawPage(cv: Canvas): void {
  cv.rect(0, 0, W, H, NAVY);
  // Masthead.
  cv.rect(0, 0, W, 214, NAVY2);
  cv.rect(0, 214, W, 3, GOLD);
  cv.textCenter(512, 22, "THE WORLD IN ONE DAY", 3, GOLD);
  cv.textCenter(512, 52, "5 DECEMBER 2026", 11, WHITE);
  cv.rect(112, 152, 800, 2, [60, 84, 112, 255]);
  cv.textCenter(512, 168, "SATURDAY * SIX STORIES FROM AROUND THE WORLD", 3, [190, 205, 220, 255]);
  // Grid: 2 columns x 3 rows.
  const gx = 16;
  const gy = 226;
  const cw = 488;
  const ch = 240;
  const gap = 16;
  CARDS.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawCard(cv, gx + col * (cw + gap), gy + row * (ch + 8), cw, ch, card);
  });
  // Footer.
  cv.textCenter(
    512,
    986,
    "AS REPORTED 4-5 DEC 2026 * SIX STORIES, ONE DAY",
    3,
    [150, 168, 188, 255],
  );
}

// ------------------------------------------------------------------- main
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  const cv = new Canvas();
  drawPage(cv);
  const png = encodePng(cv);
  mkdirSync(outDir, { recursive: true });
  const outPath = `${outDir}/entry.png`;
  writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${outPath}: ${png.length} bytes, sha256 ${sha}`);
}

main();
