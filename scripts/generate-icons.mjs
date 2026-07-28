import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import pngToIco from "png-to-ico";
import sharp from "sharp";

const root = process.cwd();
const source = path.join(root, "assets", "icon.svg");
const buildDir = path.join(root, "build");

await mkdir(buildDir, { recursive: true });

const svg = await readFile(source);
const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
const pngFiles = [];

for (const size of sizes) {
  const file = path.join(buildDir, `icon-${size}.png`);
  await sharp(svg).resize(size, size).png().toFile(file);
  pngFiles.push(file);
}

await sharp(svg).resize(512, 512).png().toFile(path.join(buildDir, "icon.png"));
const ico = await pngToIco(pngFiles.filter((file) => !file.includes("512")));
await writeFile(path.join(buildDir, "icon.ico"), ico);

console.log("Generated build/icon.png and build/icon.ico");
