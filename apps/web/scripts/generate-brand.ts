import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const master = await readFile(`${root}brand/mark.svg`, "utf8");
const group = master.match(/<g id="mark"[\s\S]*<\/g>/)?.[0];
if (!group) throw new Error("The master SVG must contain a mark group.");
const art = group.replace(' id="mark"', "");
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
const font = 'font-family="Helvetica,Arial,sans-serif"';
const save = (path: string, content: string | Uint8Array) => writeFile(root + path, content);
const png = (source: string, size?: number) => {
  const image = sharp(Buffer.from(source));
  return (size ? image.resize(size, size) : image).png().toBuffer();
};
await mkdir(root + "og", { recursive: true });
await mkdir(root + "brand", { recursive: true });

const adaptive = '<style>svg{color:#252528}@media(prefers-color-scheme:dark){svg{color:#ededf0}}</style>';
await save("favicon.svg", svg(64, 64, adaptive + art));
await save("brand/wordmark.svg", svg(470, 80, `${adaptive}<g transform="translate(4 8)">${art}</g><text x="88" y="54" fill="currentColor" ${font} font-size="44" font-weight="600" letter-spacing="-1.6">Emoji Match</text>`));
const icon = svg(512, 512, `<rect width="512" height="512" fill="#252528"/><g transform="translate(64 64) scale(6)" color="#fff">${art}</g>`);
const maskable = svg(512, 512, `<rect width="512" height="512" fill="#252528"/><g transform="translate(89.6 89.6) scale(5.2)" color="#fff">${art}</g>`);
await save("brand/icon.svg", icon);
for (const [path, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]] as const) await save(path, await png(icon, size));
await save("icon-maskable-512.png", await png(maskable));
const tile = svg(64, 64, `<rect width="64" height="64" rx="15" fill="#252528"/><g transform="translate(4 4) scale(.875)" color="#fff">${art}</g>`);
await save("favicon-32.png", await png(tile, 32));
await save("favicon-96.png", await png(tile, 96));
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((size) => png(tile, size)));
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((bytes, i) => {
  const p = 6 + i * 16;
  header[p] = sizes[i]!; header[p + 1] = sizes[i]!;
  header.writeUInt16LE(1, p + 4); header.writeUInt16LE(32, p + 6);
  header.writeUInt32LE(bytes.length, p + 8); header.writeUInt32LE(offset, p + 12);
  offset += bytes.length;
});
await save("favicon.ico", Buffer.concat([header, ...pngs]));

function wide(dark: boolean) {
  const bg = dark ? "#1c1c1f" : "#f5f5f3", ink = dark ? "#ededf0" : "#252528", secondary = dark ? "#aaaab4" : "#6b6b73";
  return svg(1200, 630, `<rect width="1200" height="630" fill="${bg}"/><g transform="translate(80 64) scale(1.1)" color="${ink}">${art}</g><text x="172" y="111" fill="${ink}" ${font} font-size="32" font-weight="600" letter-spacing="-1">Emoji Match</text><text x="88" y="315" fill="${ink}" ${font} font-size="72" font-weight="600" letter-spacing="-3"><tspan x="88">Your words,</tspan><tspan x="88" dy="84">in one emoji.</tspan></text><g transform="translate(838 208) scale(3.4)" color="${ink}">${art}</g><text x="90" y="535" fill="${secondary}" ${font} font-size="24">Find the emoji that captures your message.</text>`);
}
const light = wide(false), dark = wide(true);
const square = svg(1200, 1200, `<rect width="1200" height="1200" fill="#f5f5f3"/><g transform="translate(424 176) scale(5.5)" color="#252528">${art}</g><text x="600" y="700" text-anchor="middle" fill="#252528" ${font} font-size="76" font-weight="600" letter-spacing="-3">Emoji Match</text><text x="600" y="790" text-anchor="middle" fill="#6b6b73" ${font} font-size="42" letter-spacing="-1">Your words, in one emoji.</text>`);
for (const [name, source] of [["emoji-match", light], ["emoji-match-dark", dark], ["emoji-match-square", square]] as const) {
  await save(`brand/${name}-og.svg`, source);
  await save(`og/${name}.png`, await png(source));
}
// Keep the original asset URL working for existing links and cached metadata.
await save("brand/social-card.svg", light);
await save("social-card.png", await png(light));
console.log("Generated brand assets, favicons, app icons, and light/dark/square Open Graph images.");
