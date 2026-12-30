// Draws the blank leather covers of MEDQUEST Books (the title is printed by code on top).
// Run: node scripts/book-cover.cjs   (needs Playwright's Chromium). A new colour = one more row in `covers`.
const { chromium } = require("playwright"), { writeFileSync } = require("node:fs");
const covers = { navy: ["#12345f", "#050f24"], wine: ["#5e142b", "#22050f"] };
const W = 560, H = 800;

const petal = (n, r, w, l) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${(i * 360) / n})" d="M0 ${-r}C${w} ${-r - l * .35} ${w} ${-r - l * .7} 0 ${-r - l}C${-w} ${-r - l * .7} ${-w} ${-r - l * .35} 0 ${-r}Z"/>`).join("");
// One corner: two scrolls, a leaf spray and a bud. The other three are mirrors of it.
const corner = `<g fill="none" stroke-width="3" stroke-linecap="round">
  <path d="M0 122C0 74 12 44 44 44c20 0 28 24 12 31-11 4-19-8-10-14"/><path d="M122 0C74 0 44 12 44 44c0 20 24 28 31 12 4-11-8-19-14-10"/></g>
  <path d="M8 8C30 10 42 22 45 44 23 41 11 30 8 8Z"/><path d="M4 96c10-6 17-15 17-30C10 72 4 82 4 96ZM96 4c-6 10-15 17-30 17C72 10 82 4 96 4Z"/>
  <circle cx="0" cy="134" r="4"/><circle cx="134" cy="0" r="4"/><circle cx="86" cy="60" r="3"/><circle cx="60" cy="86" r="3"/>`;
const X0 = 94, X1 = 526, Y0 = 36, Y1 = 764, CX = (X0 + X1) / 2;
const at = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${corner}</g>`;

const svg = ([a, b]) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<defs>
  <linearGradient id="skin" x2=".8" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="60" y1="0" x2="560" y2="800"><stop stop-color="#b98a3c"/><stop offset=".14" stop-color="#fff0bd"/><stop offset=".3" stop-color="#cf9f4d"/><stop offset=".46" stop-color="#f7dc97"/><stop offset=".6" stop-color="#a97a31"/><stop offset=".76" stop-color="#fbe7ab"/><stop offset="1" stop-color="#b07f35"/></linearGradient>
  <linearGradient id="hinge"><stop stop-color="#000" stop-opacity=".55"/><stop offset=".12" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset=".72" stop-color="#000" stop-opacity=".5"/><stop offset=".84" stop-color="#000" stop-opacity=".3"/><stop offset=".93" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="light" cx=".36" cy=".2" r=".95"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="turbulence" baseFrequency=".17" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 1.1 0 0 0"/><feDiffuseLighting surfaceScale="1.7" lighting-color="#fff"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting></filter>
  <filter id="press" x="-.1" y="-.1" width="1.2" height="1.2"><feDropShadow dx="-1.2" dy="-1.6" stdDeviation=".8" flood-color="#000" flood-opacity=".75"/><feDropShadow dx="1" dy="1.4" stdDeviation=".5" flood-color="#fff" flood-opacity=".28"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#skin)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" style="mix-blend-mode:soft-light" opacity=".55"/>
<rect width="${W}" height="${H}" fill="url(#light)"/>
<rect width="72" height="${H}" fill="url(#hinge)"/>
<g fill="url(#gold)" stroke="url(#gold)" stroke-width="0" filter="url(#press)">
  <g fill="none"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" rx="7" stroke-width="6"/><rect x="${X0 + 12}" y="${Y0 + 12}" width="${X1 - X0 - 24}" height="${Y1 - Y0 - 24}" rx="3" stroke-width="2"/></g>
  ${at(X0 + 24, Y0 + 24, 1, 1)}${at(X1 - 24, Y0 + 24, -1, 1)}${at(X0 + 24, Y1 - 24, 1, -1)}${at(X1 - 24, Y1 - 24, -1, -1)}
  <g transform="translate(${CX} 222)">${petal(24, 84, 7, 22)}<circle r="78" fill="none" stroke-width="4"/><circle r="69" fill="none" stroke-width="1.6"/>
    <path fill="none" stroke-width="5.5" stroke-linejoin="round" d="M0-48 40-34 34 18 0 50-34 18-40-34Z"/><path fill="none" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" d="M-27 1h13l8-20 11 36 8-16h14"/></g>
  <g transform="translate(${CX} 690)"><path d="M0-13 13 0 0 13-13 0Z"/><path d="M-22 0c-24-12-46-10-72 0 26 10 48 12 72 0ZM22 0c24-12 46-10 72 0-26 10-48 12-72 0Z"/></g>
</g></svg>`;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }), p = await b.newPage({ viewport: { width: W, height: H } });
  for (const [name, c] of Object.entries(covers)) {
    await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg(c)}`);
    const png = (await p.screenshot()).toString("base64");
    const url = await p.evaluate(async (d) => { const i = new Image(); i.src = "data:image/png;base64," + d; await i.decode(); const k = document.createElement("canvas"); k.width = i.width; k.height = i.height; k.getContext("2d").drawImage(i, 0, 0); return k.toDataURL("image/webp", .86); }, png);
    writeFileSync(`${__dirname}/../public/library/cover-${name}.webp`, Buffer.from(url.split(",")[1], "base64"));
  }
  await b.close();
})();
