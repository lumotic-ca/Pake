#!/usr/bin/env node
/**
 * Regenerate src-tauri default icon assets from a source PNG.
 * Usage: node scripts/generate-default-icons.mjs [source.png]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import icongen from "icon-gen";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const defaultSource = path.join(
  repoRoot,
  "src-tauri",
  "icons",
  "icon-source.png",
);
const sourcePath = path.resolve(process.argv[2] || defaultSource);

const WIN_SIZES = [16, 24, 32, 48, 64, 128, 256];
const MAC_SIZES = [16, 32, 64, 128, 256, 512, 1024];
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

function buildIcoFromPngBuffers(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);

  const entries = [];
  let offset = 6 + frames.length * 16;
  for (const { size, png } of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push({ entry, png });
    offset += png.length;
  }

  return Buffer.concat([
    header,
    ...entries.flatMap(({ entry, png }) => [entry, png]),
  ]);
}

async function applyMacOSMask(inputPath, outputPath) {
  const mask = Buffer.from(
    '<svg width="1024" height="1024"><rect x="0" y="0" width="1024" height="1024" rx="224" ry="224" fill="white"/></svg>',
  );

  const maskedBuffer = await sharp(inputPath)
    .resize(1024, 1024, { fit: "contain", background: TRANSPARENT })
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();

  await sharp(maskedBuffer)
    .resize(840, 840, { fit: "contain", background: TRANSPARENT })
    .extend({
      top: 92,
      bottom: 92,
      left: 92,
      right: 92,
      background: TRANSPARENT,
    })
    .toFile(outputPath);
}

async function main() {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Source icon not found: ${sourcePath}`);
  }

  const normalized = path.join(repoRoot, ".tmp-icon-normalized.png");
  await sharp(sourcePath).ensureAlpha().png().toFile(normalized);
  const sourceBuffer = fs.readFileSync(normalized);

  const pngDir = path.join(repoRoot, "src-tauri", "png");
  const iconsDir = path.join(repoRoot, "src-tauri", "icons");
  fs.mkdirSync(pngDir, { recursive: true });
  fs.mkdirSync(iconsDir, { recursive: true });

  const png512 = path.join(pngDir, "icon_512.png");
  await sharp(sourceBuffer)
    .resize(512, 512, { fit: "contain", background: TRANSPARENT })
    .ensureAlpha()
    .png()
    .toFile(png512);
  console.log(`Wrote ${png512}`);

  for (const size of [32, 256]) {
    const frames = await Promise.all(
      WIN_SIZES.map(async (winSize) => {
        const png = await sharp(sourceBuffer)
          .resize(winSize, winSize, { fit: "contain", background: TRANSPARENT })
          .ensureAlpha()
          .png()
          .toBuffer();
        return { size: winSize, png };
      }),
    );
    const icoPath = path.join(pngDir, `icon_${size}.ico`);
    fs.writeFileSync(icoPath, buildIcoFromPngBuffers(frames));
    console.log(`Wrote ${icoPath}`);
  }

  const iconPng = path.join(iconsDir, "icon.png");
  await sharp(sourceBuffer)
    .resize(512, 512, { fit: "contain", background: TRANSPARENT })
    .ensureAlpha()
    .png()
    .toFile(iconPng);
  console.log(`Wrote ${iconPng}`);

  const macInput = path.join(repoRoot, ".tmp-icon-macos.png");
  await applyMacOSMask(normalized, macInput);
  const macOutDir = path.join(repoRoot, ".tmp-icon-macos-out");
  fs.rmSync(macOutDir, { recursive: true, force: true });
  fs.mkdirSync(macOutDir, { recursive: true });
  await icongen(macInput, macOutDir, {
    report: false,
    icns: { name: "icon", sizes: MAC_SIZES },
  });
  fs.copyFileSync(
    path.join(macOutDir, "icon.icns"),
    path.join(iconsDir, "icon.icns"),
  );
  console.log(`Wrote ${path.join(iconsDir, "icon.icns")}`);

  fs.copyFileSync(sourcePath, defaultSource);
  console.log(`Wrote ${defaultSource}`);

  fs.rmSync(normalized, { force: true });
  fs.rmSync(macInput, { force: true });
  fs.rmSync(macOutDir, { recursive: true, force: true });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
