import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// Rebuild the page-sharing images from the approved Nordic Editorial artwork.
const root = path.resolve(import.meta.dirname, "..", "public/game-platform");
const output = path.join(root, "seo");
await mkdir(output, { recursive: true });
const temp = await mkdtemp(path.join(tmpdir(), "spill-social-"));
const cards = [
  { id: "spill", title: "Spill", subtitle: "Geografi og hjernetrim", art: "nordic/elephant-home.webp", elephant: true },
  { id: "numerix", title: "Numerix", subtitle: "Matematisk hjernetrim", art: "nordic/numerix.svg" },
  { id: "land-for-land", title: "Land for land", subtitle: "Gratis geografispill", art: "nordic/geography.webp" },
];
for (const card of cards) {
  const background = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#f3ead5"/>
    <rect x="26" y="26" width="1148" height="578" fill="none" stroke="#395747" stroke-width="2"/>
    <path d="M66 125H1134M66 510H1134" stroke="#b8aa8c" stroke-width="2"/>
    <text x="68" y="91" font-family="sans-serif" font-size="25" letter-spacing="5" fill="#395747">SPILL / WILLIAM HAGEN</text>
    <text x="65" y="296" font-family="serif" font-size="${card.id === "land-for-land" ? 70 : 88}" fill="#263e32">${card.title}</text>
    <text x="69" y="365" font-family="sans-serif" font-size="31" fill="#925238">${card.subtitle}</text>
    <text x="68" y="560" font-family="sans-serif" font-size="23" fill="#395747">Gratis · Spill i eget tempo</text>
    <text x="1133" y="560" text-anchor="end" font-family="sans-serif" font-size="20" fill="#395747">tools.williamhagen.no</text>
  </svg>`);
  const svg = path.join(temp, "background.svg");
  const png = path.join(temp, "background.png");
  const art = path.join(temp, "art.png");
  await writeFile(svg, background);
  execFileSync("rsvg-convert", ["-o", png, svg]);
  execFileSync("magick", [path.join(root, card.art), "-resize", (card.elephant ? "480" : "525") + "x340",
    "-background", card.elephant ? "#f3ead5" : "#d9c8a6", "-gravity", "center",
    "-extent", (card.elephant ? "480" : "525") + "x340", art]);
  execFileSync("magick", [png, art, "-gravity", "northwest", "-geometry", "+625+145", "-composite",
    path.join(output, card.id + ".png")]);
}
await rm(temp, { recursive: true, force: true });
