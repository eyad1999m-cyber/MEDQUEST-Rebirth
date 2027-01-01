// Turns a question PDF into a ready-made book of the Library: public/library/<slug>.<version>.json, questions only (students never get the PDF).
// Run `pnpm dev`, then: node scripts/medquest-book.cjs <file.pdf> <slug> "<name>" [http://localhost:5173]
// A newer edition keeps the old questions in their places and adds the new ones after them: students' edits, highlights and paid answers are tied to the place.
// Then add the book to src/library/ourBooks.ts (or raise its version there) and the printed topics to src/library/medquestTopics.ts.
const { chromium } = require("playwright"), fs = require("node:fs");
const [, , pdf, slug, name, site = "http://localhost:5173"] = process.argv;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }), p = await b.newPage(), file = fs.readFileSync(pdf);
  await p.addInitScript(() => location.protocol.startsWith("http") && localStorage.setItem("medquest.noor.v1", '{"on":false}')); // its card covers the form
  await p.goto(site + "/#library");
  await p.locator(".lib-tabs button").nth(1).click();
  await p.locator(".lib-add input[list]").fill("Book");
  await p.locator(".lib-add input[type=file]").setInputFiles({ name: name + ".pdf", mimeType: "application/pdf", buffer: file });
  await p.locator(".lib-add button[type=submit]").click();
  const chapters = await (await p.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem("medquest.qbank.v5") ?? "{}"))[0]?.chapters, null, { timeout: 120000 })).jsonValue();
  const dir = `${__dirname}/../public/library/`, before = fs.readdirSync(dir).map((f) => f.startsWith(slug + ".") && /^\d+\.json$/.test(f.slice(slug.length + 1)) ? parseInt(f.slice(slug.length + 1)) : 0), version = Math.max(...before);
  if (version) {
    const old = JSON.parse(fs.readFileSync(`${dir}${slug}.${version}.json`, "utf8")), stems = (c) => c.questions.map((q) => q.stem);
    for (const o of old) {
      const now = chapters.find((c) => c.title === o.title), lost = now ? stems(o).filter((s) => !stems(now).includes(s)) : [o.title];
      if (lost.length) console.warn("Not in the new edition, so places move:", lost);
      if (now) now.questions = [...stems(o).flatMap((s) => now.questions.find((q) => q.stem === s) ?? []), ...now.questions.filter((q) => !stems(o).includes(q.stem))];
    }
    fs.rmSync(`${dir}${slug}.${version}.json`);
  }
  fs.writeFileSync(`${dir}${slug}.${version + 1}.json`, JSON.stringify(chapters));
  const n = (c, l) => c.questions.filter((q) => q.mark?.level === l).length;
  console.log(`id: ${name}.pdf:${file.length}`);
  for (const c of chapters) console.log(JSON.stringify([c.title, c.questions.length, n(c, "red"), n(c, "yellow")]) + ",");
  await b.close();
})();
