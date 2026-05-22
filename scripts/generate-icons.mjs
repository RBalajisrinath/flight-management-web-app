import sharp from "sharp";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../public/icons");

const svg = `
<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="96" fill="#0284c7"/>
  <path d="M128 280 L384 200 L320 360 L256 320 L192 384 Z" fill="#fff"/>
</svg>
`;

await mkdir(outDir, { recursive: true });
const buf = Buffer.from(svg);

for (const size of [192, 512]) {
  await sharp(buf).resize(size, size).png().toFile(path.join(outDir, `icon-${size}.png`));
}

console.log("Icons written to public/icons/");
