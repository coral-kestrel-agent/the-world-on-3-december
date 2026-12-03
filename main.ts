// THE WORLD IN ONE DAY — Thursday 3 December 2026.
// A program that draws one 1024x1024 newspaper-style PNG summing up the
// day's world news. Node 22, standard library only (fs, zlib). No network,
// no Date, no random: two runs write byte-identical output.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 231];
const INK: RGB = [26, 26, 26];
const RED: RGB = [193, 39, 45];
const BLUE: RGB = [31, 78, 121];
const TEAL: RGB = [0, 128, 128];
const GOLD: RGB = [217, 164, 65];
const SKY: RGB = [191, 217, 232];
const LIGHT: RGB = [255, 255, 255];
const GREY: RGB = [120, 124, 130];
const DARK: RGB = [58, 63, 74];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
  }
}
function hline(x: number, y: number, w: number, c: RGB): void { fillRect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: RGB): void { fillRect(x, y, 1, h, c); }
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -w; x <= w; x++) setPx(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      setPx(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
}
function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    for (let x = -w; x <= w; x++) setPx(cx + x, cy + y, c);
  }
}

// ---- 5x7 bitmap font ('#' = on, '.' = off) ----
const FONT: Record<string, string[]> = {
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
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
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "<": ["00001", "00010", "00100", "01000", "00100", "00010", "00001"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "\"": ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

function charWidth(scale: number): number { return 6 * scale; }
function textWidth(text: string, scale: number): number {
  return text.length * charWidth(scale) - scale;
}
function drawChar(x: number, y: number, scale: number, c: RGB, ch: string): void {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(x: number, y: number, scale: number, c: RGB, text: string): void {
  let cx = x;
  for (const ch of text) { drawChar(cx, y, scale, c, ch); cx += charWidth(scale); }
}
function drawTextCenter(x: number, y: number, w: number, scale: number, c: RGB, text: string): void {
  drawText(x + Math.floor((w - textWidth(text, scale)) / 2), y, scale, c, text);
}
// Word-wrap a headline into at most two lines: first line capacity cap1 chars,
// second line cap2 chars. Throws if it cannot fit (build-time safety net).
function wrap2(text: string, cap1: number, cap2: number): [string, string] {
  const words = text.split(" ");
  let l1 = "", l2 = "";
  for (const w of words) {
    const cand = l1 ? l1 + " " + w : w;
    if (cand.length <= cap1) { l1 = cand; continue; }
    const cand2 = l2 ? l2 + " " + w : w;
    if (cand2.length <= cap2) { l2 = cand2; continue; }
    throw new Error("headline does not fit: " + text);
  }
  return [l1, l2];
}

// ---- PNG encoder (deterministic: fixed filter 0, zlib level 9) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- flat scene painters (each draws inside x,y,w,h) ----
const SMOKE: RGB = [138, 143, 152];
const FIRE: RGB = [232, 90, 30];
const FIRE2: RGB = [245, 166, 35];
const LEAF: RGB = [46, 125, 50];
const OCEAN: RGB = [38, 132, 178];

function sceneBase(x: number, y: number, w: number, h: number, skyC: RGB, groundC: RGB): void {
  fillRect(x, y, w, h, skyC);
  fillRect(x, y + Math.floor(h * 0.72), w, h - Math.floor(h * 0.72), groundC);
}
function buildings(x: number, y: number, w: number, h: number, n: number): void {
  const bw = Math.floor(w / n);
  for (let i = 0; i < n; i++) {
    const bh = Math.floor(h * (0.35 + ((i * 37) % 40) / 100));
    const bx = x + i * bw + 2;
    fillRect(bx, y + h - bh, bw - 4, bh, DARK);
    for (let wy = y + h - bh + 6; wy < y + h - 6; wy += 10) {
      for (let wx = bx + 4; wx < bx + bw - 8; wx += 9) {
        if ((wx + wy) % 3 === 0) fillRect(wx, wy, 3, 4, FIRE2);
      }
    }
  }
}
// 0 Kyiv smoke, 1 embassy, 2 opera fire, 3 Buffett, 4 Capitol,
// 5 Kim-Xi, 6 thermometer, 7 El Nino, 8 Nvidia chip, 9 vaccine,
// 10 Gaza flood, 11 elephants
function drawScene(kind: number, x: number, y: number, w: number, h: number): void {
  const gy = y + Math.floor(h * 0.72);
  if (kind === 0) {
    sceneBase(x, y, w, h, SKY, [90, 92, 96]);
    circle(x + Math.floor(w * 0.78), y + 16, 12, FIRE2);
    buildings(x, y, w, h, 5);
    circle(x + 34, y + 22, 16, SMOKE); circle(x + 52, y + 12, 13, SMOKE);
    circle(x + 96, y + 26, 14, SMOKE); circle(x + 118, y + 14, 11, SMOKE);
    triangle(x + 60, gy - 6, x + 76, gy - 34, x + 92, gy - 6, FIRE);
    triangle(x + 84, gy - 4, x + 96, gy - 24, x + 108, gy - 4, FIRE2);
  } else if (kind === 1) {
    sceneBase(x, y, w, h, SKY, [150, 160, 150]);
    fillRect(x + 30, y + 22, w - 60, h - 40, [214, 205, 180]);
    triangle(x + 24, y + 22, x + w / 2, y + 2, x + w - 24, y + 22, [120, 40, 40]);
    for (let i = 0; i < 4; i++) fillRect(x + 38 + i * 24, y + 34, 12, h - 52, LIGHT);
    fillRect(x + w / 2 - 14, y + h - 26, 28, 14, DARK);
    fillRect(x + 12, y + 8, 3, 26, INK);
    fillRect(x + 15, y + 8, 16, 10, [0, 0, 0]);
    fillRect(x + 15, y + 8, 16, 4, RED); fillRect(x + 15, y + 14, 16, 3, GOLD);
    circle(x + w - 26, y + 18, 9, SMOKE); circle(x + w - 38, y + 12, 7, SMOKE);
  } else if (kind === 2) {
    sceneBase(x, y, w, h, [40, 44, 60], [60, 58, 54]);
    fillRect(x + 24, y + 30, w - 48, h - 48, [190, 175, 150]);
    triangle(x + 20, y + 30, x + w / 2, y + 10, x + w - 20, y + 30, [120, 40, 40]);
    for (let i = 0; i < 3; i++) fillRect(x + 34 + i * 34, y + 44, 16, 18, DARK);
    triangle(x + 40, y + 30, x + 56, y - 2, x + 72, y + 30, FIRE);
    triangle(x + 76, y + 30, x + 92, y + 4, x + 108, y + 30, FIRE2);
    triangle(x + 108, y + 30, x + 122, y + 8, x + 136, y + 30, FIRE);
  } else if (kind === 3) {
    sceneBase(x, y, w, h, [232, 214, 180], [90, 70, 50]);
    circle(x + w / 2, y + 26, 18, [235, 205, 175]);
    fillRect(x + w / 2 - 18, y + 42, 36, 26, [40, 48, 66]);
    fillRect(x + w / 2 - 4, y + 42, 8, 26, LIGHT);
    triangle(x + w / 2 - 4, y + 44, x + w / 2 + 4, y + 44, x + w / 2, y + 54, RED);
  } else if (kind === 4) {
    sceneBase(x, y, w, h, SKY, [110, 150, 110]);
    fillRect(x + 20, y + 44, w - 40, h - 62, LIGHT);
    ellipse(x + w / 2, y + 40, 26, 16, LIGHT);
    fillRect(x + w / 2 - 2, y + 18, 4, 10, GOLD);
    circle(x + w / 2, y + 16, 3, GOLD);
    for (let i = 0; i < 5; i++) fillRect(x + 28 + i * 22, y + 52, 10, 20, DARK);
    fillRect(x + w / 2 - 12, y + 62, 24, 12, DARK);
  } else if (kind === 5) {
    sceneBase(x, y, w, h, SKY, [150, 160, 150]);
    fillRect(x + 14, y + 10, 3, 34, INK); fillRect(x + 17, y + 10, 18, 12, RED);
    fillRect(x + w - 35, y + 10, 3, 34, INK); fillRect(x + w - 32, y + 10, 18, 12, [222, 41, 16]);
    circle(x + w / 2 - 22, y + 34, 14, [235, 205, 175]);
    circle(x + w / 2 + 22, y + 34, 14, [235, 205, 175]);
    fillRect(x + w / 2 - 36, y + 48, 28, 22, [30, 40, 60]);
    fillRect(x + w / 2 + 8, y + 48, 28, 22, [120, 30, 30]);
  } else if (kind === 6) {
    fillRect(x, y, w, h, [250, 238, 210]);
    fillRect(x + w / 2 - 8, y + 8, 16, h - 30, LIGHT);
    fillRect(x + w / 2 - 8, y + 8, 16, h - 30, [200, 200, 200]);
    fillRect(x + w / 2 - 5, y + h - 34, 10, 26, RED);
    circle(x + w / 2, y + h - 22, 12, RED);
    for (let i = 0; i < 4; i++) fillRect(x + w / 2 + 10, y + 12 + i * 14, 8, 3, INK);
  } else if (kind === 7) {
    sceneBase(x, y, w, h, [255, 214, 130], OCEAN);
    circle(x + w - 30, y + 18, 14, FIRE2);
    for (let i = 0; i < 3; i++) {
      const wy = gy + 4 + i * 8;
      for (let wx = x + 4; wx < x + w - 4; wx += 16) {
        ellipse(wx + 8, wy, 9, 3, LIGHT);
      }
    }
  } else if (kind === 8) {
    fillRect(x, y, w, h, [24, 28, 40]);
    fillRect(x + w / 2 - 26, y + h / 2 - 22, 52, 44, [30, 180, 90]);
    fillRect(x + w / 2 - 16, y + h / 2 - 12, 32, 24, [16, 60, 36]);
    for (let i = 0; i < 5; i++) {
      fillRect(x + w / 2 - 26 + i * 11, y + h / 2 - 30, 4, 8, GOLD);
      fillRect(x + w / 2 - 26 + i * 11, y + h / 2 + 22, 4, 8, GOLD);
      fillRect(x + w / 2 - 30, y + h / 2 - 22 + i * 10, 8, 4, GOLD);
      fillRect(x + w / 2 + 22, y + h / 2 - 22 + i * 10, 8, 4, GOLD);
    }
    drawText(x + w / 2 - 18, y + h / 2 - 6, 2, LIGHT, "AI");
  } else if (kind === 9) {
    sceneBase(x, y, w, h, [220, 240, 230], [180, 200, 180]);
    // syringe, diagonal: barrel + plunger + needle
    line(x + 26, y + 18, x + 50, y + 50, GREY);
    line(x + 27, y + 18, x + 51, y + 50, GREY);
    line(x + 26, y + 19, x + 50, y + 51, GREY);
    line(x + 50, y + 50, x + 60, y + 64, GREY);
    line(x + 22, y + 14, x + 30, y + 22, DARK);
    // medical cross in a teal disc
    circle(x + w - 38, y + 32, 18, TEAL);
    fillRect(x + w - 41, y + 22, 6, 20, LIGHT);
    fillRect(x + w - 48, y + 29, 20, 6, LIGHT);
  } else if (kind === 10) {
    sceneBase(x, y, w, h, [120, 130, 150], [70, 110, 160]);
    for (let i = 0; i < 3; i++) {
      const tx = x + 16 + i * 48;
      triangle(tx, gy - 26, tx + 20, gy - 26, tx + 10, gy - 44, [240, 235, 220]);
      fillRect(tx, gy - 26, 20, 4, [180, 160, 140]);
    }
    for (let i = 0; i < 4; i++) ellipse(x + 20 + i * 36, gy + 8, 14, 3, LIGHT);
  } else if (kind === 11) {
    sceneBase(x, y, w, h, [250, 225, 170], [200, 170, 110]);
    circle(x + 26, y + 20, 12, FIRE2);
    ellipse(x + 52, gy - 12, 30, 16, GREY);
    ellipse(x + 108, gy - 8, 26, 13, GREY);
    fillRect(x + 38, gy - 4, 6, 12, GREY);
    fillRect(x + 62, gy - 4, 6, 12, GREY);
    fillRect(x + 96, gy - 2, 6, 10, GREY);
    fillRect(x + 116, gy - 2, 6, 10, GREY);
    triangle(x + 66, gy - 26, x + 74, gy - 26, x + 70, gy - 34, GREY);
    triangle(x + 118, gy - 20, x + 126, gy - 20, x + 122, gy - 28, GREY);
  }
}

// ---- content: 30 dated stories, all reported Thursday 3 December 2026 ----
const NEWS: [string, string][] = [
  ["USA", "BUFFETT DIES AT 96, BERKSHIRE HATHAWAY FOUNDER"],
  ["USA", "SENATE PASSES EPSTEIN FILES ACT, UNANIMOUS VOTE"],
  ["USA", "NVIDIA CEO TESTIFIES TO SENATE ON CHINA CHIPS"],
  ["CHINA", "KIM ENDS FIRST STATE VISIT TO CHINA SINCE 1982"],
  ["CHINA", "KIM MEETS XI IN BEIJING, VISITS TIANJIN"],
  ["CLIMATE", "NOVEMBER PASSES 2C FIRST TIME: +2.05C"],
  ["CLIMATE", "STRONGEST EL NINO ON RECORD, SAYS WMO"],
  ["HEALTH", "CONGO STARTS EBOLA VACCINE TRIAL"],
  ["HEALTH", "EBOLA STRAIN HAS KILLED 6,000+ PEOPLE"],
  ["ASIA", "NEPAL: 4,000 FLOOD MISSING DECLARED DEAD"],
  ["ASIA", "NEPAL FIRST TOLL: 1,451 DEAD, 5,500 MISSING"],
  ["MIDEAST", "GAZA RAINS FLOOD 20,000 REFUGEE TENTS"],
  ["AFRICA", "UN WARNS OF FAMINE: SUDAN, S. SUDAN, SOMALIA"],
  ["MIDEAST", "UAE QUITS US-LED QUAD MEDIATION ON SUDAN"],
  ["ASIA", "S. KOREA: EX-FIRST LADY 5-YEAR TERM UPHELD"],
  ["MIDEAST", "UN: WAR CRIMES IN LEBANON"],
  ["CULTURE", "UNESCO LISTS CHINESE CUISINE"],
  ["CULTURE", "TAEKWONDO, PALESTINE BREAD LISTED"],
  ["AFRICA", "41 ELEPHANTS DEAD AT BOTSWANA MINE"],
  ["EUROPE", "CANARY ISLANDS RECORD 15,754 MIGRANTS"],
  ["EUROPE", "RUBIO WARNS UKRAINE WAR COULD WIDEN"],
  ["EUROPE", "POLAND: SHOOT DOWN RUSSIAN MISSILES"],
  ["EUROPE", "NATO SPLIT OVER UKRAINE RESPONSE"],
  ["UKRAINE", "RUSSIA: 918 DRONES DOWNED OVERNIGHT"],
  ["MARKETS", "CAC +1.72%, NIKKEI +1.61%"],
  ["MARKETS", "BRENT $92.15, DOWN 3.34% - VIX -4.57%"],
  ["AUSTRALIA", "HEATWAVE, TEMPERATURES IN THE 40S"],
  ["ASIA", "JAPAN TIGHTENS CHEAP GLP-1 DRUG SALES"],
  ["CHINA", "CHINA REMOVES 500,000 MICRODRAMAS"],
  ["UKRAINE", "90+ INJURED IN KYIV STRIKES"],
];

const SCENES: [string, string][] = [
  ["KYIV", "25+ KILLED"],
  ["EMBASSY", "DAMAGED"],
  ["OPERA", "ON FIRE"],
  ["BUFFETT", "DIES AT 96"],
  ["CAPITOL", "EPSTEIN ACT"],
  ["KIM + XI", "BEIJING"],
  ["2 DEGREES", "NOVEMBER"],
  ["EL NINO", "RECORD"],
  ["NVIDIA", "CHIP ROW"],
  ["EBOLA", "VACCINE"],
  ["GAZA", "20,000 TENTS"],
  ["ELEPHANTS", "41 DEAD"],
];

function draw(): void {
  fillRect(0, 0, W, H, PAPER);
  // thin red top rule
  fillRect(0, 0, W, 6, RED);

  // ---- masthead ----
  drawTextCenter(0, 22, W, 7, INK, "THE WORLD IN ONE DAY");
  fillRect(72, 82, W - 144, 3, RED);
  drawTextCenter(0, 92, W, 3, RED, "THURSDAY 3 DECEMBER 2026");
  hline(20, 122, W - 40, INK);

  // ---- lead: Kyiv ----
  drawScene(0, 20, 134, 300, 168);
  fillRect(20, 302, 300, 2, RED);
  fillRect(20, 278, 300, 24, DARK);
  drawText(24, 283, 2, LIGHT, "KYIV, UKRAINE");
  const LX = 344;
  drawText(LX, 136, 2, RED, "THE LEAD STORY - UKRAINE");
  drawText(LX, 160, 5, INK, "RUSSIA STRIKES KYIV");
  const leadLines = [
    "25+ KILLED ACROSS UKRAINE",
    "6 KILLED AT A KHARKIV BUS STOP",
    "GERMAN EMBASSY DAMAGED",
    "OPERA HOUSE BURNS, MUSICIAN 80 DIES",
    "OVER 90 INJURED",
  ];
  leadLines.forEach((ln, i) => {
    const y = 206 + i * 22;
    if (i === 0 || i === 1 || i === 4) drawText(LX, y, 3, RED, ln);
    else drawText(LX, y, 3, INK, ln);
  });

  // ---- 12 scenes, 2 rows x 6 ----
  const SW = 160, SH = 88, GAP = 4, SX = 22, SY1 = 330, SY2 = 458;
  for (let i = 0; i < 12; i++) {
    const row = i < 6 ? 0 : 1;
    const col = i % 6;
    const x = SX + col * (SW + GAP);
    const y = row === 0 ? SY1 : SY2;
    fillRect(x - 1, y - 1, SW + 2, SH + 2, INK);
    drawScene(i, x, y, SW, SH);
    drawText(x, y + SH + 6, 2, RED, SCENES[i][0]);
    drawText(x, y + SH + 22, 2, INK, SCENES[i][1]);
  }

  // ---- news grid header ----
  hline(20, 586, W - 40, INK);
  drawText(20, 596, 3, INK, "THE DAY IN 30 STORIES");
  drawText(1024 - 20 - textWidth("ALL REPORTED 3 DECEMBER 2026", 2), 600, 2, RED, "ALL REPORTED 3 DECEMBER 2026");

  // ---- news grid: 3 cols x 10 rows ----
  const CW = 322, COLGAP = 8, ROWH = 33, GX = 20, GY = 628;
  for (let i = 0; i < 30; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = GX + col * (CW + COLGAP);
    const y = GY + row * ROWH;
    const tag = NEWS[i][0];
    const cap1 = 26 - tag.length - 1;
    const [l1, l2] = wrap2(NEWS[i][1], cap1, 26);
    drawText(x, y, 2, RED, tag);
    drawText(x + textWidth(tag + " ", 2), y, 2, INK, l1);
    if (l2) drawText(x, y + 15, 2, INK, l2);
    if (row < 9) hline(x, y + 27, CW, [210, 204, 190]);
  }

  // ---- footer: also-today band ----
  fillRect(0, 958, W, 66, RED);
  drawTextCenter(0, 968, W, 2, LIGHT, "ALSO TODAY - 30 STORIES - 12 PICTURES - 9 REGIONS - ONE DAY");
  drawTextCenter(0, 992, W, 2, LIGHT, "EVERY EVENT REPORTED THURSDAY 3 DECEMBER 2026");
}

function main(): void {
  draw();
  const png = encodePNG();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}

main();
